# Walkthrough — JM DRUMS CHALLENGE

## Security Summary

### Hardening & Architectural Controls Verified
1. **Authentication & Session Integrity (`server.ts`, `server/securityHelpers.ts`, `netlify/functions/api.ts`)**:
   - Administrative endpoints (`/api/admin/stats`, `/api/admin/data`, `/api/admin/catalog-sync`, `/api/admin/rankings/:id`, `/api/admin/rankings/reset`) require a Bearer token signed with HMAC-SHA256 (`SESSION_SECRET`) and verified with constant-time comparison (`crypto.timingSafeEqual`).
   - Initial admin onboarding supports `ADMIN_PASSCODE` from environment variables or a one-time first-run claim stored as salted `scrypt` hashes (`hashPassword` / `verifyPassword`). No default password is hardcoded anywhere in client or server code.
   - Admin tokens in `src/components/AdminView.tsx` are held strictly in React component state (never persisted to `localStorage` or `sessionStorage`).
   - Sliding-window rate limiting (`checkRateLimit`) protects `/api/admin/login`, `/api/admin/claim`, `/api/stats/visit`, and `/api/rankings`.

2. **Anti-Score-Manipulation Validation (`server/securityHelpers.ts`)**:
   - `validateRankingSubmission` validates player nicknames, game modes (`Desafio Rítmico`, `Campeonato`, `Adivinhe a Bateria`, `Quiz do Baterista`), accuracy (`0..100`), star ratings (`1..5`), and combos.
   - Scores submitted for `Desafio Rítmico` or `Campeonato` with `totalNotes` are bounded mathematically against `totalNotes * 100 * 4 * difficultyBonus + 500`, and `maxCombo` cannot exceed `totalNotes + 2`. Quiz and image-guessing modes enforce a strict `25.000`-point ceiling.

3. **SSRF & XSS Prevention (`server/securityHelpers.ts`, `src/utils/securityAndStorage.ts`)**:
   - Server-side catalog feed sync (`POST /api/admin/catalog-sync`) validates URLs with `assertSafePublicHttpsUrl`: requires `https:`, rejects embedded credentials, rejects `localhost`/`.local`/`.internal` and private/loopback/link-local IPv4 & IPv6 CIDRs both pre-resolution and post-DNS resolution (`dns.lookup`), disables redirects (`redirect: 'error'`), and imposes an 8-second timeout.
   - Catalog items, user inputs, image URLs, and product links are sanitized (`sanitizeText`, `sanitizePublicMediaUrl`, `sanitizeImageOrLinkUrl`), stripping HTML angle brackets and blocking non-HTTP(S) schemes such as `javascript:` or unsafe `data:` payloads.

4. **Dependency & Netlify Compatibility Audit**:
   - Dependency audit (`bun audit`) checked 261 packages with 0 known vulnerabilities.
   - `netlify.toml` routes `/api/*` to `/.netlify/functions/api/:splat` before the SPA fallback, allowing the full-stack API surface to run on Netlify Functions alongside static hosting in `dist/`.

## PoC Verification

- **Score & Combo Spoofing Prevention**: Verified against live Express (`http://localhost:3000/api/rankings`) and the Netlify Functions handler (`netlify/functions/api.ts`) that forged payloads (`score: 199999` for `totalNotes: 20`, `maxCombo: 500` for `totalNotes: 30`, and `score: 99000` for `Quiz do Baterista`) are rejected with HTTP `400`.
- **Unauthenticated Admin Access Blocking**: Verified that unauthenticated `PUT /api/admin/data` and `POST /api/admin/catalog-sync` return HTTP `401`.
- **SSRF Filter Verification**: Verified that `http://`, `https://localhost`, `https://127.0.0.1`, `https://169.254.169.254`, `https://10.0.0.1`, and `https://[::1]` are all blocked before outbound requests occur.
- **Sanitization Verification**: Verified that HTML tag brackets (`<script>`) and `javascript:` image URLs in synced catalog payloads are stripped/neutralized and missing prices are never fabricated.
