# Membership NFT Metadata

`FanMembership` stores an off-chain metadata URL per tier. The contract stores
only the URL and an optional SHA-256 hash; the JSON and artwork live on IPFS or
another public store.

## 1. Prepare the files

Use the example in [membership-tier-1.example.json](membership-tier-1.example.json)
as a starting point. Replace the example CID and the tier details.

The metadata can include any fields your frontend needs. The example uses the
same `name`, `description`, `display.url`, and `attributes` shape as the
Concordium NFT tutorial.

## 2. Pin the image and metadata

Use one of the options from the Concordium NFT minting tutorial:

- Run IPFS Desktop or Kubo locally and add the image and JSON.
- Use Pinata or another pinning service.

If you use a local node, keep it online or pin the files through a service so
the CIDs remain retrievable.

After uploading, you get two CIDs:

- image CID, referenced inside the JSON as `display.url`
- metadata CID, referenced by the on-chain `metadata_url`

## 3. Set the tier

Call `setTier` with the profile owner account. Include:

- `metadata_url`: `ipfs://<metadata-cid>` or
  `https://<gateway>/ipfs/<metadata-cid>`
- `metadata_hash`: optional SHA-256 of the metadata JSON

Use an HTTPS gateway URL if the wallet or marketplace that reads the badge does
not resolve `ipfs://` URIs.

## 4. What happens on subscribe

`subscribe` and `grantSubscription` mint one non-transferable CIS-2 membership
NFT per `(fan, profile)`. Renewal reuses the token and refreshes its expiry and
metadata. `hasAccess` remains the authoritative entitlement check.
