# Peak Properties owner portal

Owner intake followed by one or more property intakes, backed by Aptly and D1. Plain HTML/CSS/JavaScript with Cloudflare-compatible server handlers.

- [Current FutureBuilt build plan](docs/FUTUREBUILT-BUILD-PLAN.md): architecture, setup questions, authentication, mappings, recreation instructions and demo checklist.
- [Reference form coverage](docs/REFERENCE-FORM-MAPPING.md): all property questions, Aptly keys, adaptations and verification limits.
- [Verified Aptly schemas](docs/aptly/): fields and groups read back from Peak after configuration.

## Current workflow

Email lookup → create an Owner contact if missing → Aptly email-code verification → create/reuse the linked Owner Onboarding card. Submit owner information first, then add Property Onboarding cards from My Properties. Each property links to exactly one owner card; one owner may have many properties.

Owner board: `iR26Sp874uyGEWF66`. Property board: `iaK4g9zZ2az7Ky6tt`. Property-to-owner relationship: `3TKbQRDLq3SuEvNxJ`. These may be overridden with server variables `APTLY_OWNER_BOARD_ID`, `APTLY_PROPERTY_BOARD_ID`, and `APTLY_OWNER_RELATION_FIELD`. The legacy combined board is not used by new intake and is not automatically migrated.

Use `APTLY_API_KEY` as a server-only secret, sourced for Peak from Doppler project `peak-properties`, configuration `prd`. Never expose it in browser assets, Git, arguments or logs. A signed session plus current verified-contact linkage authorizes every request; generic related contacts do not confer access.

Submission writes typed fields and advances the relevant card to Ready for review. Corrections needed reopens it. Staff alone maintain agreement, W-9, ACH and payment-readiness statuses. Tax/bank details and entry codes use separately arranged secure collection. Co-owner and HOA contact names supplied in the form do not grant access.

## Validation and hosting

Run `node --test tests/*.test.mjs`. The Sites checkout additionally runs `npm run build`, producing a Worker with embedded browser assets. Sites applies D1 migrations; the GitHub/Pages checkout retains its existing database initialization and GitHub deployment workflow. Do not overwrite one host's database setup with the other's when syncing.

`node scripts/preview.mjs`, where available in the GitHub checkout, uses real Peak API credentials and local D1 state; sending codes or submitting there performs real account operations. UI verification for the reference-form expansion instead used a temporary synthetic backend, plus automated authorization and mapping tests. Real email delivery and production owner/card saves require an authorized live acceptance test.

The published ChatGPT Site remains owner-private at https://peak-owner-onboarding.sshekou.chatgpt.site/.
