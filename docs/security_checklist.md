# Security checklist (Lecture #12)

Only my own apps were checked by hand. No third-party service (bolt.host, appsmith.com) was scanned.

| Check | Code-based (React + Vite, Bolt) | Low-code (Appsmith Cloud) |
|-------|----------------------------------|---------------------------|
| Input validation | `validateRequest`: strict `YYYY-MM-DDTHH:mm`, real date, whole minutes 1-120. Unit tests for empty, text, 1.5, negative, bad dates | JS Object `validate`: same rules. The Number input min/max did not work, so all checks are in JS |
| Output / XSS | React renders text only. No `innerHTML`, `dangerouslySetInnerHTML`, `eval` (grep) | Text widget shows plain text. Script-like input gave INVALID_START, no alert |
| Injection | No backend, no database, no network calls | No datasource, no queries (export: 0 datasources) |
| Permissions / public sharing | Live demo is a public static site with fictional data. Bolt project editing: owner only | App is public (anyone with the link can view). Editing: owner only. App-level access roles need the Business plan |
| Secrets | None in source; no `.env`; `.env` is in `.gitignore` | None in the JS Object or the export (grep: no keys, tokens, emails) |
| Connector access | None | No datasources. Sign-in with GitHub (OAuth). Git connect offered but not connected |
| Dependencies (SCA) | `npm audit --omit=dev`: 0. Dev tools: 24 (2 low, 7 moderate, 13 high, 2 critical), e.g. vitest/tinypool, vite, rollup. Build machine only. Not fixed yet (vitest needs a major update) | Platform updates are done by Appsmith, not me. No custom JS libraries. I cannot audit the platform |
| Runtime check (DAST style, manual) | Local preview, 1280 px and 375 px: T1-T8, empty / text / script-like inputs; no alerts, no page errors | Deployed app: T1-T8 and script-like input; no alert |
| AI agents | AI agents built and tested both apps with my accounts. AGENTS.md limits Bolt (no backend, no secrets). Hidden agent instructions on the Bolt page were ignored | Same browser AI agent; I checked its results with screenshots |
