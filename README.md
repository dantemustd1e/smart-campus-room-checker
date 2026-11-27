# Smart Campus Room Checker - code-based vs low-code (Practice #12)

Student: Mussin Aliaskar (24B031890), Software Engineering, Friday 14:00-17:00.

One fictional room (Lecture Hall A) with two fixed bookings. A student picks a future start time and a duration.
The app says Available or Unavailable and shows the reason. Bookings are never changed.
The same feature is built in two ways and tested with the same 8 tests.

## Links

- Code-based live demo: https://smart-campus-room-av-cud7.bolt.host (Bolt Version 13)
- Bolt project: https://bolt.new/~/sb1-bb6xx7dw (shared: https://bolt.new/p/71869187)
- Low-code app (Appsmith): https://app.appsmith.com/app/smart-campus-room-checker/page1-6b098b03c8d6e4ab35d2c136

## Folders

- `code-based/` - React + TypeScript + Vite app (exported from Bolt). Rules are in `src/lib/contract.ts`, tests in `src/lib/*.test.ts`.
- `low-code/appsmith/smart-campus-room-checker.json` - Appsmith app export.
- `low-code/appsmith/appsmith_jsobject.js` - the JS Object with the rules (same code as in the export).
- `docs/` - shared contract, test results, security checklist, comparison matrix.

## Run the code-based app

Needs Node.js 18 or newer.

```
cd code-based
npm install
npm test        # 83 tests
npm run dev     # opens a local dev server
```

Other checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## Import the Appsmith app

1. Sign in to Appsmith (cloud or self-hosted).
2. In a workspace, choose Create new -> Import -> "Import from file".
3. Select `low-code/appsmith/smart-campus-room-checker.json`.
4. Open the app and press Deploy.

The bookings are a fixed list inside the JS Object (simulated data, no database).

## AI use

AI tools helped with this work. Bolt.new (Free plan, model not shown) holds the code-based project.
An AI assistant wrote the code change and tests, built the Appsmith app in the browser, ran the tests and helped with the documents.
I checked the results with test runs and screenshots. The time numbers are AI-assisted, so they are not a fair human measure.
Budibase was tried first, but its cloud has no free plan any more, so Appsmith was used.

All data is fictional. There are no secrets in this repository.
