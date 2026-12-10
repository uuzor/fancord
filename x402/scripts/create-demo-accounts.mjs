// Create three testnet-only accounts for the live x402 demo:
//   sponsor  - pays the Concordium transaction fee
//   payer    - sends the x402 CCD payment
//   merchant - receives the x402 CCD payment
//
// Testnet identities are issued by Concordium's test identity provider without
// real-world verification. The testnet faucet funds each account.
//
// State is written to x402/.demo/ (gitignored). Do not use these keys on
// mainnet.

import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import {
  AccountAddress,
  ConcordiumGRPCWebClient,
  ConcordiumHdWallet,
  TransactionExpiry,
  createCredentialPayload,
  createIdentityRequest,
  getAccountAddress,
  serializeCredentialDeploymentPayload,
  signCredentialTransaction,
} from "@concordium/web-sdk";

const ROOT = new URL("../", import.meta.url).pathname;
const KEYS = process.env.KEYS_DIR ?? `${ROOT}.demo/`;
mkdirSync(KEYS, { recursive: true, mode: 0o700 });
const PROXY = "https://wallet-proxy.testnet.concordium.com";
const EXPLORER = "https://ccdexplorer.io/testnet";
const client = new ConcordiumGRPCWebClient("https://grpc.testnet.concordium.com", 20000, {
  timeout: 30_000,
});

const log = (...args) => console.log(new Date().toISOString(), ...args);
const statePath = `${KEYS}accounts.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
state.accounts ??= {};
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2), { mode: 0o600 });

async function fetchRetry(url, opts = {}, tries = 6) {
  let lastError;
  for (let i = 0; i < tries; i++) {
    try {
      return await fetch(url, { ...opts, signal: AbortSignal.timeout(240_000) });
    } catch (error) {
      lastError = error;
      log(`fetch retry ${i + 1}/${tries}: ${error?.cause?.code ?? error?.name}`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** i));
    }
  }
  throw lastError;
}

async function fetchJson(url, opts = {}) {
  const response = await fetchRetry(url, opts);
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: response.status, ok: response.ok, body, headers: response.headers };
}

async function requestTestnetIdentity(idReq, issuanceStart) {
  const v1 = issuanceStart.replace("/api/v0/", "/api/v1/");
  const stateParam = encodeURIComponent(JSON.stringify({ idObjectRequest: idReq }));
  const start = `${v1}?response_type=code&redirect_uri=${encodeURIComponent("https://example.com/callback")}&state=${stateParam}`;
  log("requesting testnet identity from", v1);

  let response = await fetchRetry(start, { redirect: "manual" });
  let location = response.headers.get("location");
  if (response.status !== 302 || !location) {
    throw new Error(`identity start: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  }

  const formResponse = await fetchRetry(location, { redirect: "manual" });
  const html = await formResponse.text();
  const fields = {};
  for (const tag of html.match(/<input[^>]*type="hidden"[^>]*>/g) ?? []) {
    const name = tag.match(/name="([^"]*)"/)?.[1];
    const value = tag.match(/value="([^"]*)"/)?.[1] ?? "";
    if (name) fields[name] = value;
  }
  Object.assign(fields, {
    firstName: "Demo", lastName: "Agent", sex: "1", dob: "19900101",
    countryOfResidence: "DE", nationality: "DE",
    idDocType: "1", idDocNo: "DEMO123456", idDocIssuer: "DE",
    idDocIssuedAt: "20200401", idDocExpiresAt: "20291231",
    nationalIdNo: "DEMO123456", taxIdNo: "", expiry: "2031-12",
  });

  response = await fetchRetry(new URL("/api/submit", location).toString(), {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
  location = response.headers.get("location");

  for (let hop = 0; hop < 6 && location; hop++) {
    const codeUri = location.match(/code_uri=([^&\s]+)/)?.[1];
    if (codeUri) {
      const url = decodeURIComponent(codeUri);
      log("polling identity object");
      for (let i = 0; i < 30; i++) {
        const poll = await fetchJson(url);
        if (poll.body?.status === "done") return poll.body.token.identityObject;
        if (poll.body?.status === "error") {
          throw new Error(`identity error: ${JSON.stringify(poll.body).slice(0, 300)}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      throw new Error("identity object polling timed out");
    }
    response = await fetchRetry(location, { redirect: "manual" });
    location = response.headers.get("location");
    if (!location && response.status >= 400) {
      throw new Error(`identity flow HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
  }
  throw new Error("identity flow: no code_uri redirect received");
}

async function balanceMicro(address) {
  try {
    const info = await client.getAccountInfo(AccountAddress.fromBase58(address));
    return BigInt(info.accountAmount.microCcdAmount ?? info.accountAmount);
  } catch {
    return 0n;
  }
}

async function fund(address) {
  if ((await balanceMicro(address)) > 0n) return;
  log("requesting test CCD from faucet for", address);
  const response = await fetchJson(`${PROXY}/v0/testnetGTUDrop/${address}`, { method: "PUT" });
  log("faucet HTTP", response.status, JSON.stringify(response.body).slice(0, 200));
  for (let i = 0; i < 30 && (await balanceMicro(address)) === 0n; i++) {
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }
  const balance = await balanceMicro(address);
  if (balance === 0n) throw new Error(`faucet did not fund ${address}`);
  log("funded", address, "balance", balance.toString());
}

const seedPath = `${KEYS}seed.hex`;
if (!existsSync(seedPath)) {
  writeFileSync(seedPath, `${randomBytes(64).toString("hex")}\n`, { mode: 0o600 });
  chmodSync(seedPath, 0o600);
  log("generated testnet seed");
}
const seed = readFileSync(seedPath, "utf8").trim();

const ipInfos = (await fetchJson(`${PROXY}/v0/ip_info`)).body;
const ipEntry = ipInfos.find((entry) => entry.ipInfo.ipIdentity === 0);
if (!ipEntry) throw new Error("test identity provider not found");
const globalContext = (await fetchJson(`${PROXY}/v0/global`)).body.value;
log("identity provider:", ipEntry.ipInfo.ipDescription.name);

const identityPath = `${KEYS}identity.json`;
let identity;
if (existsSync(identityPath)) {
  identity = JSON.parse(readFileSync(identityPath, "utf8"));
  log("reusing stored testnet identity");
} else {
  const request = createIdentityRequest({
    ipInfo: ipEntry.ipInfo,
    globalContext,
    arsInfos: ipEntry.arsInfos,
    arThreshold: 1,
    seed,
    net: "Testnet",
    identityIndex: 0,
  });
  identity = await requestTestnetIdentity(request, ipEntry.metadata.issuanceStart);
  writeFileSync(identityPath, JSON.stringify(identity, null, 2), { mode: 0o600 });
}
const idObject = identity.value ?? identity;
const wallet = ConcordiumHdWallet.fromHex(seed, "Testnet");

const roles = [
  { name: "sponsor", credNumber: 0 },
  { name: "payer", credNumber: 1 },
  { name: "merchant", credNumber: 2 },
];

for (const role of roles) {
  if (state.accounts[role.name] !== undefined) {
    log("reusing", role.name, state.accounts[role.name].address);
    continue;
  }
  const privateKey = wallet.getAccountSigningKey(0, 0, role.credNumber).toString("hex");
  const expiry = TransactionExpiry.fromDate(new Date(Date.now() + 3_600_000));
  const payload = createCredentialPayload(
    {
      ipInfo: ipEntry.ipInfo,
      globalContext,
      arsInfos: ipEntry.arsInfos,
      idObject,
      revealedAttributes: [],
      credNumber: role.credNumber,
      seedAsHex: seed,
      net: "Testnet",
      identityIndex: 0,
    },
    expiry,
  );
  const address = getAccountAddress(payload.unsignedCdi.credId).toString();
  log("deploying", role.name, "account", address);
  const signature = await signCredentialTransaction(payload, privateKey);
  const raw = serializeCredentialDeploymentPayload([signature], payload);
  const hash = await client.sendCredentialDeploymentTransaction(raw, expiry);
  log(role.name, "credential deployment", hash.toString());
  await client.waitForTransactionFinalization(hash, 180_000);
  state.accounts[role.name] = { address, privateKey, accountTx: hash.toString() };
  save();
  await fund(address);
}

state.network = "testnet";
state.explorer = EXPLORER;
save();
log("accounts ready");
for (const role of roles) {
  const account = state.accounts[role.name];
  log(role.name, account.address, "balance", (await balanceMicro(account.address)).toString());
}
log("wrote", statePath);
