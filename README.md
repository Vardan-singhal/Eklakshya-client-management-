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

Production: `npm run build`, then `npm start`. Building does not require MongoDB credentials; database operations require a working URI. Managed hosting may require updating its environment settings and redeploying. Future `NEXT_PUBLIC_*` settings require a rebuild; never expose credentials through that prefix or through Next.js client configuration.

The database stores users, hashed passwords, hashed session tokens, per-user records and settings. Indexes enforce unique emails and record IDs and expire sessions. Expiry is also checked during every authentication lookup. Deleting an account deletes its sessions, records and settings together. Workspace import retains the existing JSON backup format. Export a backup from the old application before switching databases, then import it into your newly created MongoDB account; SQL users and sessions are not copied automatically.

The complete supplied logo is served from `public/full-logo.webp` and used across login, loading, navigation, browser icons and printed documents. Keep its full proportions when replacing the file.

## Verification

Run `npm run typecheck`, `npm run lint`, and `npm run build`. After building, run `npm run test:integration` for API tests against an isolated temporary MongoDB replica set. Tests download a MongoDB executable on first run and require network access then. They never use your configured database.

MongoDB transaction reference: https://www.mongodb.com/docs/drivers/node/current/crud/transactions/
