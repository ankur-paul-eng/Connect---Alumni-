...
.........................................................................................................................................................................................# Add Alumni
Needs Node.js 20+ and MongoDB (local or Atlas).

    npm install
    cp .env.example .env    # set MONGODB_URI and SESSION_SECRET
    npm run seed            # demo data, development only
    npm start               # http://localhost:3000

Demo logins (password `Password123`): rafi@example.com (student), nusrat@example.com (alumni).

Structure: `config/`, `models/`, `middleware/`, `routes/`, `socket/`, `utils/`, `public/`.

## API (all under /api; writes need the X-CSRF-Token header)
- auth: GET csrf, POST register, login, logout, PUT password
- profiles: GET/PUT me, POST me/photo, GET users/:id, directory, stats
- social: GET connections, POST/PATCH/DELETE connections/:id, GET blocks, POST/DELETE blocks/:id, GET messages/recent, messages/:id

## Manual test checklist
Register twice with one email (409); wrong password (401); edit profile; search and batch filter; send a duplicate request (409); accept and reject; chat between two browsers; block and confirm chat stops; check a phone-width screen.

## Before production
Set NODE_ENV=production behind HTTPS, replace the Tailwind CDN with a built CSS file, and do not run the seed.

## Limits
Pages are hash-routed views in one HTML file. Map markers exist only for cities and countries listed in `coords` (public/app.js); others appear in the lists. Chat shows the latest 100 messages. No online status or automated tests.
