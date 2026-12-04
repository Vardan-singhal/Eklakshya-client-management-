# Eklakshya Business Manager

Requires Node.js 22.19+ and MongoDB Atlas or a MongoDB replica set. Workspace imports, demo resets, initial account setup and account deletion use transactions so failed operations roll back together. A standalone MongoDB server must be configured as a replica set.

1. Install dependencies with `npm install`.
2. Edit `.env` (or copy `.env.example`). Add your connection string to `MONGODB_URI`. Set `MONGODB_DB_NAME` to the database you want to use. This explicit name overrides any database name in the URI.
3. For Atlas, allow your server's IP address and give the database user read/write and index creation access to this database. URL-encode special characters in the username/password.
4. Run `npm run dev` and open `http://localhost:3000` (or your configured port). Create the owner account through the website on first launch. Collections and indexes are initialized automatically.

## Configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Private MongoDB connection string, starting with `mongodb://` or `mongodb+srv://`. Left blank for you to supply. |
| `MONGODB_DB_NAME` | Database name; defaults to `eklakshya_clients`. |
| `MONGODB_DNS_SERVERS` | Optional comma-separated DNS servers for this Node process, such as `1.1.1.1,8.8.8.8`, if the system resolver cannot resolve Atlas SRV records. Does not change OS settings. |
| `PORT` | Web server port; defaults to 3000. |
| `SESSION_COOKIE_NAME` | Authentication cookie name; changing it signs users out. |
| `SESSION_TTL_DAYS` | Lifetime of new sessions, 1?365 days. Existing sessions keep their expiry. |

`npm run dev` and `npm start` watch `.env` and restart automatically when saved. Start once with these commands to enable watching. Refresh the browser after the brief restart. Shell/hosting environment variables take precedence; avoid conflicting values in Next.js mode-specific environment files. Switching databases does not transfer existing data.

In local development, failed Atlas SRV/TXT DNS lookups automatically retry with Cloudflare (`1.1.1.1`) and then Google (`8.8.8.8`) DNS. An explicit `MONGODB_DNS_SERVERS` value is tried first. The fallback changes only the Node process resolver and retains the original MongoDB URI, credentials, TLS and database. Authentication and other connection errors are not retried through DNS. Production uses only the system resolver or your explicit DNS configuration.

Production: `npm run build`, then `npm start`. Building does not require MongoDB credentials; database operations require a working URI. Managed hosting may require updating its environment settings and redeploying. Future `NEXT_PUBLIC_*` settings require a rebuild; never expose credentials through that prefix or through Next.js client configuration.

The database stores users, hashed passwords, hashed session tokens, per-user records and settings. Indexes enforce unique emails and record IDs and expire sessions. Expiry is also checked during every authentication lookup. Deleting an account deletes its sessions, records and settings together. Workspace import retains the existing JSON backup format. Export a backup from the old application before switching databases, then import it into your newly created MongoDB account; SQL users and sessions are not copied automatically.

The complete supplied logo is served from `public/full-logo.webp` and used across login, loading, navigation, browser icons and printed documents. Keep its full proportions when replacing the file.

## Verification

Run `npm run test:dns`, `npm run typecheck`, `npm run lint`, and `npm run build`. After building, run `npm run test:integration` for API tests against an isolated temporary MongoDB replica set. Tests download a MongoDB executable on first run and require network access then. They never use your configured database.

MongoDB transaction reference: https://www.mongodb.com/docs/drivers/node/current/crud/transactions/

## Quotation management

The existing Quotations sidebar entry now opens a dedicated catalogue/website quotation module. Creation is at `/#/quotations/new`; preview is at `/#/quotations/:id`; editing is at `/#/quotations/:id/edit`. The existing dashboard shortcut `/#/quotations?new=1` still works. Existing clients, authentication, hash routing, Bootstrap components, gold theme and other CRM modules remain in place.

The implementation extends the existing architecture in four parts: shared validation/pricing, authenticated MongoDB persistence and numbering, two independent server PDF templates, and CRM creation/list/preview/sharing screens. Defaults and visual hierarchy were checked against the supplied Harshit Bansal catalogue and Mr Prabhat website PDFs. Monetary inputs start at zero rather than copying the reference prices.

### Files

Service selection now reads every category from CRM Settings, including custom categories. Website Development and E-commerce Website use the website template; Catalogue Designing uses the catalogue template. All other services use the independent `ServiceQuotationTemplate`, with paid/included line items, tax, payment stages, scope, deliverables, responsibilities and acceptance. Website-only SEO/hosting/maintenance fields are hidden for these services. The selected service is saved in `serviceCategory` and appears in the list, filters, PDF, preview and sharing messages. General service quotations use the secure `EKS/SRV/MM/001` sequence. Existing website/catalogue quotation records remain compatible.

New production files:

- `src/lib/quotations/model.mjs`: defaults, snapshots, validation, pricing, expiry, phone normalization and message drafts.
- `src/lib/quotations/api.mjs`: browser API/download helpers.
- `src/lib/server/quotations.js`: quotations, atomic numbering, revisions, events, client deduplication and sharing operations.
- `src/lib/server/quotation-pdf.mjs`: independent `CatalogueQuotationTemplate` and `WebsiteQuotationTemplate`.
- `src/lib/server/quotation-email.mjs`: server-only SMTP transport with PDF attachments.
- `src/app/api/quotations/[[...path]]/route.js`: authenticated quotation API.
- `src/screens/QuotationEditor.jsx`, `src/screens/QuotationPreview.jsx`, `src/styles/quotations.css`.
- `public/quotation-assets/`: PNG converted from the existing CRM logo, bundled Noto Sans regular/bold fonts and their SIL license.

Updated production files: `src/screens/Quotations.jsx`, `src/components/forms/QuotationForm.jsx`, `src/components/App.jsx`, `src/app/layout.jsx`, `src/db/index.ts`, `src/app/api/records/route.js`, `src/app/api/auth/users/route.js`, `src/lib/server/seed.js`, `next.config.ts`, `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, and this README. The records/account/import changes protect managed quotations from generic edits, preserve them during imports and clean up their private documents during account deletion or explicit workspace clearing. The earlier local MongoDB DNS fallback remains in place.

Verification additions: `tests/quotations.test.mjs`, `tests/quotation-pdf.test.mjs`, `tests/quotation-api.test.mjs`, and `scripts/inspect-pdf.mjs`. QA PDFs/PNGs are generated into ignored `tmp/pdfs/` directories.

### Database and numbering

New MongoDB collections are `quotations`, `quotation_counters`, `quotation_revisions`, `quotation_files`, `quotation_events` and `quotation_email_jobs`. Necessary indexes initialize on first database access. No destructive migration is required. Records and PDF queries always include the signed-in user's ID, matching the CRM's existing workspace isolation. The existing `records` collection contains a projection for dashboard/search compatibility; generic record APIs cannot overwrite a managed quotation.

Numbers are reserved atomically on the backend, with a unique database index: `EKS/CAT/MM/001` and `EKS/WEB/MM/001`. Sequences are global per type/month, continue across years because the requested number contains no year, and are never reused after deletion. Failed reservations can leave gaps. A submission key makes retried creation idempotent. Revision checks reject concurrent edits with HTTP 409.

Legacy quotations remain available. Their first PDF preview/download is stored as revision 0. Saving upgrades a legacy quotation to a new UUID and securely assigned number, retaining its original PDF and history. Client contact details are independent snapshots. Adding a client reuses the existing client form and deduplicates against matching email, normalized phone or name/company in a transaction.

### Pricing rules

Catalogue estimates, scenarios and actual-page final calculations all use the configured per-page rate, percentage/fixed discount, additional charges and tax. A fixed discount is capped at the page subtotal. Actual-page billing is displayed separately and does not silently replace the quotation estimate.

Website development includes paid service rows, explicitly added first-period SEO and extra first-year maintenance. Included rows add no payable amount. Infrastructure marked Extra adds to the payable total; Included, Quoted Separately and Not Applicable do not. Future SEO/maintenance periods are separate. Payment stages allocate the development cost; infrastructure extras and tax are displayed as additional. Allocation must match unless the custom schedule option is enabled. Percentage rounding adjusts the last stage to preserve the exact total.

### API

All endpoints use the current CRM session cookie. Unauthorized requests return 401; another user's quotation returns 404. JSON mutations are validated and totals recalculated on the server.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/quotations` | Filter/search/sort, counts and pagination |
| POST | `/api/quotations` | Save and generate revision 1; `Idempotency-Key` header required |
| GET | `/api/quotations/:id` | Details, revisions, sharing configuration and history |
| PUT | `/api/quotations/:id` | Save a new revision; `expectedRevision` required |
| DELETE | `/api/quotations/:id` | Delete the quotation and its private files/history |
| POST | `/api/quotations/:id/generate-pdf` | Prepare the current saved PDF URL |
| GET | `/api/quotations/:id/download` | Download saved PDF; `revision=N`, `inline=1` for protected preview |
| POST | `/api/quotations/:id/share-email` | Review/send text plus exact PDF; submission key and expected revision required |
| POST | `/api/quotations/:id/share-whatsapp` | Record initiation and return Click-to-Chat URL |
| POST | `/api/quotations/:id/duplicate` | New Draft with new number; submission key required |
| PATCH | `/api/quotations/:id/status` | Explicit status change; expected revision required |
| POST | `/api/quotations/clients` | Add/select a deduplicated CRM client |

### PDF and sharing

`@react-pdf/renderer` creates actual A4 PDFs on the backend using embedded fonts and the existing logo. The two templates follow their different reference sections, with black banners/table headings, gold accents, alternating rows, automatic footers/page counts and acceptance blocks. Standard examples fit two pages; longer content flows to extra pages. Each revision's exact bytes are stored in MongoDB, so preview, download and email attachments use the same document. The per-file limit is 8 MB; oversized input is rejected. Vercel tracing explicitly includes the logo/fonts, and the renderer/SMTP modules use the Node runtime.

WhatsApp opens the snapshot's normalized number and prepares a message. The PDF is downloaded for manual attachment. Popup-blocked browsers get a link to open the prepared chat. History records `whatsapp_share_initiated`, never confirmed delivery. Email records `smtp_accepted`, not recipient delivery. Sharing does not change acceptance or automatically mark a quotation Sent; change status explicitly after reviewing the outcome. An email submission key prevents duplicate sends when the same request is retried. Failed/uncertain attempts require reviewing history before starting another attempt.

### Email configuration and deployment

Set these server-side environment variables locally in `.env` and in the Vercel project's environment settings:

```dotenv
SMTP_HOST=smtp.your-provider.example
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME="Eklakshya Solutions"
SMTP_FROM_EMAIL=
```

Use the provider's verified sender address and SMTP credentials. Port 465 uses immediate TLS; other remote ports require STARTTLS. Local SMTP test servers may use loopback without TLS. SMTP is optional for quotation creation/PDFs/WhatsApp; email controls explain missing configuration. Credentials never enter client bundles. Existing required database configuration remains `MONGODB_URI` and optionally `MONGODB_DB_NAME`; Atlas must allow connections from the deployment and the database role must support indexes and transactions.

Install with `npm ci`, run the checks below, and deploy this existing Next.js repository through its existing Vercel project. Vercel uses `npm run build`; no separate PDF service or browser binary is required. Redeploy after setting environment variables. For local use run `npm run dev`; refresh an existing tab after Next reloads the updated configuration. Configure real business details in Settings before generating client quotations. No production deployment or external client email is performed by the implementation tests.

Use MongoDB backups to preserve quotation documents, revisions, binary PDFs and history together. The existing JSON workspace export includes current quotation snapshots; importing it into a different/empty workspace restores them as legacy quotations, without the separate immutable PDF/history collections. Importing into the same workspace preserves its managed quotations and existing PDF history. Explicit Clear All and account deletion remove their quotations and private files. Counters remain reserved to prevent number reuse.

### Quotation verification

```text
npm run test:quotations
npm run test:dns
npm run typecheck
npm run build
npm run test:quotations:integration
npm run test:integration
```

The pricing/PDF suite checks both quotation types, page scenarios, discounts, actual-page billing, included/paid services, optional/explicit SEO, infrastructure, maintenance, payment allocation/rounding, validation, client snapshot independence, phone normalization and expiry. PDF checks verify two A4 pages for standard examples, embedded rupee glyphs, page numbering, margin bounds, internal-note exclusion and additional pages for long content. The API suite uses its own temporary MongoDB replica set and a local SMTP sink to verify creation, client deduplication, numbering under concurrent requests, idempotency, immutable revisions, legacy upgrades, filtering, duplication, deletion, sharing history, exact email attachment bytes and cross-user denial. It never emails real client addresses. The existing integration suite exercises authentication, CRUD, imports, rollback and account cleanup.

Browser automation was unavailable in the implementation environment. Before release, manually verify desktop/mobile forms, client selection, navigation, PDF iframe/download behavior and the WhatsApp popup/manual attachment flow in your supported browsers. Automated API checks validate the WhatsApp URL, but do not send WhatsApp messages or prove recipient delivery. Production SMTP credentials/deliverability require a test to an address you authorize. Existing React hook lint errors in unrelated CRM screens are outside this change; the quotation implementation is linted separately.

Verified implementation results: all 22 tests passed (13 pricing/PDF, one quotation API lifecycle, one existing CRM integration lifecycle and seven DNS fallback tests). Type checking, targeted quotation/integration-file lint and the production build passed. Both standard PDF templates and the five-page long-content example were rendered and visually inspected. The API tests also confirmed legacy revision-0 preservation, matching legacy IDs in different user workspaces, concurrent idempotent submissions, expiry protection and quotation/PDF cleanup after account deletion. Font/logo inclusion was checked in the Vercel file-tracing manifest. Production SMTP and interactive browser checks remain as described above.
