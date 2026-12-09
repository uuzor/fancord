// Live x402 payment against the local resource server, using the demo
// testnet accounts in .demo/accounts.json. This sends real testnet CCD.
import { readFileSync } from "node:fs";
import {
  AccountAddress,
  CcdAmount,
  ConcordiumGRPCWebClient,
  Transaction,
  TransactionExpiry,
  buildBasicAccountSigner,
} from "@concordium/web-sdk";
import { signAccessToken } from "../dist/src/access.js";

const BASE = process.env.X402_BASE_URL ?? "http://127.0.0.1:8092";
const RESOURCE = process.env.X402_RESOURCE ?? "/premium/ticket-guide";
const accounts = JSON.parse(readFileSync(new URL("../.demo/accounts.json", import.meta.url), "utf8"));
const client = new ConcordiumGRPCWebClient("https://grpc.testnet.concordium.com", 20000, {
  timeout: 30_000,
});

function jsonSafe(value) {
  return JSON.parse(
    JSON.stringify(value, (_, item) =>
      typeof item === "bigint"
        ? item <= BigInt(Number.MAX_SAFE_INTEGER)
          ? Number(item)
          : item.toString()
        : item,
    ),
  );
}

const quoteResponse = await fetch(`${BASE}${RESOURCE}`);
const quoteBody = await quoteResponse.json();
if (quoteResponse.status !== 402) {
  throw new Error(`expected 402, got ${quoteResponse.status}: ${JSON.stringify(quoteBody)}`);
}
const requirements = quoteBody.accepts?.[0];
if (!requirements) throw new Error("402 response has no accepts[0]");
console.log("quote", JSON.stringify(requirements, null, 2));

const payer = AccountAddress.fromBase58(accounts.accounts.payer.address);
const payTo = AccountAddress.fromBase58(requirements.payTo);
const sponsor = AccountAddress.fromBase58(requirements.extra.feePayer);
const { nonce } = await client.getNextAccountNonce(payer);
const expiry = TransactionExpiry.fromEpochSeconds(BigInt(Math.floor(Date.now() / 1000) + 30));

const unsigned = Transaction.transfer({
  amount: CcdAmount.fromMicroCcd(BigInt(requirements.amount)),
  toAddress: payTo,
})
  .addMetadata({ sender: payer, nonce, expiry })
  .addSponsor(sponsor)
  .build();

const signed = await Transaction.sign(
  unsigned,
  buildBasicAccountSigner(accounts.accounts.payer.privateKey),
);
const now = Math.floor(Date.now() / 1000);
const accessToken = signAccessToken(
  {
    sub: payer.address,
    purpose: "fan",
    iat: now,
    exp: now + 300,
    jti: "x402-live-demo",
  },
  process.env.X402_ACCESS_TOKEN_SECRET,
);
const payload = {
  x402Version: 2,
  accepted: requirements,
  payload: {
    signedTransaction: jsonSafe(Transaction.toJSON(signed)),
    sender: payer.address,
  },
};
const header = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");

const paidResponse = await fetch(`${BASE}${RESOURCE}`, {
  headers: {
    "X-PAYMENT": header,
    "X-Access-Token": accessToken,
  },
});
const paidBody = await paidResponse.json();
console.log("paid response", paidResponse.status, JSON.stringify(paidBody, null, 2));
if (!paidResponse.ok) process.exitCode = 1;
