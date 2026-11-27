# AGENTS.md

## Project

Smart Campus room availability checker. One page, one fictional room, fictional bookers, fixed current time.
It only checks availability. It does not create or save bookings.

## Structure

- src/lib/contract.ts - P12 shared contract: validateRequest (validation), calculateAvailability (availability), checkRequest (both); pure functions
- src/lib/contract.test.ts - Vitest tests T1-T8 of the shared contract
- src/lib/availability.ts - older P10/P11 rules (checkAvailability), kept with its tests, not used by the page
- src/lib/format.ts - time formatting helpers
- src/data.ts - fictional rooms and bookings (fixtures)
- src/types.ts - Room, Booking, AvailabilityResult
- src/App.tsx - the page (UI)
- src/components/Timeline.tsx - timeline view (UI)
- src/lib/availability.test.ts - Vitest tests (add them if missing)

## Constraints

Preserve the P12 shared contract AC1–AC6 (start date-time + duration):

- AC1: start time must be in the future
- AC2: duration must be a whole number > 0 and at most 120 minutes
- AC3: overlapping bookings are unavailable; touching endpoints are allowed
- AC4: a blocked room is unavailable
- AC5: clear Available / Unavailable decision, booking data is never changed
- AC6: invalid input gets an understandable message (check at 375 px and 1280 px widths)

Output: { available, reasonCode, message }. Sample bookings are on 2030-06-03.

No backend, login, database or booking creation unless the owner explicitly requests it. No secrets in source or client code, and no committed .env files. No external deployments or publishing. No new runtime dependencies (Vitest as a dev dependency for tests is OK).

## Engineering rules

Prefer pure functions and minimal changes. Use at most 2 patterns, only if justified.
Do not mutate booking fixtures. Keep the current UI and texts.

## Commands

- npm run lint - ESLint
- npm test (vitest run) - tests
- npm run typecheck - TypeScript check
- npm run build - production build

## Verification

Before proposing acceptance, run npm test, npm run typecheck and npm run build, and report the results.
Run existing tests and add focused regression tests.
Report changed files, rationale and test evidence.
