# Peak Properties owner onboarding

Static HTML/CSS/JavaScript with the existing Cloudflare Pages Functions backend.

For the workshop walkthrough, mapping questionnaire, and reusable AI-coder prompt,
see [the FutureBuilt build plan](docs/FUTUREBUILT-BUILD-PLAN.md).

## Account and workflow

The backend uses `APTLY_API_KEY` from Doppler project `peak-properties`, config `prd`.
`APTLY_API_TOKEN` remains an alternate binding name. Never put either credential in
browser code, Git, or command-line arguments.

Peak's existing **Owner / Property Onboarding** board is `kxntc7pGLhv43drMA`.
The portal uses its Primary Owner, Owners, and Co-Owner(s) contact links for access.
Related Contacts alone do not grant access. Staff must link the verified owner
contact to the card before it appears. Registration creates a contact, not a new
onboarding card, to avoid duplicate workflows and welcome automations.

- `New Asset` and `Collecting Info`: the owner can complete the form.
- `Info Received`: submission receipt; further editing is disabled.
- `Onboarded`, `Canceled`, archived, or unlinked cards: unavailable.
- Submission appends a labeled, HTML-escaped response and follow-up list to
  **Onboarding Notes**, preserving prior staff notes. It sets **Form Complete**
  to `Yes` and moves the card to **Info Received**.
- Uploaded files remain attached to the card and are identified by field in the
  submission notes. The existing Completed Onboarding Form field is preserved.
- The property address is updated; the primary owner's mailing address is updated
  only when the signed-in contact is that primary owner. Contact corrections and
  all other answers are recorded for staff review, without overwriting mirrored
  unit data or changing owner links.
- Staff can return a card to `Collecting Info` to request another submission;
  saved answers remain available in D1.

## Local preview

With Node.js, npm, and an authenticated Doppler CLI:

```sh
node scripts/preview.mjs
```

Open `http://127.0.0.1:4174`. Set `PORT` to change the port. This uses the real Peak
Aptly API and local D1 session/draft storage. Sending a code or submitting a form
performs real account operations. Restart after code edits.

The script copies only browser assets into a temporary public directory, runs the
existing Pages Functions through Wrangler, and loads the key into a mode-0600
temporary `.dev.vars` outside that public directory. It removes the temporary
directory on normal shutdown. Local D1 state is ignored by Git.

## Hosted configuration

The existing GitHub Actions workflow is preserved and deploys only `main` to the
Cloudflare Pages project named `owner-onboarding`. Before a hosted release:

1. Set repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
2. Bind a dedicated Cloudflare D1 database as `DB` in the Pages project.
3. Set the Pages secret `APTLY_API_KEY` from Doppler `peak-properties/prd`.
   Doppler is used to provision the server secret; the browser never calls it.
4. Optionally set `PORTAL_REPLY_TO` to a verified Peak support address and
   `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET` together for the deployed hostname.

`APTLY_ONBOARDING_BOARD_ID` can override the board ID only for an identical schema.
No old account board IDs or support addresses are used.

## Checks

```sh
node --experimental-default-type=module --test tests/*.test.mjs
```

Tests cover credential/session isolation, owner authorization, address mapping,
workflow stages, and preservation/escaping of submission notes. Live checks are
read-only; no real owner submission or verification email is sent by the tests.

## ChatGPT Sites demo deployment

The portal is published privately at https://peak-owner-onboarding.sshekou.chatgpt.site.
The Sites source checkout is the sibling `peak-owner-onboarding-site` directory,
with its own hosted source repository and `.openai/hosting.json`. It bundles these
Pages route handlers into a Worker, embeds an allowlist of browser assets, and
uses Sites-managed D1 migrations and a server-only Aptly secret. The original
Cloudflare Pages workflow in this repository remains available.

The Sites deployment is owner-private, not an externally accessible owner portal.
Use **Register as an owner** the first time an email is used in Peak's account.
Sign-in alone does not create a missing contact. Email-service failures now return
an actionable error instead of silently leaving the owner on the code screen.
