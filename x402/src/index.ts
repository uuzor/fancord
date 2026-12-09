import { buildBasicAccountSigner } from "@concordium/web-sdk";

import { GrpcChainClient } from "./chain.js";
import { loadX402Config } from "./config.js";
import { Facilitator, parseAccount } from "./facilitator.js";
import { buildPaymentRequirements } from "./requirements.js";
import { createX402Server } from "./server.js";

const config = loadX402Config();
const payTo = parseAccount(config.payTo, "X402_PAY_TO");
const sponsor = parseAccount(config.sponsorAccount, "X402_SPONSOR_ACCOUNT");
const sponsorSigner = buildBasicAccountSigner(config.sponsorPrivateKey);
const chain = new GrpcChainClient({
  grpcIp: config.grpcIp,
  grpcPort: config.grpcPort,
  secure: config.secure,
});
const resourceUrl = `http://${config.host}:${config.port}${config.resourcePath}`;
const requirements = buildPaymentRequirements({
  network: config.network,
  amountMicroCcd: config.priceMicroCcd,
  payTo: payTo.address,
  feePayer: sponsor.address,
  resource: resourceUrl,
  description: config.resourceDescription,
  mimeType: config.resourceMimeType,
  maxTimeoutSeconds: config.maxTimeoutSeconds,
});
const facilitator = new Facilitator({
  requirements,
  chain,
  sponsorSigner,
  finalityTimeoutMs: config.finalityTimeoutMs,
});
const server = createX402Server({
  facilitator,
  requirements,
  resourcePath: config.resourcePath,
  resource: () => ({
    service: "encore-x402",
    network: config.network,
    releasedAt: new Date().toISOString(),
    ticketGuidance: {
      verifiedFanRequired: true,
      recommendedFlow: [
        "Prove age and residency with Concordium ID.",
        "Request a quote for the event.",
        "Pay the x402 amount with a sponsored CCD transfer.",
        "Receive the ticket in the fan account.",
      ],
    },
  }),
  host: config.host,
  port: config.port,
  accessToken:
    config.accessTokenSecret === null
      ? null
      : {
          secret: config.accessTokenSecret,
          required: config.requireAccessToken,
          bindPayer: config.bindAccessTokenToPayer,
          purpose: config.accessTokenPurpose,
        },
});

server.listen(config.port, config.host, () => {
  console.log(`x402 resource server listening on http://${config.host}:${config.port}`);
  console.log(`resource: ${requirements.resource}`);
  console.log(`network: ${requirements.network}`);
  console.log(`payTo: ${requirements.payTo}`);
  console.log(`feePayer: ${requirements.extra.feePayer}`);
});
