# Build a branded Aptly owner onboarding portal

This is the current build specification for the Peak Properties implementation, updated December 9, 2026. Give this document, the repository, and `docs/REFERENCE-FORM-MAPPING.md` to Claude or Codex. Earlier combined-board behavior has been replaced by separate owner and property onboarding boards.

## What the app does

An owner enters an email. The server looks up Aptly contacts by email; if no contact exists it creates an Owner contact, then asks Aptly to send a verification code to that email. The owner enters the code in the portal. Only after Aptly confirms the verification does the server establish a signed session. It does not send a completed-onboarding link as a substitute for verification.

After sign-in, a new owner starts in owner intake. The server finds an Owner Onboarding card whose primary-contact field points to the verified contact. It reuses an unambiguous existing card or creates one if none exists. Owner intake collects entity name, co-owner name, contact name/phone, mailing address/country, entity documents, and payment preference. Staff-maintained agreement, W-9, ACH, and payment-readiness statuses are displayed separately. Submission writes typed fields to the owner card and moves it to Ready for review.

The owner can then use My Properties → Add a property. Each property gets its own Property Onboarding card with exactly one relationship to that owner card. Multiple property cards can share the same owner. The nine-step property form covers owner confirmation, property basics, access, interiors/systems, utilities/maintenance, association/compliance, insurance/services/pets, documents/preparation, and review. Each submission updates that property card, preserves the owner relationship, and moves it to Ready for review.

My Profile edits only the verified contact's name and primary phone. It shows portfolios explicitly linked to that contact. My Properties separately shows managed units explicitly linked to the contact, and onboarding cards linked through their owner card. An onboarding property is not automatically converted into a managed unit; staff complete that operational step.

## Ask the customer these questions before mapping another account

Ask in small batches. First inspect the destination account's schema so questions name real boards and fields. Do not reuse Peak IDs for another customer.

1. Which Aptly account and server-side secret configuration should this use? Which hosting project, source repository, audience, and approved logo/photo?
2. Which board is Owner Onboarding? Which is Property Onboarding? Reuse existing boards or create them? Which folder, icon, color, stages, and initial card fields should they use?
3. Which Owner Onboarding field identifies the primary contact allowed to sign in? Can co-owners sign in too, or is intake limited to the primary contact? This build allows only the primary contact; merely supplying a co-owner name does not grant access.
4. Which Property Onboarding relationship points to the Owner Onboarding card? Confirm one owner per property intake and many property intakes per owner. Inspect the destination-board filter. Native Aptly card links can contain several cards; enforce the one-parent rule in server code and tell staff to select one.
5. Which email should receive verification? Default: the owner-entered email, matched to an Aptly contact and confirmed by Aptly's verification service. Do not route all owners' codes to an administrator. For acceptance testing, ask for the user's own test email. Confirm sender configuration, branding, delivery and resend behavior in that Aptly account.
6. Should unknown emails create a new Owner contact automatically? What fields/contact type are required? How should duplicate contacts or multiple owner cards be resolved? Default: automatic contact creation, but ambiguity requires staff help rather than arbitrary selection.
7. Which owner and property fields map to each form question? Confirm exact keys, types, dropdown options, required fields, conditional sections, and staff-only fields. Use the accompanying field map as the question inventory.
8. Where are W-9 and ACH authorization collected? Which status, receipt date and review fields track them? What secure handoff process handles door/alarm codes? Supply real external form URLs if links should be shown; never invent them.
9. Which insurance wording, access-installation choices/prices, preparation requests, pet preferences, and legal acknowledgments are approved? Do not adopt another manager's prices or contractual terms. This implementation asks for preferences and staff review, without authorizing charges.
10. Which portfolio and managed-unit owner fields determine visibility? Confirm support contact details, idle/session lifetimes, file limits and draft retention.

## Architecture to preserve

Use plain HTML, CSS, and browser JavaScript; retain the existing repository layout and its GitHub deployment workflow. No React or other replacement framework is needed. The static login content is in `index.html`; authenticated screens are in `app.mjs`. Form definitions and validation are shared in `schema.mjs`. Server functions live in `functions/api`; integration logic lives in `functions/_lib`.

The GitHub version runs on Cloudflare Pages Functions with a D1 database. The ChatGPT Sites version bundles the same handlers into a Worker ES module at `dist/server/index.js` using the existing `scripts/build-worker.mjs`. Sites uses tracked D1 migrations; its `db.js` assumes migrations ran. The GitHub checkout's database setup differs. Preserve this difference when syncing changes.

Never put an Aptly token in browser code. Inject `APTLY_API_KEY` through the host's secret settings. Doppler is the source of Peak's key, not an API proxy that the browser calls. All authenticated Aptly requests originate on the server with `x-token` over verified TLS.

## Current Peak configuration

| Item | Value |
|---|---|
| Source | github.com/sshekou/owner-onboarding, branch `codex/peak-properties` |
| Owner board | `iR26Sp874uyGEWF66` |
| Property board | `iaK4g9zZ2az7Ky6tt` |
| Property-to-owner field | `3TKbQRDLq3SuEvNxJ`, label `Owner Onboarding` |
| Owner identity field | `ownerPrimaryContact` |
| Owner stages permitting edits | Awaiting owner information, Corrections needed |
| Owner stages permitting property intake | Ready for review, Onboarded |
| Property stages displayed | Awaiting property information, Corrections needed, Ready for review |
| Submission stage | Ready for review |
| Portfolio membership | `portfolio.owners` |
| Managed property membership | `unit.owners` |
| Doppler | project `peak-properties`, config `prd`, secret `APTLY_API_KEY` |
| Hosting | peak-owner-onboarding.sshekou.chatgpt.site, owner-private |

Server configuration accepts `APTLY_OWNER_BOARD_ID`, `APTLY_PROPERTY_BOARD_ID`, and `APTLY_OWNER_RELATION_FIELD`. The relationship lookup also uses its confirmed label through the board schema. Replace the account-specific defaults during a new-account build. The old `APTLY_ONBOARDING_BOARD_ID` combined-board setting no longer controls property intake.

## Build sequence for an AI coder

1. Read repository instructions and inspect the current source, host configuration and account schema. Record an explicit mapping before coding. Do not silently change the publication audience.
2. Find or create the two boards with their stages. Add fields with stable UUIDs matching the approved map. Use Aptly types: string/text, address, number, date/datetime, singleselect/multiselect, person/persons, file/files. Use labels for dropdown writes, arrays of labels for multiselects, numbers for numeric fields, and file IDs for attachment fields.
3. Create the Property → Owner relationship in Aptly's UI, filtered to the owner board. Relational fields cannot currently be added by the configuration API. Read the resulting UUID from the schema. API card-link writes use `[{"_id":"ownerCardId"}]`. Never accept the parent ID from an unauthenticated client or trust a client-selected contact.
4. Group fields logically. The current property groups cover property details, inspection/access, interiors, utilities, exterior/service coverage, HOA, insurance/services, pets, documents, preparation, and staff review. The staff Start Card shows title, stage, parent owner and property address. Hide tasks, tags, generic files, last action, due date and internal review fields. Put boards in Owner CRM with appropriate icons/colors.
5. Implement email lookup and contact creation, verification start/resend/confirm, server-side challenges, rate limits and signed cookies. Keep unknown-email handling clear without disclosing existing contacts. Confirm every contact in the session remains associated with the verified email on each request.
6. Implement owner-card creation/reuse. Store a D1 claim by board/contact to prevent duplicate concurrent creates; recover an interrupted create before retrying. For multiple contacts/cards, require staff resolution. Keep legal names locked once confirmed or the management agreement is fully signed. Restrict writes to owner-input fields; owners cannot approve ACH, W-9, agreements, or their own access.
7. Implement property creation with a random request ID and D1 claim. Repeated requests return the same created card; a new request can create another property for the same owner. Re-read the parent and primary-contact relationship before access and submission. Reject missing, archived, unrelated or multi-parent records. Preserve existing staff fields.
8. Build the staged form from `schema.mjs`. Add responsive labels, checkboxes, selects, conditional groups, server validation, a review summary and accessible errors. The final name/accuracy confirmation is an intake acknowledgment, not a contract signature. Keep My Profile and My Properties navigation available; save drafts before leaving an unfinished form.
9. Store unfinished answers in D1 with compare-and-swap revision checks. Save on Continue, Back, step navigation and tab navigation; provide Save draft/Save and exit. Do not claim every keystroke is saved. Uploaded files are immediately attached to Aptly and tracked independently from draft revisions. A submission writes the typed form fields to Aptly and advances the card last.
10. Validate upload size/type on the server, authorize the card before upload, and record returned file IDs. Merge multiple attachments without replacing staff files. Track Attached / Not applicable / Will send later per document category and flag missing evidence. Removing a draft file removes its selection, not necessarily the already uploaded Aptly attachment; document that retention behavior.
11. Add My Profile using explicit verified-contact authorization, and portfolio/unit views using confirmed owner fields. Never infer ownership from generic related contacts, tenants, vendors, or an email string in a property note.
12. Test the scenarios below, build, deploy through the host's supported flow, preserve audience, and return the live URL. Update this plan and field map to match the final code.

## API calls used

Base: `https://core-api.getaptly.com`, server-side `x-token` header.

| Purpose | Call |
|---|---|
| Discover boards | GET `/api/boards` |
| Read field keys | GET `/api/schema/:board` |
| Read/configure fields | GET/POST `/api/board/:board/configuration/fields`; PUT individual field UUID |
| Field groups | GET/POST `/api/board/:board/configuration/groups`; PUT individual group UUID |
| Start Card order | PUT `/api/board/:board/configuration/start-card-order` |
| Contact lookup | POST `/api/contacts/by-email` |
| Create/update contact | POST `/api/contacts` (include `_id` for updates) |
| Send verification | POST `/api/contacts/verify-email` |
| Confirm code | POST `/api/contacts/verify-email/:requestId/confirm` |
| List cards | POST `/api/board/:board/list`, paginated with rules |
| Read card | GET `/api/board/:board/:card` |
| Create/update card | POST `/api/board/:board` (include `_id` for updates) |
| Attach document | POST `/api/board/:board/:card/file`, multipart `file` |

Use official current documentation at https://docs.getaptly.com/llms.txt. Do not guess endpoint capabilities. `scripts/configure-reference-fields.mjs` is the re-runnable Peak configuration script; it adds missing fields and updates groups, then stores verified schema snapshots. Adapt its board IDs and relationship key before using it elsewhere.

## Validation and demonstration

Run `node --test tests/*.test.mjs`. In the Sites checkout also run `npm run build` or the Sites build helper. Current coverage includes unknown-email contact creation, verification service errors, owner draft/revision behavior, restricted owner/contact updates, portfolio/unit authorization, one owner with two property cards, cross-owner rejection, ambiguous-link rejection, parent revalidation at submit, retry-safe child creation, typed field mapping, file-ID merging, missing-document follow-up and complete live-schema mapping.

For a FutureBuilt demonstration:

1. Show the two grouped boards and the property's Owner Onboarding relationship.
2. Sign in using an approved test email and verify actual code delivery.
3. Show a new contact and owner card, or demonstrate reuse of an existing contact/card.
4. Complete owner details; show the owner card changing to Ready for review and the staff-controlled document/payment statuses.
5. Add two properties. Walk one through all sections, save a draft in the second, and reopen it.
6. Submit one property and show typed field values, file attachments, follow-ups and parent link in Aptly.
7. Put that property into Corrections needed; show reopening and resubmitting without duplicating the card.
8. Use another test owner to confirm they cannot access the first owner's property, even with its URL/ID.

Use synthetic records or customer-approved test contacts. The local browser walkthrough for this release used a stand-in API and proves UI behavior, not real email delivery or production mutations. Production OTP delivery, real contact creation, upload storage, and owner/property submission should be acceptance-tested with an authorized test owner before external launch. ChatGPT Sites remains owner-private until the user explicitly changes its audience.

## What is intentionally separate

W-9/tax identifiers, ACH/bank authorization, access-code delivery, and management agreement signatures need their approved collection/signing workflows. This portal tracks their status or asks for staff follow-up. Acadia's prices, financial authorizations and legal terms are not carried over. R5 is not part of Peak's onboarding. Existing records on the legacy combined board are not migrated automatically.
