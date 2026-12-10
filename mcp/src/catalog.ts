import type { CatalogService } from "./types.js";

const CONTRACT_NOTE =
  "The platform signer submits this call after x402 settlement. The payment rail does not mint the ticket itself.";

export const CATALOG: CatalogService[] = [
  {
    id: "ticket:event-0",
    type: "ticket",
    name: "Verified fan ticket — event 0",
    description:
      "Primary-sale ticket for event 0. Requires a verified fan and tier 1 membership on the badge-gated FanTicketing contract.",
    priceMicroCcd: "1000000",
    asset: "CCD",
    requirements: { verifiedFan: true, profileId: 1, minTier: 1, agentBadge: true },
    fulfillment: {
      contract: "13296,0",
      entrypoint: "buyTicketsFor",
      params: { event_id: 0, quantity: 1 },
      note: CONTRACT_NOTE,
    },
  },
  {
    id: "membership:profile-1:tier-1",
    type: "membership",
    name: "Gold membership — profile 1, tier 1",
    description:
      "30-day membership subscription for profile 1. Requires a verified fan and profile attestation.",
    priceMicroCcd: "1000000",
    asset: "CCD",
    requirements: { verifiedFan: true, profileId: 1, agentBadge: true },
    fulfillment: {
      contract: "13295,0",
      entrypoint: "subscribe",
      params: { profile_id: 1, tier: 1, auto_renew: false },
      note: CONTRACT_NOTE,
    },
  },
  {
    id: "resale:ticket-0",
    type: "resale",
    name: "Resale ticket 0",
    description:
      "Secondary-market purchase for ticket 0. Requires a verified fan and an active listing.",
    priceMicroCcd: "1000000",
    asset: "CCD",
    requirements: { verifiedFan: true, profileId: 1, agentBadge: true },
    fulfillment: {
      contract: "13296,0",
      entrypoint: "buyResale",
      params: { ticket_id: 0 },
      note: CONTRACT_NOTE,
    },
  },
  {
    id: "merch:drop-0",
    type: "merch",
    name: "Physical merch drop 0",
    description:
      "Physical item from the badge-gated FanStore. Requires a verified fan and tier 1 membership.",
    priceMicroCcd: "1000000",
    asset: "CCD",
    requirements: { verifiedFan: true, profileId: 1, minTier: 1, agentBadge: true },
    fulfillment: {
      contract: "13297,0",
      entrypoint: "buyPhysical",
      params: { drop_id: 0, quantity: 1, order_reference: "x402-order" },
      note: CONTRACT_NOTE,
    },
  },
];

export function findService(id: string): CatalogService | undefined {
  return CATALOG.find((service) => service.id === id);
}
