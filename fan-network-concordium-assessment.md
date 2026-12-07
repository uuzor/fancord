# Fan Network on Concordium

## Fit assessment and build recommendation

*Decision memo · December 2026*

---

## Verdict

The idea is a **good fit for Concordium as a trust and settlement layer**, not as the application platform. Concordium can supply the parts of a fan network that are genuinely hard to fake — verified fans, portable membership credentials, controlled ticket assets, compliant fan tokens, and accountable AI agents. It cannot supply the parts that make a fan network feel alive: the social graph, the feed, media delivery, search, recommendations, moderation, inventory, seat maps, checkout, refunds, and customer support. Those belong off-chain.

The winning framing is therefore not "a fan token and social network on a blockchain." It is:

> **A verified fan access network with fair ticketing, real membership utility, and an accountable AI concierge — using Concordium for identity, entitlements, ticket settlement, and agent accountability, and conventional infrastructure for the social and commerce experience.**

If the product leads with the social feed and content library, Concordium adds little and the chain becomes a costly dependency. If it leads with verified presales, controlled resale, portable membership, and an agent that can act safely on a fan's behalf, Concordium is a real differentiator.

**Overall score: 3.5 / 5.** Strong for the trust layer (roughly 4.5 / 5), weak for the social layer (roughly 2 / 5).

### What the idea gets right

- **Verified fans are the right primitive for ticketing.** Identity-backed presales and per-fan limits address a real failure mode: bots and touts capturing inventory.
- **Identity and entitlement are separated.** Being a verified human is not the same as holding a membership, and the design keeps those checks distinct.
- **The AI concierge is a credible wedge.** "Find me a ticket under $100, check my benefits, and buy it with my permission" is a concrete, valuable workflow that showcases accountability.
- **Membership and token utility fit Concordium's strengths.** Web3 ID credentials, CIS-2 assets, and PLT controls map cleanly onto tiers, badges, and restricted utility tokens.
- **The contract split is sensible.** Registry, Membership, Ticketing, and Store are the right bounded contexts for a first build.
- **Controlled resale is a genuine differentiator.** A price-capped, identity-bound resale market is more defensible than another generic NFT marketplace.

### Where it strains

- **The social feed is not a blockchain problem.** It is a moderation, ranking, storage, and privacy problem.
- **Mass-market payments are fiat-first.** CCD and stablecoin rails are useful, but most fans will pay by card or wallet.
- **The fan token is a legal product, not just a smart contract.** Transferability, voting rights, and marketing claims determine its classification.
- **Identity verification is a funnel.** Concordium ID is strong, but it excludes fans without acceptable documents or IDP coverage.
- **Ticketing operations are the hard part.** Seat maps, inventory holds, refunds, chargebacks, scanning, and venue contracts do not get easier on-chain.

---

## 1. What the idea is really asking for

The feature list mixes four different kinds of state, and they should not live in the same place:

| State | Examples | Natural home |
|---|---|---|
| **Trust state** | Is this fan verified? Is this club legitimate? Does this fan hold a membership? Who owns this ticket? What is this agent allowed to do? | Concordium (or anchored on Concordium) |
| **Experience state** | Feed posts, comments, likes, follows, stories, notifications, search, recommendations, chat | Off-chain database, object storage, CDN |
| **Commerce state** | Event inventory, seat maps, orders, payments, refunds, chargebacks, fulfillment | Off-chain, with on-chain settlement where useful |
| **Asset state** | Tickets, memberships, badges, fan tokens, collectibles | Concordium (CIS-2, PLT, Web3 ID) |

The mistake to avoid is putting experience state on-chain because the product is "Web3." A social feed on a public ledger is expensive, slow to moderate, hostile to deletion requests, and impossible to personalize well. Concordium's value is in the trust and asset layers, not in being a database for posts.

---

## 2. The Concordium primitives that matter

| Primitive | What it gives the fan network | Where it fits |
|---|---|---|
| **Concordium ID** | Mandatory verified identity at account creation; ZK proofs; lawful disclosure process | Fan verification, anti-bot, age/jurisdiction gating, verified presales |
| **Web3 ID** | Optional verifiable credentials from many issuers; revocable | Membership tiers, loyalty status, club affiliation, accreditation, staff roles |
| **CIS-2** | Smart-contract fungible tokens and NFTs | Tickets, collectibles, badges, per-club tokens |
| **PLT** | Protocol-level tokens with allow/deny lists, pause, mint/burn, unique symbols | Regulated fan tokens, stablecoins, issuer-controlled assets |
| **Sponsored transactions** | A sponsor pays the fee; users and agents need no CCD | Gasless fan onboarding, agent purchases |
| **x402** | HTTP 402 payment handshake; machine-native payments | Agent-to-service payments, pay-per-view content, API access |
| **Agent Registry / CIS-8004 / VCK** | On-chain agent identity, ownership, metadata, cross-chain badge | "Who is this agent and who is accountable for it?" |
| **Protocol-Level Locks** | Protocol-enforced escrow/custody (early) | Resale escrow, agent spending guardrails |
| **ConcordiumBFT** | 2–4 second finality, on the order of 2,000 TPS in public disclosures, low EUR-referenced fees | Ticket issuance, resale, membership state |

The stack is unusually well matched to a fan network's **trust** requirements. It is not matched to its **engagement** requirements.

---

## 3. Fit by product surface

| Product surface | Fit | Assessment |
|---|---|---|
| **Social feed** | **Weak (1/5)** | Concordium is not a social graph or media store. Posts, comments, likes, follows, notifications, and recommendations should be off-chain. Use Concordium only to attest verified-fan status or high-value reputation. |
| **Exclusive content** | **Conditional (3/5)** | Web3 ID is a strong entitlement check. Delivery should be off-chain via signed URLs or DRM. On-chain access control is a gate, not a content platform. |
| **Ticket sales** | **Strong (4/5)** | Verified presales, priority allocations, per-fan limits, ticket NFTs, and controlled resale are a natural fit. But inventory, seat maps, refunds, chargebacks, scanning, and venue operations are off-chain. |
| **Membership subscriptions** | **Strong (4/5)** | On-chain entitlement (`has_access`) is clean and portable. Recurring billing, dunning, refunds, and tax belong off-chain. Mirror the entitlement on-chain after payment. |
| **Fan rewards** | **Conditional (3/5)** | Points should be off-chain for flexibility. Mint badges or credentials on-chain for achievements and status. Avoid financialized rewards that look like securities. |
| **Community discussions** | **Weak (1.5/5)** | Moderation, spam, privacy, and deletion are hard on-chain. Run discussions off-chain with credential gating; anchor roles or moderation decisions if useful. |
| **Fan token** | **Conditional (3/5)** | PLT's issuer controls (allow/deny, pause, mint/burn) fit a regulated utility token. The legal characterization is the real risk, not the technology. |
| **AI agents** | **Strong (4/5)** | The Agent Registry and CIS-8004 are a genuine differentiator for accountability. But orchestration, LLM calls, inventory monitoring, and permissions are off-chain. |
| **Merchandise** | **Weak (2/5)** | Physical commerce belongs off-chain. Use CIS-2 only for collectibles, authenticity, or limited drops. |
| **Voting** | **Conditional (3/5)** | Credential-gated off-chain voting is usually better for privacy and cost. On-chain voting is defensible for high-stakes, public decisions. |
| **Match-day experiences** | **Strong (3.5/5)** | Token-gated access, auctions, and priority allocations fit well. Logistics, fulfillment, and safety are off-chain. |

---

## 4. The right architecture

A hybrid architecture is not a compromise; it is the correct design.

### On-chain

- **Fan verification anchor.** A verifier checks a Concordium ID proof and records that the fan is verified. The chain should hold a verification flag and expiry, not the identity data.
- **Web3 ID credentials.** Membership tier, club affiliation, loyalty status, staff role, and accreditation can be issued as credentials. This is the portable membership layer.
- **Membership entitlement.** A subscription contract stores tier and expiry per fan and profile, and exposes a `has_access` view. Content, tickets, and community gates call it.
- **Ticket assets.** CIS-2 tickets with event metadata and ownership. For controlled resale, use a marketplace contract with a price cap and royalty, or a non-transferable ticket with a controlled transfer path.
- **Fan token.** A PLT (or CIS-2 token) with issuer controls if the legal structure supports it. Do not make it the center of the MVP.
- **Agent registry.** Register the agent, bind its keys to a verified principal, and record its scope and permissions hash. The full permission policy can live off-chain and be anchored.
- **Audit anchors.** Record high-value actions: ticket issuance, resale, membership purchase, agent authorization, agent purchase. Do not record every like or comment.

### Off-chain

- Social graph, feed, comments, likes, follows, stories, notifications.
- Media storage and delivery, live streaming, DRM, transcoding.
- Search, recommendations, ranking, personalization.
- Event inventory, seat maps, holds, orders, payments, refunds, chargebacks.
- Content rights management, licensing, and moderation.
- Customer support, disputes, fraud review, and analytics.
- Agent orchestration: LLM, tools, inventory polling, negotiation, approval workflow.

### The boundary rule

Put something on-chain only if at least one of these is true:

1. Another party must be able to verify it without trusting your database.
2. It must survive your company, or be portable across apps.
3. It represents ownership, entitlement, or authorization that can be exchanged.
4. It is a high-value audit event that someone will later dispute.

Everything else is off-chain. That rule keeps costs down and the product fast.

---

## 5. Review of the proposed contract design

The prior design — Registry, Membership, Ticketing, Store — is a sensible starting point. The separation of identity and entitlement is correct. Several details need work before it is production-ready.

### Registry

**Strengths:** One registry for issuers, profiles, and attestations reduces cross-contract calls. The admin/issuer/verifier role split is clear. On-chain issuer authentication is a real benefit.

**Gaps:**

- `record_fan_verification` gives a single verifier the power to create verified fans. That is a centralization point and a single point of failure. Use multiple verifiers, a threshold, or a verifiable credential that can be checked independently. At minimum, log the verifier, the proof type, and an expiry, and make the verifier's key rotatable.
- The design is ambiguous about whether issuers verify clubs/creators or individual fans. It should be the former: issuers attest organizations; the verifier checks fan Concordium ID proofs. Fan membership status belongs in Membership or Web3 ID, not in the issuer attestation.
- Add revocation reasons, dispute handling, and a grace period. An issuer revocation should not instantly strand fans.
- Add profile metadata hashes, not full metadata, if the metadata contains commercial terms or personal data.

### Membership

**Strengths:** `has_access(fan, profile, min_tier)` is the right primitive. Storing expiry per fan and profile is simple and auditable. Paying the club directly minus a platform fee avoids a treasury contract.

**Gaps:**

- `subscribe` payable in CCD is not mass-market. Most fans will pay by card or wallet-based stablecoin. The on-chain contract should record entitlement after an off-chain payment processor or a stablecoin checkout confirms payment. Do not force fans to acquire CCD.
- Recurring billing, proration, refunds, chargebacks, tax, and dunning are off-chain. The contract should support an authorized relayer or verifier to set entitlement, with an audit trail.
- The platform fee should be configurable and capped, with events emitted for accounting.
- Define what happens when a subscription expires mid-season, when an event is canceled, and when a fan is banned. "Access until expiry" is a good default, but content and ticket benefits need separate rules.

### Ticketing

**Strengths:** `create_event`, `set_sale_window`, `buy`, per-person limits, and `has_access` gating are the right shape. A spending limit enforced in the Ticketing contract is a good guardrail for agents.

**Gaps:**

- **Transferability.** A CIS-2 ticket is transferable unless you restrict it. A price-capped resale marketplace only works if tickets cannot be sold outside it. Either make tickets non-transferable with a controlled transfer function, or accept that off-market sales will happen and design the marketplace as the preferred, enforceable path.
- **Inventory and seats.** On-chain supply is not enough. You need off-chain inventory holds, seat maps, accessibility seats, and venue integration. The contract should mint only after inventory is reserved.
- **Event lifecycle.** Add cancellation, postponement, refund, and transfer windows. A ticket that cannot be refunded on cancellation is a consumer-protection problem.
- **Anti-bot and fairness.** Concordium ID helps, but verified fans can still be bots or touts. Add per-person limits, device/behavioral checks, lottery-based allocations for high-demand events, and a waitlist. Do not rely on identity alone.
- **Agent authorization.** A spending limit is necessary but not sufficient. The agent needs a scoped permission object: which events, which quantity, which price ceiling, which seller, which time window, and whether human approval is required above a threshold. The permission must be revocable and auditable.
- **Resale royalties.** If the club takes a cut, define it in the marketplace contract and disclose it. Do not surprise fans at checkout.

### Store

**Strengths:** Physical merch is straightforward commerce.

**Gaps:** Do not put physical inventory or shipping on-chain. Use CIS-2 only for collectibles, limited drops, or authenticity certificates. The "official creator agent recommends products" feature is an affiliate/recommendation problem, not a blockchain problem.

### Revocation behavior

"Subscriptions keep running until expiry but no new sales open" is a reasonable default. Add:

- A grace period for fans to dispute the revocation.
- A clear rule for content access, token benefits, and match-day experiences.
- A refund path if the club can no longer deliver.
- A public event log so fans and regulators can see what changed.

---

## 6. The fan token is the hard part

Technically, Concordium is well suited to a utility token. PLTs provide issuer-controlled allow/deny lists, pause, mint/burn, and unique symbols, and CIS-2 provides a more permissionless smart-contract path. The hard part is legal and commercial, not technical.

### The legal risk

- A transferable, tradable fan token can be a crypto-asset under MiCA. If it confers voting rights, revenue share, or an expectation of profit, it may be a security in some jurisdictions.
- A non-transferable membership token is easier to defend as a utility/credential, but it still needs clear terms.
- A token that is marketed as an investment will attract investors, not fans, and with them regulators.
- A token that is only a discount coupon will not sustain demand.

### The product risk

Fan tokens often fail because the utility is thin. "10% off merchandise" is not a membership; it is a coupon. The utilities that can work are scarce, access-based, and identity-bound:

- Priority ticket windows with real allocation.
- Members-only content and livestreams.
- Voting on a bounded set of community decisions, with a clear "advisory" or "binding" scope.
- Match-day experiences with limited capacity.
- Recognition and status that cannot be bought elsewhere.

### Recommendation

Start with a **non-transferable membership credential** plus off-chain points. Add a PLT-based fan token only after:

1. A legal opinion on the token's classification in the target markets.
2. Evidence that fans value the utility enough to hold it.
3. A clear redemption/expiry policy.
4. A market-making/liquidity plan if the token is transferable.

If you do launch a token, use PLT's issuer controls and keep it utility-first. Do not use it to raise funds.

---

## 7. AI agents are the differentiator — and the liability

Concordium's Agent Registry and CIS-8004 are a strong answer to a real problem: an agent can act on-chain, but who is accountable for it? The registry can bind an agent's keys to a verified human or business, record its metadata, and issue a cross-chain "Verified by Concordium" badge. That is valuable for counterparties.

But the registry does not make the agent safe. The agent's intelligence, tools, inventory access, negotiation, and payment authorization are off-chain. The risks are:

- **Prompt injection** from event listings, messages, or content.
- **Hallucinated availability** or wrong seat/price.
- **Overpayment** or duplicate purchase.
- **Fraudulent sellers** or counterfeit tickets.
- **Liability disputes** when the agent buys the wrong thing.

The permission model should include:

- A scoped authorization object: event, quantity, price ceiling, seller allowlist, time window, and payment method.
- A per-event and per-period spending limit.
- Human approval above a threshold or for any new seller.
- A kill switch and revocation.
- An audit log of every agent action, with the policy version used.
- Clear terms allocating liability between the fan, the agent operator, and the platform.

x402 is a useful payment handshake for agent-to-service transactions, but most ticketing APIs are not x402-native. You will need adapters. Sponsored transactions remove the gas friction. PLLs can provide escrow for resale or agent purchases, but the design is early; do not make it a single point of failure.

---

## 8. Commercial and regulatory constraints

| Area | What to resolve |
|---|---|
| **Ticketing** | Consumer protection, refunds, cancellation, resale laws, anti-bot rules, venue contracts, accessibility, and scanning integration |
| **Payments** | Fiat checkout and PSP relationship; stablecoin/CCD on-ramp; custody and segregation; MiCA/AML obligations; chargebacks |
| **Content** | Music, footage, and livestream rights; DRM; territorial restrictions; creator contracts |
| **Data** | GDPR, deletion, retention, moderation, age limits, and community guidelines |
| **Fan token** | MiCA/securities classification, tax, marketing rules, transfer restrictions, redemption |
| **AI agents** | Consumer protection, payment authorization (e.g., strong customer authentication), liability, and AI Act obligations if the use case is high-risk |
| **Identity** | IDP coverage in target markets, onboarding cost, fallback for fans without acceptable documents, and the disclosure process |

The last row is easy to underestimate. Concordium ID is a strong trust primitive, but it is also a funnel. If a large share of your target fans cannot or will not complete identity verification, the product's addressable market shrinks. Have a fallback: a lower-privilege account with limited access, or a partner-assisted verification path.

---

## 9. Recommended MVP

**Wedge:** one club or artist, one venue, one high-demand event. Prove that verified presales and controlled resale can be both fairer and more profitable than the status quo.

### Phase 0 — Trust-layer pilot

- Off-chain app shell: feed, event pages, checkout, content.
- Concordium ID verification through a verifier service.
- Web3 ID fan credential (membership tier, club affiliation).
- CIS-2 ticket minting after off-chain inventory reservation.
- Controlled resale marketplace with a price cap.
- Fiat checkout; no fan token.
- Agent in read-only mode: monitors availability and alerts the fan.

### Phase 1 — Membership and agent purchase

- Membership subscriptions with on-chain entitlement.
- Content gating by credential.
- Agent purchase with scoped permissions, spending limits, and human approval.
- Sponsor service for gasless transactions.
- Basic rewards and badges.

### Phase 2 — Community and token pilot

- Off-chain community with credential gating.
- Predictions, polls, and challenges with off-chain points.
- Fan token pilot: non-transferable or restricted PLT, after legal review.
- Match-day experiences and auctions.

### Phase 3 — Cross-chain and agent payments

- "Verified by Concordium" badge for agents on other chains.
- x402 adapters for pay-per-view content and agent-to-service payments.
- PLL escrow for resale and agent purchases, if the design is mature.
- Dfns/LEI integration for club and institutional custody.

---

## 10. Go/no-go questions

Before committing, answer these:

1. **What is the wedge?** Verified ticketing, membership, content, or social? If social, Concordium is not the differentiator.
2. **Who is the issuer and who is the verifier?** What is the legal relationship, and who is liable for a bad attestation?
3. **How do fans pay?** Fiat, stablecoin, or CCD? Who holds funds, and under what license?
4. **Are tickets transferable?** If yes, how will you enforce resale caps outside your marketplace?
5. **Is the fan token transferable?** If yes, get a legal opinion before building it.
6. **What can the agent do without approval?** Who is liable when it gets it wrong?
7. **What data goes on-chain?** Almost no personal data should. Can you prove that?
8. **What happens if Concordium IDP coverage is weak in a target market?**
9. **What are the unit economics** of ticketing, subscriptions, resale, and content?
10. **What is the migration path** if Concordium adoption stalls? Can entitlements and badges survive on another chain?

---

## 11. What would change the verdict

**Upgrade to a strong fit:**

- A payments partner solves fiat checkout, recurring billing, and refunds without forcing fans to hold CCD.
- Concordium IDP coverage is high in the target markets, or a lower-privilege fallback path exists.
- The fan token is non-transferable or tightly restricted, and the utility is proven before launch.
- The AI agent is scoped, revocable, insured, and requires human approval above a threshold.
- A club or venue partnership provides real inventory and enforces resale rules at the gate.

**Downgrade to a weak fit:**

- The product is social-first and the chain is decorative.
- The token is the primary acquisition hook rather than a membership benefit.
- Resale caps cannot be enforced because tickets are freely transferable.
- Fans must buy CCD or complete identity verification just to read content.
- The agent can spend money without human approval or clear liability cover.

---

## Bottom line

Concordium is a strong fit for the **trust layer** of a fan network: verified fans, portable membership, controlled ticket assets, compliant token controls, and accountable agents. It is a poor fit for the **engagement layer**: social feed, media, community, search, and recommendations should stay off-chain.

The idea is worth building, but the pitch should change. Do not sell "a fan token and social network on a blockchain." Sell **verified fan access, fair ticketing, real membership utility, and an AI concierge that fans can actually trust**. Use Concordium where it is uniquely strong, and use conventional infrastructure everywhere else. That is the version of this idea that has a defensible reason to exist.

---

## Sources

- Concordium, identity framework: https://docs.concordium.com/en/mainnet/docs/protocol/identity.html
- Concordium, Web3 ID: https://docs.concordium.com/en/mainnet/how-to/web3-id/index.html
- Concordium, Verify and Access: https://docs.concordium.com/en/mainnet/how-to/concordium-id/verify-and-access/index.html
- Concordium, Protocol-Level Tokens: https://docs.concordium.com/en/mainnet/tutorials/plt/index.html
- Concordium, sponsored transactions: https://docs.concordium.com/en/mainnet/tutorials/protocol-level-sponsored-transactions/index.html
- Concordium, x402 integration: https://docs.concordium.com/en/mainnet/how-to/integrations/x402-integration.html
- Concordium, Agent Registry: https://www.concordium.com/article/the-agent-registry-explained
- Concordium, CIS-2 fungible tokens: https://docs.concordium.com/en/mainnet/tutorials/fungible-tokens/index.html
- Concordium, wCCD: https://docs.concordium.com/en/mainnet/tutorials/wCCD/index.html
- EU AI Act, Article 12: https://artificialintelligenceact.eu/article/12/
