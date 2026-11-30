# MedQora health publishing platform

MedQora has a database-backed health journal and disease directory. The initial library contains five source-linked articles and three disease guides, with no invented medical reviewer. The blue and leaf identity, cover imagery, and Motion interactions are used throughout the public site. Consultation booking is planned for later.

## Run on this computer

Requires Node.js 24 or newer. Install project dependencies first with `npm.cmd install` in PowerShell or `npm install` in other shells. The Motion library runs local page-entry, scroll-reveal and pointer-hover animations; its production browser bundle is built into the site.

```powershell
cd C:\Users\ACER\Documents\Codex\2026-11-28\new-chat-7\vedacare
npm.cmd run admin
npm.cmd start
```

Choose your admin email and a password of at least 12 characters. Password input is hidden. Open http://127.0.0.1:8124 and sign in at `/login`.

Use `npm.cmd` in Windows PowerShell when its execution policy blocks `npm.ps1`. On other shells, `npm` works normally. Running `npm.cmd run admin` again resets that account's password and revokes its sessions.

## Publishing without coding

The public navigation has no admin-login link. Bookmark `/login` or `/dashboard` on your site. Your brother signs in with an admin account; daily writing does not require a terminal, GitHub or code. The owner creates his account once by running `npm run admin` on the production server with his email and a password he chooses. Accounts currently have equal publishing and monitoring access.

1. Open **Write an article** from the dashboard.
2. Enter the title, author, category, keywords and short introduction. The article link is generated from its title.
3. Choose **Upload a picture**, select a PNG/JPG/WebP, and add a description. Images up to 15 MB are resized in the browser; the stored image must be under 1.5 MB. You may also use a library picture.
4. Write in the **About**, **Symptoms**, **Allergies & sensitivities** and **When to seek medical help** sections as appropriate. Rename or remove them, use **Add a section** for any other topic, and use **Up/Down** to reorder. Empty sections are hidden. Disease guides retain their standard condition fields and accept additional custom sections.
5. Add source names and their HTTPS links in separate boxes. A published health article requires at least one source. Name a medical reviewer only if they actually reviewed it.
6. **Preview article** shows the layout without publishing. **Save draft** keeps work private. **Publish article** makes it visible immediately in search, the article list and the homepage's six newest articles. Disease guides appear in the condition directory and its homepage section.
7. Open **Edit** to update it later. **Unpublish & save draft** takes it out of public lists and makes its article URL unavailable.

Readers can search titles, summaries, keywords, symptoms and custom section text. A search such as cancer finds matching published content when you have added it; it does not invent articles for missing topics. Article pages have a cover, contents menu, section headings, sources, reading time, progress indicator, larger-text mode, copy-link and print controls.

The dashboard shows published/draft counts, daily article opens and the most opened articles over the last 30 days. Opens are deduplicated per article per browser tab session per UTC day, not unique readers or verified people. Signed-in admin visits are excluded. Analytics stores random event identifiers, article IDs and UTC dates, not reader names, IP addresses or search terms. Records older than 90 days are removed when another open is recorded. Browser storage restrictions, scripts being blocked and bots can affect counts.

Categories are editable. Slugs are unique per content type; changing one changes its link without an automatic redirect. The initial eight articles/guides are added once by migration. Content export/import transfers article text as drafts; uploaded image files are included in a full SQLite backup, not the JSON content export. Upload URLs are unlisted public assets, so do not upload private patient information.

## Storage, security and backup

- Node stores articles, uploaded image data and analytics in `data/vedacare.sqlite`, using SQLite WAL mode. This file is not committed. Content is shared by browsers connected to the same server.
- Admin passwords use PBKDF2-SHA256 with 600,000 iterations and random salts. Session tokens are random, hashed in the database, expire after eight hours, and use HttpOnly / SameSite cookies. HTTPS adds the Secure flag.
- Every admin API operation checks authentication. Mutations require a matching Origin; article changes use JSON and image uploads use validated binary image data. Login attempts are limited per connection IP; a reverse proxy should also enforce its own rate limits.
- Input sizes, slugs, reference URLs, and cover URLs are validated. SQL uses bound parameters. Revisions prevent silent concurrent overwrites.
- **Export all content** downloads articles and drafts, without account credentials. `npm.cmd run backup` makes a consistent full SQLite snapshot in `backups/`. Backups include account data; store them privately. To restore, stop the app and restore the snapshot into a fresh database path, then set `DATABASE_PATH` to that path.
- There is no email delivery or password-reset email. Use the server's `admin` command to reset an account.

## Hosting

The previous `.github/workflows/pages.yml` uploaded a static demo. GitHub Pages cannot run this database/API backend. The workflow now checks the new application rather than deploying the old demo.

**Free Render + Turso:** `render.yaml` configures a free Node web service. Articles, admin accounts, uploaded images and readership counts live in Turso's remote database and survive Render restarts. Create a free Turso database and a database auth token, then supply its `turso://` URL as `TURSO_DATABASE_URL` and the token as `TURSO_AUTH_TOKEN` in Render. Never commit the token. The server uses Turso's current serverless client; an older `libsql://` scheme is converted to `turso://` for the same host.

1. Review and commit the application files, then push your chosen branch to GitHub. Do not commit `.env`, `data/`, backups or credentials.
2. In Render, create a Blueprint from the repository using `render.yaml`. Enter the Turso URL and token when prompted. A free service may sleep after 15 minutes without visits and can take about a minute to wake up.
3. Use Node 24, `HOST=0.0.0.0`, and health path `/api/health`. Render supplies `PORT` and `RENDER_EXTERNAL_URL`; for a custom domain, set `PUBLIC_URL` to its exact HTTPS origin.
4. Free Render services have no interactive Shell. On your own computer, set the Turso URL and token temporarily in PowerShell, then run `npm.cmd run admin` to create the owner's and brother's accounts in the remote database. Enter passwords privately in that interactive terminal. Clear the environment variables afterward.
5. Visit the HTTPS site and `/login`; upload and publish a real article, then check search. Set up regular full database backups. Keep one service instance for this SQLite database.

Local database changes are not pushed through GitHub. Turso starts with the seed library; use content export/import for additional local content. Uploaded media needs a separate transfer or re-upload, since JSON export contains URLs only. Keep private backups. Turso's current free tier has usage and storage limits; check its pricing page before a large image library.

References: https://render.com/docs/free and https://turso.tech/pricing

**Other Node hosting:** run `node server/local.mjs` on a Node 24 host with a persistent disk, configure `HOST=0.0.0.0`, `PORT`, `DATABASE_PATH`, and `PUBLIC_URL=https://your-domain`. Put it behind HTTPS. Run the admin command against the same database. Keep one Node instance per SQLite file. Never use an ephemeral filesystem for production content.

**Sites hosting:** `npm.cmd run build` produces `dist/server/index.js`, a self-contained Cloudflare Worker with frontend assets. `.openai/hosting.json` declares the `DB` D1 binding. `drizzle/0000_editorial.sql` creates the schema; the Sites packaging workflow includes migrations. Set the runtime `ADMIN_EMAILS` to the exact comma-separated email addresses allowed to edit. Sites authentication supplies identity; signing in alone does not grant editing permission. The Worker does not accept the Node password login and defaults to denying all editing if the allowlist is unset. Local Node ignores platform identity headers.

Local SQLite and hosted D1 are separate databases. Use content export/import to transfer articles as drafts. Publishing a build does not transfer your local database. Keep the existing site's access policy unless intentionally changing its audience.

## Project layout

- `public/`: active frontend, styles, assets, downloadable starter drafts.
- `server/api.mjs`: shared API, validation, authorisation and publishing.
- `server/auth.mjs`: password/session and Sites authentication.
- `server/local.mjs`: Node HTTP server.
- `server/database.mjs`: SQLite adapter and local migration runner.
- `drizzle/`: append-only database migrations.
- `scripts/`: account management, backup and Worker build.
- `tests/`: real database/API tests.

`VedaCare.html`, `dist/index.html`, `dist/app.js`, `dist/data.js`, `serve.py` and `build_offline.py` are retained legacy demo files. They do **not** run the new backend. Use `npm.cmd start`, not `python serve.py`, and do not deploy the old static `dist` folder to Pages.

## Verification

```powershell
npm.cmd test
npm.cmd run build
```

Tests exercise authentication, draft privacy, publication/unpublication, URL collisions, search and pagination, validation, cross-origin rejection, concurrent edit protection, logout, rate limiting, content import shapes and persistent database reopening. This project uses Node's built-in SQLite API: https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html
