# Simulated AI review of PR #3 (read-only)

**This is a simulated AI review.** It was written by the AI assistant (Grok Bot) that also helped write the change, so it is not independent. It is a COMMENT only. It is not an approval and does not replace the human review by @Fankemp.

Reviewed: PR #3, branch `fix/duration-feedback` (diff against `main` at `7b24bae`). Mode: read-only (no code changed while reviewing).
Status words: **confirmed** = checked in the code or by a test run; **unverified** = could be true, not proven; **unsupported** = checked and found false.

## Security

| # | Finding | Evidence | Severity | Status |
|---|---|---|---|---|
| S1 | The typed number is put into the message. This could allow HTML injection. | `contract.ts:46-47` builds the text; `d` is a number that passed `Number.isInteger` (`contract.ts:100`). React prints `result.message` as text (`App.tsx:216`). | Info | **Unsupported** (no injection path: only a number is inserted, and React escapes it) |
| S2 | A huge value shows in exponent form: "You entered 1e+21 minutes". Not dangerous, but looks odd. | Probe run (`test_evidence/probe.txt`): `1e21 -> "...You entered 1e+21 minutes..."` | Low | **Confirmed** (cosmetic) |
| S3 | New secrets or dependencies were added. | `git diff 7b24bae --stat` shows only `contract.ts`, `contract.test.ts` and `docs/p13/`. `package.json` and lock file are untouched. | Info | **Unsupported** |
| S4 | The entered value is sent to the "Explain availability" mock service and could leak. | `App.tsx:85` sends only `EXPLAIN_CODE[result.reasonCode]`, not `result.message` or the duration text. | Info | **Unsupported** |

## Performance

| # | Finding | Evidence | Severity | Status |
|---|---|---|---|---|
| P1 | The new message is built on every keystroke and could slow the page. | `checkRequest` runs inside `useMemo` (`App.tsx:61-64`). Probe: 1,000,000 calls took 1,211 ms on the too-long path and 1,105 ms on the valid path (about 1.2 microseconds per call). | Info | **Unsupported** (no measurable cost) |
| P2 | The change adds work before the booking loop. | The too-long check returns early at `contract.ts:103-108`, before `calculateAvailability`. No new loop. | Info | **Confirmed** (no regression; still O(1) before the bookings check) |
| P3 | The timeline still draws a slot for 121 minutes ("14:00-16:01") while the result says Unavailable. | Screenshot `after_121.png`; `App.tsx:174` and the timeline use the typed duration. Same on `main` (`before_121.png`). | Low | **Confirmed**, but old behavior and out of scope for this PR |

## Tests

| # | Finding | Evidence | Severity | Status |
|---|---|---|---|---|
| T1 | The new tests would catch a wrong message. | Run against the old `contract.ts`: 3 tests fail (T5, "121 minutes", "150 minutes"). See `test_evidence/new_tests_on_old_code.txt`. | Info | **Confirmed** |
| T2 | Boundaries 0, 120 and 121 are covered. | `contract.test.ts:131` (0), `:138` (120), `:144` (121), `:151` (150). | Info | **Confirmed** |
| T3 | The old test T5 compared the message with the same constant, so a wrong text would pass. | Baseline `contract.test.ts:45` used `MESSAGES.DURATION_TOO_LONG`. Now fixed: T5 uses the full text. | Low | **Confirmed** (fixed in this PR) |
| T4 | There is no test that the page shows the new text. | No `jsdom` or testing-library in `package.json`; only unit tests. The screenshot is the manual proof. | Medium | **Confirmed** (gap, not fixed) |
| T5 | The old `checkAvailability` still has the text "Bookings cannot exceed 120 minutes." and `explain.ts:64` depends on it. | `availability.ts:42`, `explain.ts:64`. `App.tsx` does not import `availability.ts`, so users never see it. | Low | **Confirmed** (inconsistent, not reachable from the app) |
| T6 | A value like 120.5 gets the "whole number" message instead of the "too long" message. | Probe: `120.5 -> INVALID_DURATION`. | Low | **Confirmed**, accepted: the input is invalid for a different reason |
| T7 | Booking data could be changed by the new code. | `calculateAvailability` is not changed; test "boundary checks leave the bookings unchanged" (`contract.test.ts:162`) and T8 pass. | Info | **Unsupported** |

## Summary
No blocking problem was found. Open points for the humans: S2 (exponent form), T4 (no UI test) and T5 (old text in unused code). I did not fix them, to keep the PR small. Nothing here was accepted without a check, and the human reviewer decides about the merge.
