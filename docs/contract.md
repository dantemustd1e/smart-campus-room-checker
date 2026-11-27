# Practice 12 - Shared contract (code-based and low-code)

Same contract for both apps. Fixed before implementation. Fictional data only.

## User story

As a student, I want to pick a future start time and a duration for Lecture Hall A,
so that I can see right away if the room is Available or Unavailable and why,
without changing any existing booking.

## Acceptance criteria

| ID  | Rule |
|-----|------|
| AC1 | Start time must be in the future (start > now). Start equal to now is rejected. |
| AC2 | Duration must be a whole number of minutes, greater than 0 and at most 120. |
| AC3 | If the interval overlaps an existing booking, the room is Unavailable. Touching ends do not overlap (new start = booking end is OK). |
| AC4 | If the room is blocked, the room is Unavailable. |
| AC5 | The app shows a clear decision (Available / Unavailable) and never changes the existing bookings. |
| AC6 | Invalid input (empty, malformed, wrong number) gets an understandable message. |

Overlap rule: `newStart < bookingEnd AND bookingStart < newEnd`, where `newEnd = newStart + duration`.

Check order (first match wins): INVALID_START -> START_IN_PAST -> INVALID_DURATION -> DURATION_TOO_LONG -> ROOM_BLOCKED -> OVERLAP -> AVAILABLE.

## Inputs

| Name | Type | Example |
|------|------|---------|
| start | local date-time, `YYYY-MM-DDTHH:mm`, no time zone | `2030-06-03T14:00` |
| durationMinutes | number (whole minutes) | `60` |
| blocked | boolean (room status) | `false` |
| bookings | fixed fictional list (read only) | see below |
| now | current local time (real clock in the apps; fixed `2026-11-27T18:00` in automated tests) | |

## Outputs

| Name | Type | Values |
|------|------|--------|
| available | boolean | `true` / `false` |
| reasonCode | string | see table |
| message | visible text | see table |

| reasonCode | available | message |
|------------|-----------|---------|
| AVAILABLE | true | Room is available for the selected interval. |
| OVERLAP | false | Overlaps an existing booking (09:00–10:30, Dr. Tanaka). (times and name of the booking) |
| ROOM_BLOCKED | false | This room is blocked for maintenance. |
| INVALID_START | false | Please enter a valid start date and time. |
| START_IN_PAST | false | Start time must be in the future. |
| INVALID_DURATION | false | Duration must be a whole number of minutes greater than 0. |
| DURATION_TOO_LONG | false | Duration cannot be more than 120 minutes. |

## Fixed fictional room and bookings

- Room: **Lecture Hall A** (R001, North Wing, capacity 120). Taken from the existing P10/P11 sample data.
- Blocked flag: `false` by default. The user can switch it on (used in T3).
- Reference date: **2030-06-03** (Monday). Far in the future, so "future" stays stable for years.
  The P11 bookings had only clock times; for P12 they are placed on this date. Times are unchanged.

| # | start | end | booked_by |
|---|-------|-----|-----------|
| 1 | 2030-06-03T09:00 | 2030-06-03T10:30 | Dr. Tanaka |
| 2 | 2030-06-03T12:00 | 2030-06-03T13:00 | Prof. Lin |

The low-code app has the same two bookings in its JS Object (Budibase was planned first, see README).

## Test inputs (prepared before implementation)

| Test | start | duration | blocked | Expected available | Expected reasonCode | Note |
|------|-------|----------|---------|--------------------|---------------------|------|
| T1 | 2030-06-03T14:00 | 60 | false | true | AVAILABLE | free interval 14:00–15:00 |
| T2 | 2030-06-03T09:30 | 60 | false | false | OVERLAP | 09:30–10:30 overlaps 09:00–10:30 |
| T3 | 2030-06-03T14:00 | 60 | true | false | ROOM_BLOCKED | same slot as T1, room blocked |
| T4 | 2030-06-03T14:00 | 0 | false | false | INVALID_DURATION | validation error |
| T5 | 2030-06-03T14:00 | 121 | false | false | DURATION_TOO_LONG | validation error |
| T6 | 2025-01-15T10:00 | 60 | false | false | START_IN_PAST | past date, validation error |
| T7 | 2030-06-03T10:30 | 90 | false | true | AVAILABLE | 10:30–12:00 starts exactly at the end of booking 1 and ends exactly at the start of booking 2 |
| T8 | run T1–T7, then look at the bookings | – | – | – | – | still exactly the 2 bookings above, unchanged |

## Out of scope

No login, no real personal data, no payment, no booking creation, no production database.
The P11 "Explain availability" feature is optional and not part of this contract.
