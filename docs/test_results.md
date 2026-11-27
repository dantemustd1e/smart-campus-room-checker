# Test results - both tracks (T1-T8)

Date: 27 November 2026. Same inputs for both apps (see `contract.md`).
Code-based: Bolt preview of Version 13 (the published version). Low-code: the deployed Appsmith app.
In Bolt, T4, T6 and T7 were set with a small script, because the date field garbled typed input.

| Test | Input | Expected | Code-based (Bolt) | Low-code (Appsmith) |
|------|-------|----------|-------------------|---------------------|
| T1 | 2030-06-03 14:00, 60 min | Available (AVAILABLE) | Available - Pass | AVAILABLE - Pass |
| T2 | 2030-06-03 09:30, 60 min | Unavailable (OVERLAP) | Unavailable, overlaps 09:00-10:30 Dr. Tanaka - Pass | OVERLAP - Pass |
| T3 | 2030-06-03 14:00, 60 min, blocked | Unavailable (ROOM_BLOCKED) | Unavailable, room blocked - Pass | ROOM_BLOCKED - Pass |
| T4 | 2030-06-03 14:00, 0 min | Validation error (INVALID_DURATION) | Duration message - Pass | INVALID_DURATION - Pass |
| T5 | 2030-06-03 14:00, 121 min | Validation error (DURATION_TOO_LONG) | "cannot be more than 120" - Pass | DURATION_TOO_LONG - Pass |
| T6 | 2025-01-15 10:00, 60 min | Validation error (START_IN_PAST) | "must be in the future" - Pass | START_IN_PAST - Pass |
| T7 | 2030-06-03 10:30, 90 min | Available (adjacent) | Available - Pass | AVAILABLE - Pass |
| T8 | look at bookings after T1-T7 | 2 bookings, unchanged | 2 bookings unchanged - Pass | 2 rows unchanged - Pass |
| **Total** | | | **8/8** | **8/8** |

Automated tests (code-based only): `npm test` 83/83 passed in Bolt (66 before the change).
`src/lib/contract.test.ts` has T1-T8 as unit tests with a fixed clock (`2026-11-27T18:00`).
Appsmith has no test runner on the free plan. Its JS Object logic was also checked in a Node simulation (22/22), but that is not the app itself.

Extra input check (both): script-like text `<img src=x onerror=alert(1)>` was rejected with a validation message and no alert appeared
(code-based: in the duration field, local preview; low-code: in the start field, deployed app -> INVALID_START).
