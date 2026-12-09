// Live MCP smoke test.
//
// Starts the verifier backend and x402 resource server, then drives the MCP
// server over stdio as a real MCP client. It performs a real 1 CCD testnet
// payment for an order, then reads the order and its audit record.
//
// Requires the demo accounts in ../x402/.demo/accounts.json.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  AccountAddress,
  CcdAmount,
  ConcordiumGRPCWebClient,
  DataBlob,
  Transaction,
  TransactionExpiry,
  buildBasicAccountSigner,
} from "@concordium/web-sdk";
import { signAccessToken } from "../dist/src/token.js";

const ROOT = new URL("../../", import.meta.url).pathname;
const MCP_DIR = new URL("../", import.meta.url).pathname;
const accounts = JSON.parse(readFileSync(`${ROOT}x402/.demo/accounts.json`, "utf8"));
const temp = mkdtempSync(join(tmpdir(), "encore-mcp-"));
const secret = "live-smoke-secret";
const children = [];

function start(command, args, env, name) {
  const child = spawn(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stderr.write(`[${name}] ${chunk}`));
  child.stderr.on("data", (chunk) => process.stderr.write(`[${name}] ${chunk}`));
  children.push(child);
  return child;
}

async function waitFor(url, name) {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${name} did not become ready at ${url}`);
}

function text(result) {
  const item = result.content?.find((content) => content.type === "text");
  return JSON.parse(item?.text ?? "null");
}

async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const parsed = text(result);
  if (result.isError) {
    throw new Error(`${name} failed: ${JSON.stringify(parsed)}`);
  }
  return parsed;
}

try {
  start(
    process.execPath,
    ["backend/dist/src/index.js"],
    {
      FAN_VERIFIER_HOST: "127.0.0.1",
      FAN_VERIFIER_PORT: "8088",
      FAN_VERIFIER_DB: join(temp, "verifier.sqlite3"),
      FAN_VERIFIER_AUDIT_FILE: join(temp, "verifications.jsonl"),
      FAN_VERIFIER_NETWORK: "testnet",
    },
    "verifier",
  );

  start(
    process.execPath,
    ["x402/dist/src/index.js"],
    {
      X402_HOST: "127.0.0.1",
      X402_PORT: "8092",
      X402_NETWORK: "testnet",
      X402_PAY_TO: accounts.accounts.merchant.address,
      X402_SPONSOR_ACCOUNT: accounts.accounts.sponsor.address,
      X402_SPONSOR_PRIVATE_KEY: accounts.accounts.sponsor.privateKey,
      X402_RESOURCE_PATH: "/premium/ticket-guide",
      X402_PRICE_MICRO_CCD: "1000000",
      X402_MAX_TIMEOUT_SECONDS: "60",
      X402_GRPC_IP: "grpc.testnet.concordium.com",
      X402_GRPC_PORT: "20000",
      X402_SECURE: "true",
      X402_ACCESS_TOKEN_SECRET: secret,
      X402_REQUIRE_ACCESS_TOKEN: "true",
      X402_BIND_PAYER: "true",
    },
    "x402",
  );

  await Promise.all([
    waitFor("http://127.0.0.1:8088/healthz", "verifier"),
    waitFor("http://127.0.0.1:8092/healthz", "x402"),
  ]);

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["dist/src/index.js"],
    cwd: MCP_DIR,
    env: {
      MCP_TRANSPORT: "stdio",
      MCP_VERIFIER_URL: "http://127.0.0.1:8088",
      MCP_X402_URL: "http://127.0.0.1:8092",
      MCP_DATA_DIR: join(temp, "mcp-data"),
      MCP_ACCESS_TOKEN_SECRET: secret,
      MCP_ACCESS_TOKEN_TTL_SECONDS: "300",
    },
  });
  const client = new Client(
    { name: "encore-live-smoke", version: "0.1.0" },
    { capabilities: {} },
  );
  await client.connect(transport);

  const tools = await client.listTools();
  console.log("tools:", tools.tools.map((tool) => tool.name).join(", "));

  const catalog = await call(client, "get_catalog");
  console.log("catalog services:", catalog.services.length);

  const verification = await call(client, "start_verification", {
    account: accounts.accounts.payer.address,
    purpose: "fan",
  });
  console.log("verification request:", verification.request_id, verification.status);

  const rejected = await client.callTool({
    name: "complete_verification",
    arguments: { request_id: verification.request_id, presentation: {} },
  });
  if (!rejected.isError) throw new Error("empty presentation should be rejected");
  console.log("empty presentation rejected as expected");

  const badge = await call(client, "check_agent_badge", {
    badge: "Mf22soLh1NuZYFgBK8iSs",
  });
  console.log("badge valid:", badge.valid, "owner:", badge.owner_account);

  const now = Math.floor(Date.now() / 1000);
  const accessToken = signAccessToken(
    {
      sub: accounts.accounts.payer.address,
      purpose: "fan",
      profile_id: 1,
      evidence_hash: "live-smoke-evidence",
      request_id: verification.request_id,
      record_id: null,
      record_tx: null,
      iat: now,
      exp: now + 300,
      jti: "live-smoke-token",
    },
    secret,
  );

  const quote = await call(client, "quote_purchase", {
    service_id: "membership:profile-1:tier-1",
    fan_account: accounts.accounts.payer.address,
    access_token: accessToken,
    agent_badge: "Mf22soLh1NuZYFgBK8iSs",
  });
  console.log("quote order:", quote.order.order_id, quote.order.amount_micro_ccd);

  const payer = AccountAddress.fromBase58(accounts.accounts.payer.address);
  const payTo = AccountAddress.fromBase58(quote.order.payment_requirements.payTo);
  const sponsor = AccountAddress.fromBase58(quote.order.payment_requirements.extra.feePayer);
  const grpc = new ConcordiumGRPCWebClient("https://grpc.testnet.concordium.com", 20000, {
    timeout: 30_000,
  });
  const { nonce } = await grpc.getNextAccountNonce(payer);
  const expiry = TransactionExpiry.fromEpochSeconds(BigInt(Math.floor(Date.now() / 1000) + 30));
  const signed = await Transaction.sign(
    Transaction.transfer(
      {
        amount: CcdAmount.fromMicroCcd(BigInt(quote.order.amount_micro_ccd)),
        toAddress: payTo,
      },
      new DataBlob(Buffer.from(quote.order.order_id, "utf8")),
    )
      .addMetadata({ sender: payer, nonce, expiry })
      .addSponsor(sponsor)
      .build(),
    buildBasicAccountSigner(accounts.accounts.payer.privateKey),
  );
  const paymentPayload = {
    x402Version: 2,
    orderId: quote.order.order_id,
    accepted: quote.order.payment_requirements,
    payload: {
      signedTransaction: JSON.parse(
        JSON.stringify(Transaction.toJSON(signed), (_, value) =>
          typeof value === "bigint"
            ? value <= BigInt(Number.MAX_SAFE_INTEGER)
              ? Number(value)
              : value.toString()
            : value,
        ),
      ),
      sender: payer.address,
    },
  };

  const purchase = await call(client, "subscribe_membership", {
    order_id: quote.order.order_id,
    payment_payload: paymentPayload,
  });
  console.log("purchase status:", purchase.order.status);
  console.log("settlement tx:", purchase.order.settlement.transaction);
  console.log("fulfillment:", purchase.fulfillment.entrypoint, purchase.fulfillment.contract);

  const order = await call(client, "get_order", { order_id: quote.order.order_id });
  console.log("stored order status:", order.status);

  const audit = await call(client, "get_audit_record", {
    order_id: quote.order.order_id,
  });
  console.log("audit events:", audit.count);
  console.log("audit decisions:", audit.events.map((event) => event.event).join(", "));

  await client.close();
} finally {
  for (const child of children) child.kill("SIGTERM");
}
