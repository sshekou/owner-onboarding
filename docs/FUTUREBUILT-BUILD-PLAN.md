# Build an Aptly owner onboarding portal

> **Current behavior update:** The entry flow now automatically creates a missing
> Owner contact from the entered email, then requests the email code. Once verified,
> a contact with no linked workflow gets a combined onboarding card and proceeds
> directly to the six-step form. Existing contacts/cards are reused. A separate
> registration choice and staff-created card are no longer prerequisites. The
> historical snapshot below documents the earlier version; use the current source
> and the updated implementation specification at the end for new builds.

FutureBuilt workshop • December 8, 2026

This is a reusable implementation brief for Claude, Codex, or another AI coding assistant. It explains the Peak Properties implementation, the decisions required for another account, and how to verify the result. It contains configuration identifiers, never credentials.

Reference implementation: [owner-onboarding, codex/peak-properties](https://github.com/sshekou/owner-onboarding/tree/codex/peak-properties). The application behavior described here is based on [commit 84c5591](https://github.com/sshekou/owner-onboarding/tree/84c5591). Use that snapshot to reproduce this version; the branch can change later.

## 1. What the portal actually does

Owners verify their email, see only onboarding cards linked to their Aptly contact, complete a six-step form, save drafts, upload documents, and submit their information to the property manager's existing Aptly workflow.

**It sends an email verification code, not a magic login link.** This is passwordless email authentication. Calling it “two-factor authentication” would be inaccurate: there is no separate password or other first factor in this implementation.

| Owner action | Contact exists at that email | Contact does not exist |
|---|---|---|
| Sign in / Email my code | Look up matching contacts; request an Aptly verification email | Return the same generic challenge response, but do not create a contact or request an email |
| Register as an owner | Reuse the matching contact(s); request verification | Create an Owner contact with first name, last name, and email; look it up again; request verification |
| Enter the six-digit code | Confirm through Aptly, verify contact IDs and email again, issue a session | No session unless verification establishes matching contacts |
| Open onboarding | Show only eligible cards with an explicit authorized owner contact link | Show “No linked onboarding yet” if no cards are linked |

Creating a contact does **not** create an onboarding card, link a property, or grant access to somebody else's property. Peak staff create/link the combined onboarding card. The inherited standalone owner-intake creation route is intentionally disabled in this version.

The public sign-in response avoids revealing whether a person exists in the account. A generic “check your email” screen is not proof that an email was delivered.

### Where the email goes

The verification email goes to the normalized email address the owner entered—trimmed and lowercased—which must match an Aptly contact email. During registration, that is the email saved on the new contact. The recipient is not a staff inbox or a card's free-text email field.

The backend calls Aptly's email-verification service. Peak's subject is `Your Peak Properties owner portal code`. Optional `PORTAL_REPLY_TO` controls where replies go; it does not set the recipient or the From address. The code does not configure a custom From address. Confirm sender identity and delivery behavior with the account's Aptly setup and an approved test email before launch.

## 2. Explain it during the session

“The website is an owner-facing form. Aptly remains the source of truth for contacts, property links, and workflow status. The backend verifies the owner's email and checks the contact-to-card relationship on every protected action. Drafts and verification bookkeeping live in a separate database. Submitted answers go back onto the existing Aptly card for staff to review.”

```mermaid
flowchart TD
  A[Owner enters email] --> B{Sign in or register?}
  B -->|Sign in| C[Look up contact by email]
  B -->|Register with name| D[Look up contact; create Owner if absent]
  C --> E{Matching contact found?}
  D --> E
  E -->|No| F[Generic response; no access granted]
  E -->|Yes| G[Aptly emails a six-digit code]
  G --> H[Owner enters code in portal]
  H --> I[Confirm code and matching contact IDs]
  I --> J[Issue signed session cookie]
  J --> K{Eligible card linked to verified owner?}
  K -->|No| L[Ask staff to link onboarding]
  K -->|Yes| M[Complete form; save drafts; attach files]
  M --> N[Recheck ownership, revision, and workflow stage]
  N --> O[Append answers to Aptly notes]
  O --> P[Form Complete = Yes; stage = Info Received]
```

## 3. Discovery interview: ask before adapting the account

The AI coder should inspect the repository and available account schema first, then ask the user to resolve these decisions. Propose defaults from verified evidence. Do not ask the user to paste secrets into chat. Do not silently reuse Peak's field IDs in another account.

### Account and hosting

1. Which organization and Aptly account will this portal serve? Which Doppler project, configuration, and secret name hold its API credential?
2. Which repository and branch should contain the new version? Which Cloudflare account, Pages project, domain, and dedicated D1 database should serve it?
3. Are we building a local demo, a hosted preview, or a production release? Which inbox and test records may be used for delivery and submission tests?

### Board and access mapping

4. Which existing board should the portal use? List matching boards with their names and IDs and let the user choose. Does it combine owners and properties, or use separate linked boards?
5. Which exact person/persons fields grant access: Primary Owner, Owners, Co-Owners, or another explicit relationship? Should co-owners have the same editing rights? Which fields must never grant access?
6. Who creates and links onboarding cards? Keep Peak's staff-managed linking, or implement an explicitly requested alternative? A contact's email match alone must never grant access to an arbitrary card.
7. Which stages are editable, submitted/read-only, completed, canceled, and returned for corrections? What should happen if staff move the card while an owner is editing?
8. What should happen if several contacts share an email, several owners share a card, or one owner has multiple properties? Peak verifies all matching contact IDs and shows the union of authorized cards, with a property picker when needed.

### Email and registration

9. Should new owners be allowed to register, or is access invitation-only? What contact type and minimum fields are required to create a contact?
10. Confirm that codes go to the owner's entered, matching contact email. If a different recipient policy is requested, define how mailbox ownership is verified; never redirect an owner's code to an administrator as a shortcut.
11. What brand name, email subject, support address, and Reply-To address should be used? Is the Aptly sender configured for this account? Does the user actually want an OTP code or a magic link? A magic link requires a separate design and implementation.
12. Should staff or owners receive a separate submission notification? Which recipients, trigger, and template? Peak's portal does not explicitly send a submission notification; existing board automations may react to its changes.

### Answers, files, and presentation

13. Which fields prefill the owner name, mailing address, property address, bedrooms, bathrooms, square footage, and new/existing owner status? Distinguish editable fields from mirrored fields.
14. Which answers should update typed board fields, append to staff notes, or become review requests? Which existing data must be preserved? Should a completed document be generated, or are notes plus attachments sufficient?
15. What should Form Complete be set to, and which stage should follow submission? Inspect any automations triggered by those changes before testing writes.
16. Which questions, required fields, conditional sections, document types, limits, and retention policies are appropriate for this organization?
17. Which logo, photo, crop focal point, colors, and support copy should appear? Peak uses the supplied logo and a Flatirons photo positioned at `66% 50%` with `cover` in the left panel.

Deliver a completed mapping sheet before implementing dependent changes. Unresolved mappings must remain visibly unresolved; do not guess identifiers or create replacement boards without authorization.

## 4. Mapping worksheet and Peak reference

For a new account, record: purpose, board ID, field key, label, field type, permitted read/write behavior, select options, and verification evidence. Labels help discovery; the API key/UUID is what the adapter uses.

| Purpose | Peak Properties mapping | Behavior |
|---|---|---|
| Credential | Doppler `peak-properties` / `prd` / `APTLY_API_KEY` | Server-only secret |
| Combined onboarding board | `kxntc7pGLhv43drMA` | Owner / Property Onboarding |
| Primary owner | `aJBKuZHMCqbmeun3k` | Person; grants access |
| Owners | `zwN5F2ZjR2Hwy5Jzn` | Persons; grants access |
| Co-owners | `ogtuZgtwBJXigE7cD` | Persons; grants access |
| Related Contacts | `relatedContacts` | Does not grant access |
| Property address | `address` | Prefill; update on submission |
| Mirrored address fallback | `qyCNsZo6k4Tby9pRc` | Read fallback; never overwrite mirror |
| Primary owner's mailing address | `Pg4FqLEo5P565QojA` | Write only if submitting contact is the primary owner and a mailing answer is present |
| New/existing owner | `Gazoz9o6fWrgs7LSA` | Exact value `New Owner` enables new-owner editing; other values use existing-owner presentation |
| Bedrooms | `iuMvvA5sC5CgTceEf`, fallback `bedCount` | Prefill only |
| Bathrooms | `jrh6e9gjNznR7ggBb`, fallback `bathCount` | Prefill only; validate suitability for whole-number full-bath question |
| Square footage | `bKw6qgYdes57jpTRQ` | Prefill only |
| Submission notes | `description` | Append escaped, labeled answers and follow-ups; preserve staff notes |
| Form Complete | `uuXX6ah26su2dtfGD` | Set to `Yes` |
| Completed Onboarding Form | `CjYE4rhCL9XdHihKJ` | Preserved; current portal does not generate a PDF or fill this field |
| Editable stages | `New Asset`, `Collecting Info` | Permit form work |
| Submitted stage | `Info Received` | Read-only receipt |
| Closed/unavailable | `Onboarded`, `Canceled`, archived, all other stages | Not exposed |

Owner display name comes from the primary-owner link's name, then the verified contact name, then a placeholder. It is not evidence of a signed management agreement or confirmed legal entity. Ask for a dedicated legal-entity mapping if the new workflow needs one.

`APTLY_ONBOARDING_BOARD_ID` overrides the board ID only. It does **not** remap field IDs, stage labels, or options. Those must be changed in the adapter for a different schema.

Example discovery artifact (a worksheet, **not** an already implemented runtime config loader):

```yaml
organization: "ASK USER"
doppler:
  project: "ASK USER"
  config: "ASK USER"
  apiKeySecretName: "ASK USER — name only"
board:
  id: "DISCOVER AND CONFIRM"
  authorizedContactFields: []
  editableStages: []
  submittedStage: ""
  notesField: ""
  completionField: ""
  completionValue: ""
  propertyAddressField: ""
  mailingAddressField: ""
  relationshipField: ""
  newOwnerValue: ""
email:
  authentication: "six-digit email OTP"
  recipient: "entered email matched to verified Aptly contact"
  subject: "ASK USER"
  replyTo: "ASK USER"
registration:
  enabled: true
  contactType: "CONFIRM"
  createOnboardingCard: false
hosting:
  pagesProject: "ASK USER"
  domain: "ASK USER"
  d1Binding: "DB"
```

## 5. Architecture and source guide

| Layer | Responsibility | Reference files |
|---|---|---|
| Browser | Login/register/code screens, case picker, wizard, review, help, accessibility | `index.html`, `app.mjs`, `styles.css`, `assets/` |
| Shared form schema | Questions, visibility, allowed values, validation, upload fields | `schema.mjs` |
| API routes | Same-origin JSON endpoints; method/origin checks and safe error responses | `functions/api/`, `functions/_lib/http.js` |
| Aptly client | Server-only API key, HTTP calls, timeouts, pagination | `functions/_lib/aptly.js` |
| Account adapter | Field IDs, stage interpretation, address normalization, submission payload | `functions/_lib/peak-board.js` |
| Auth | Contact lookup/creation, OTP initiation/confirmation, resends | `functions/_lib/contact-auth.js`, `functions/api/auth/` |
| Sessions | Signed HttpOnly cookie; current contact-email membership checks | `functions/_lib/session.js`, `functions/_lib/crypto.js` |
| Case workflow | Authorization, draft revisions, submission claims, receipts | `functions/_lib/cases.js` |
| D1 storage | Challenges, limits, drafts, file metadata, submission bookkeeping | `functions/_lib/db.js` |
| Files | Filename cleaning, extension/signature checks, size limits | `functions/_lib/files.js` |
| Local preview | Doppler credential loading; temporary public asset directory; Pages runtime | `scripts/preview.mjs` |
| Deployment | Existing Cloudflare Pages GitHub Actions workflow | `.github/workflows/deploy.yml` |

Keep this a plain HTML/CSS/JavaScript site with Pages Functions. Do not add React, Next.js, or a new application server. The reference already renders its interactive screens with vanilla JavaScript. Its initial HTML has a loading placeholder; if the destination requires useful content without JavaScript or inside a location-less embedded preview, add a real static entry/fallback and verify that environment. Do not claim the reference already meets that requirement.

Doppler supplies secrets to the server environment. The browser never talks to Doppler or holds the Aptly API key. The reference derives signing keys from the Aptly credential using HKDF and a brand-specific salt. Use a distinct cookie name and signing namespace per portal; rotating the credential invalidates existing sessions. The cookie is signed, not encrypted. D1 holds challenge/draft bookkeeping, not a server-side session record.

## 6. Implement in these phases

### Phase A — Inspect and map

Read repository instructions. Create an isolated branch/copy. Using the requested account's credential, read the board list, selected board schema/configuration, select options, and workflow stages. Inspect only the data needed to confirm relationship shapes. Record the mapping sheet and the decisions from Section 3.

Confirm what is a contact, what is a card, and what is a related property/unit. Inspect existing automations before changing stage or completion fields. Do not copy IDs from another account.

### Phase B — Brand and form

Replace the title, visible organization names, logo, hero image, help copy, email subject, cookie name, and signing namespace. Use CSS positioning to crop the supplied photo without changing its source image. Keep text legible over the gradient and check desktop/mobile layouts.

Reproduce the six steps in `schema.mjs`: owner details; property details; inspection/access; utilities/home; HOA/condo; documents/review. Reuse its complete field definitions rather than reconstructing them from a screenshot.

Required behavior includes owner-detail acknowledgement; required property address, occupancy, and association status; whole-number/range validation; email/date validation; and conditional questions. Inspection coordination is shown for vacant/owner-occupied homes, association questions appear only when applicable, and existing owners see protected details with correction requests. The server replaces the submitted contact email with the verified email.

### Phase C — Contact verification

Implement separate sign-in and registration actions. Registration requires first/last name and email. Normalize the email, look up exact contact-email matches, create a contact only in the registration path when no match exists, and requery after creation. Reuse existing contacts without renaming them during registration.

Create an opaque challenge in D1 and return the same public response regardless of whether a contact exists. Initiate the email request in background work and store the returned Aptly request ID and matching contact IDs server-side.

On code submission, validate six digits, challenge expiry, rate limits, and attempt count. Ask Aptly to confirm the request. Intersect the contact IDs returned by Aptly with those bound to the challenge and those still matching the email now. Issue a session only when the intersection is nonempty. Consume the challenge.

Reference limits: 10-minute portal challenge expiry; five attempts per challenge; resend after at least 60 seconds; sign-in starts limited to 10/IP and 3/email per 15 minutes, plus a one-minute email gap; registration additionally limited to 3/IP and 1/email per 15 minutes; verification limited to 30/IP per 15 minutes. Copy the resend-specific guards from source and test them. Upstream Aptly may enforce additional limits.

The session has a 20-minute idle limit and four-hour absolute lifetime. Use HttpOnly, SameSite=Strict, Path=/, and Secure on HTTPS. Recheck email/contact membership on every protected request. Do not store OTPs or API keys in browser storage or log them.

### Phase D — Authorize cards and save drafts

Query the configured owner relationship fields for each verified contact. Independently inspect returned card relationships; do not trust upstream filtering alone. Exclude archived/closed/unrecognized-stage cards. When opening, saving, uploading, or submitting a specific card, load it and prove access again.

Map the account's card into the wizard's internal owner/property structure. Peak uses one combined card; its internal “owner” and “property” objects are not separate Aptly records. For a two-board account, explicitly implement and verify the relationship between the boards.

Show a property picker for multiple cases and a clear no-linked-onboarding screen otherwise. New contacts must not be linked to cards merely because they supplied an address or legal name.

Store drafts in D1 with a revision number, current step, furthest step, answers, and save timestamp. Reject stale revisions rather than overwriting newer work. Validate each completed step and all steps at submission. Drafts are shared by card, so authorized co-owners can encounter revision conflicts. Reference drafts are eligible for opportunistic cleanup after 30 days; this is not a complete retention policy for all tables and attachments.

### Phase E — Files and submission

Accept PDF, JPG/JPEG, PNG, HEIC, and DOCX up to 10 MB/file, with up to five files per multiple-file field. Inspect file signatures, sanitize filenames, and bound request-body size. Upload to the authorized Aptly card and retain field/file metadata in D1. Removing a file from the draft does not delete its existing Aptly attachment.

Revalidate answers, revision, access, and stage before submission. Use a D1 submission claim to reduce duplicate processing and allow recovery after failure. Reload the card immediately before writing; if it is already submitted, avoid appending again.

For Peak: append labeled, HTML-escaped answers, file references, and follow-ups to existing notes; update the property address; update primary mailing only when allowed; set Form Complete to Yes; move to Info Received. Do not overwrite mirror fields, owner links, staff notes, or the existing completed-form field. Legal/contact/HOA corrections remain staff review information, not automatic contact-master updates.

Record the receipt and follow-ups in D1. Keep saved answers for a later staff return to Collecting Info, subject to draft retention. The code does not provide a distributed transaction across Aptly and D1; test retries, staff changes, and interrupted writes. Do not promise exactly-once behavior for every race or failure.

### Phase F — Configure and release

For the reference, `node scripts/preview.mjs` loads the Doppler key into a protected temporary `.dev.vars` outside the served asset directory and runs a local D1-backed Pages preview on port 4174. It uses the real Aptly account. Restart after code edits. For another account, update the script's explicit Doppler project/configuration as well as the adapter; editing `doppler.yaml` alone is insufficient.

Hosted runtime requirements: Aptly API key secret, a dedicated D1 binding named `DB`, optional verified `PORTAL_REPLY_TO`, and both Turnstile keys if bot protection is enabled. Turnstile currently runs only when both site key and secret are present; treat partial configuration as a release error.

Preserve the existing Pages deployment workflow. It triggers on pushes to `main` and expects repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; its project name comes from the repository name. A feature-branch push does not deploy this workflow. Provision the Pages project, hostname, D1 binding, and runtime secrets explicitly. Doppler is not automatically synchronized to hosted Pages by the current workflow.

Validate that credentials, `.dev.vars`, local databases, Git metadata, and server-only source are not publicly served. Verify the hosted result separately from the local preview.

## 7. API contract to preserve and verify

These are the endpoints used by this source snapshot, not a promise of a permanent vendor API contract. Confirm schemas against the target account and current Aptly documentation before implementing changes.

| Operation | Aptly endpoint |
|---|---|
| Discover boards | `GET /api/boards` |
| Read schema / configuration fields | `GET /api/schema/{boardId}` / `GET /api/board/{boardId}/configuration/fields` |
| Find contact by email | `POST /api/contacts/by-email` with `{ email, limit: 10 }` |
| Create contact | `POST /api/contacts` with name, email, and contact type |
| Request verification | `POST /api/contacts/verify-email` with `email`, `emailSubject`, optional `replyTo` |
| Confirm verification | `POST /api/contacts/verify-email/{requestId}/confirm` with `{ code }` |
| List cards | `POST /api/board/{boardId}/list` with pagination and rules |
| Read card | `GET /api/board/{boardId}/{cardId}` |
| Update card | `POST /api/board/{boardId}` with `_id` and changed fields |
| Upload attachment | `POST /api/board/{boardId}/{cardId}/file` with multipart file |

The base URL in this implementation is `https://core-api.getaptly.com`; server requests authenticate with the `x-token` header. Never send this credential from the browser. Handle direct versus `{ data: ... }` response envelopes as the reference does, with explicit validation for auth responses.

## 8. Acceptance checks and honest demo status

Automated tests must cover credential/session isolation, unrelated-card rejection even when an upstream filter returns extra cards, owner/co-owner access policy, closed/archived cards, address normalization, safe note escaping/preservation, and stage/completion mapping.

Before claiming an end-to-end build is ready, also test:

1. Existing owner receives a code at an approved inbox and sees only linked properties.
2. Unknown email on sign-in does not create a contact; registration creates one and requests a code; repeat registration reuses it.
3. Invalid, expired, over-attempted, and reused codes fail; resends invalidate the previous challenge as intended; rate limits work.
4. A verified but unlinked contact sees no onboarding data. Changing a URL/card ID cannot reveal or modify another owner's record.
5. Draft resume, concurrent edits, session expiry, and another authorized owner's edits behave correctly.
6. Uploads respect type/size/count limits; draft removal preserves the Aptly attachment as disclosed.
7. An approved test submission preserves staff notes, stores all intended answers, attaches files, and changes only mapped fields and stages. Verify any resulting board automations.
8. Duplicate submission/retry, upstream failure, D1 bookkeeping failure, and staff returning a card for more information recover without silent data loss.
9. Desktop/mobile layout, hero crop, keyboard access, and help/registration routes work. Secret/source-file URLs are unavailable.
10. The hosted environment passes the same core checks with its own bindings and approved test records.

**Status of the Peak reference at workshop preparation:** five automated tests passed; live account/schema/card reads and a runtime rejection of a nonexistent contact were checked; the local branded preview ran successfully. All three inspected onboarding cards had no owner links in the configured access fields. No live verification email or complete owner submission was tested. Production Cloudflare provisioning was still outstanding. Present those limits clearly; the test suite is not evidence of completed live delivery or production readiness.

For the workshop, arrange an approved inbox and test contact/card in advance. Link the contact in an authorized owner field, choose an editable stage, and review its automation effects. Demonstrate sign-in, code entry, a linked card, draft save, and an authorized test submission. Show the resulting notes and status in Aptly. Do not use a real owner's inbox or submit changes to a real property merely to make the demo work.

## 9. Copy-and-paste instruction for an AI coder

> Build an Aptly owner onboarding portal using this FutureBuilt build plan and the linked reference snapshot. Start by inspecting the repository instructions and connected account schema. Ask me the discovery questions in Section 3 in manageable batches, especially the Aptly account/Doppler secret location, target board, authorized owner-contact fields, workflow stages, answer destinations, registration policy, verification-email recipient policy, subject/Reply-To, and hosting target. Never ask me to paste API secrets into chat.
>
> Produce a verified mapping worksheet before implementing dependent changes. Reuse the plain HTML/CSS/vanilla JavaScript and Cloudflare Pages Functions architecture. Recreate the reference email-code flow, authorization, six-step wizard, drafts, uploads, submission notes, and receipt behavior. Explain clearly that this is email OTP authentication, not a magic link or true two-factor authentication. Keep contact registration separate from onboarding-card creation and owner access.
>
> Replace account-specific identifiers and branding everywhere, including the preview script and session namespace. Do not infer access from an address, create boards, alter workflow semantics, or send live test emails without the relevant user authorization. If I choose a different board shape or authentication method, identify and implement the required adaptation explicitly.
>
> Run the acceptance checks, distinguish mocked/read-only checks from real delivery/submission tests, and leave a reproducible README, mapping sheet, setup instructions, and test report. Report the preview URL, branch/commit, live-test results, and any remaining launch requirements. Do not claim production readiness based only on a local preview.

## Current implementation specification: automatic onboarding

Implement this behavior in place of the historical sign-in/registration split above:

1. Accept email on the single entry screen. Normalize and look up exact contact
   matches in the selected Aptly account. If no match exists, create an Owner contact
   with that email (and supplied name, if available), then requery to confirm it.
2. Request the verification code for both new and existing contacts. Await delivery
   initiation and return a retryable error on failure; do not reveal account existence.
3. Verify the code using the same bound-contact and current-email checks. No card
   or property access is granted before verification.
4. Load existing authorized cases. If none exist and exactly one verified contact
   has no linked workflow, create one combined card: Primary Owner = verified
   contact; New or Existing Owner = New Owner; Stage = Collecting Info; Form
   Complete = No; Do not send onboarding emails = true. The last flag avoids a
   duplicate welcome-email automation, not the requested OTP.
5. Track creation in the owner_intakes table; use an atomic claim and recover a
   matching portal-created card after an interrupted response. Reuse that card on
   refresh/retry. Do not attach the contact to unrelated existing properties.
6. Open the full wizard immediately and collect the owner's name, contact/property
   details, and documents there. Keep the established submission mapping.
7. Ask the builder to confirm contact auto-creation, new-card field mappings, the
   initial stage, and automation-suppression field. Default to this automatic flow
   when reproducing the current portal. Retain staff assistance for ambiguous
   multiple contacts or already-linked closed workflows.

Regression checks must cover missing-contact creation, existing-contact reuse,
verified-contact-only card linking, repeat-start card reuse, and ambiguous identity
rejection. Real email acceptance is not proof of inbox delivery; verify with the user.


## Owner portal sidebar and account sections (December 9, 2026)

After successful email verification, display a rounded 260px floating sidebar inspired by https://www.boardui.com/components/sidebar, implemented in the existing vanilla JS/CSS. Include the verified contact name, email, primary phone, My Profile, My Properties, help, and sign out. Stack navigation above content on small screens. Keep this sidebar visible during onboarding.

My Profile reads `POST /api/contacts/by-email` on the server, intersects results with verified session contact IDs, and exposes only first name, last name, primary phone, and verified email. If several contacts share the verified email, require selecting the contact being edited. Save with `POST /api/contacts` using the authorized `_id`, `firstname`, `lastname`, and `phone` array. Preserve primary phone metadata and secondary numbers. Do not accept arbitrary fields, contact types, or email changes from the browser. Keep email read-only until a separately designed reverification flow is implemented. Use the existing same-origin and session checks on every write.

My Properties reads the Units board (`unit`) using its confirmed `owners` persons field. Query for each verified contact ID, independently recheck each result's owners, omit archived/inactive units, and deduplicate by unit ID. Return only address, status, bedrooms, and bathrooms; never return tenant contacts, access codes, financial data, or full raw cards. Separately show active onboarding records from the configured combined board, with a View button opening the existing form. Preserve automatic contact creation and automatic intake-card creation for eligible new owners.

For another account, ask: Which board holds managed units? Which explicit owner relationship field authorizes access? Are owner links direct or inherited through portfolios? Which inactive/archive flags should hide a unit? Which address/status/bed/bath fields should be shown? Which contact fields may owners edit? How should contacts representing companies be handled? Do not infer ownership from email mentions, tenants, relatedContacts, or a property address. Peak currently uses direct Units → Owners relationships; units without that explicit link will not appear.

Acceptance checks: unauthorized contact IDs fail; email/role fields cannot be overwritten; other phone numbers survive saves; unrelated, tenant-only, inactive and archived unit results are excluded even when returned by upstream; profile save updates the sidebar; navigation saves dirty onboarding drafts first; empty portfolios show guidance; production credentials never enter browser code. Local browser checks use synthetic records, not real owner mutations.


## Default entry and portfolio context (December 9, 2026 update)

On sign-in or session restoration, load the verified contact's onboarding cards. Open the only unfinished request directly, or show a chooser containing unfinished requests when several exist. Submitted requests must not force a returning owner back into onboarding; show My Properties instead. After successful submission retain the receipt and provide Go to My Properties.

When no card exists, reuse the contact found by verified email (create the contact only if absent), atomically claim intake creation, create the combined Owner / Property Onboarding card with that contact as Primary Owner, and open the existing six-step form. Resume the same card on retries. Drafts and submissions remain attached to this board. A completed/closed historical card must not trigger duplicate creation. Ambiguous multiple contacts still require staff linking.

My Profile uses the same contact ID attached to Portfolios → Owners (`portfolio` board, `owners` persons field). Load and display only portfolios whose explicit Owners list contains a verified session contact, and recheck every returned result. Save profile edits to that existing contact so its portfolio association remains intact; do not create a second contact or write onboarding form answers to portfolio cards. Missing portfolio links must not block onboarding. Fetch portfolio context only when the user opens My Profile.


## New Owner Onboarding board: live form mapping

Owner intake now uses `APTLY_OWNER_BOARD_ID`, defaulting to Peak’s new Owner Onboarding board `iR26Sp874uyGEWF66`. The property case APIs still use the original combined board during this staged transition. The new Property Onboarding board `iaK4g9zZ2az7Ky6tt` is not yet connected to the portal.

After sign-in, look up the verified contact’s owner card. Reuse a single existing explicitly linked owner card, or create one atomically when none exists. Open the owner form first for unfinished intakes. Preserve the same card and server-side draft on return visits. Use the new board ID in intake and draft keys so legacy combined-board drafts cannot be confused with owner-only drafts.

Submission mapping: `legalName` → `ownerLegalName`; mailing inputs → `ownerMailingAddress`; `paymentMethod` → `ownerPaymentMethod`. The primary owner contact is bound server-side to the verified contact ID. Name and phone changes update that contact while preserving additional phone numbers and verified email. Set `ownerIntakeSubmittedAt` and stage `Ready for review`; a correction round also sets `ownerIntakeResolvedAt`. Draft saves stay in D1 until submission.

Display agreement, W-9, ACH authorization, and payment setup status as read-only values from the card. Owners cannot mark ACH approved, mark an agreement signed, select a different primary contact, or change relationship classification through the form. Preserve staff notes and review fields. ACH authorization itself is collected separately. R5 is not part of Peak’s form.

Owner completion shows a receipt with access to My Properties. The next property phase must link one owner onboarding card to many property onboarding cards, with a single owner-card relationship on each property intake. Do not silently remap old combined-board submissions or drafts.
