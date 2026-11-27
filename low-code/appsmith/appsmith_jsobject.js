export default {
	// Fixed fictional data (same as contract.md). Not a database: the app only reads this list.
	ROOM: "Lecture Hall A",
	MAX_DURATION: 120,
	bookings: [
		{ room: "Lecture Hall A", start: "2030-06-03T09:00", end: "2030-06-03T10:30", booked_by: "Dr. Tanaka" },
		{ room: "Lecture Hall A", start: "2030-06-03T12:00", end: "2030-06-03T13:00", booked_by: "Prof. Lin" }
	],
	MESSAGES: {
		AVAILABLE: "Room is available for the selected interval.",
		OVERLAP: "Overlaps an existing booking.",
		ROOM_BLOCKED: "This room is blocked for maintenance.",
		INVALID_START: "Please enter a valid start date and time.",
		START_IN_PAST: "Start time must be in the future.",
		INVALID_DURATION: "Duration must be a whole number of minutes greater than 0.",
		DURATION_TOO_LONG: "Duration cannot be more than 120 minutes."
	},

	pad (n) {
		return (n < 10 ? "0" : "") + n;
	},

	// Date -> "YYYY-MM-DDTHH:mm" in the browser's local time.
	toLocal (d) {
		return d.getFullYear() + "-" + this.pad(d.getMonth() + 1) + "-" + this.pad(d.getDate()) +
			"T" + this.pad(d.getHours()) + ":" + this.pad(d.getMinutes());
	},

	// "YYYY-MM-DDTHH:mm" -> whole minutes. NaN if the text or the date is not valid.
	toMinutes (value) {
		const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value === undefined || value === null ? "" : value).trim());
		if (!m) return NaN;
		const y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
		const t = Date.UTC(y, mo - 1, d, h, mi);
		const b = new Date(t);
		if (b.getUTCFullYear() !== y || b.getUTCMonth() !== mo - 1 || b.getUTCDate() !== d ||
			b.getUTCHours() !== h || b.getUTCMinutes() !== mi) return NaN;
		return t / 60000;
	},

	fail (code) {
		return { available: false, reasonCode: code, message: this.MESSAGES[code] };
	},

	// Layer 1: validation (AC1, AC2, AC6). Does not look at bookings.
	validate (req, now) {
		const start = this.toMinutes(req.start);
		const nowMin = this.toMinutes(now);
		if (isNaN(start) || isNaN(nowMin)) return { ok: false, result: this.fail("INVALID_START") };
		if (start <= nowMin) return { ok: false, result: this.fail("START_IN_PAST") };
		const raw = req.durationMinutes;
		const d = (raw === null || raw === undefined || String(raw).trim() === "") ? NaN : Number(raw);
		if (!Number.isInteger(d) || d <= 0) return { ok: false, result: this.fail("INVALID_DURATION") };
		if (d > this.MAX_DURATION) return { ok: false, result: this.fail("DURATION_TOO_LONG") };
		return { ok: true, startMin: start, endMin: start + d };
	},

	// Layer 2: availability (AC3, AC4, AC5). Read only: bookings are never changed.
	// Touching ends do not overlap (new start = booking end is OK).
	calculate (startMin, endMin, blocked, bookings) {
		if (blocked) return this.fail("ROOM_BLOCKED");
		for (const b of bookings) {
			const bs = this.toMinutes(b.start);
			const be = this.toMinutes(b.end);
			if (startMin < be && bs < endMin) {
				return {
					available: false,
					reasonCode: "OVERLAP",
					message: "Overlaps an existing booking (" + b.start.slice(11) + "–" + b.end.slice(11) + ", " + b.booked_by + ")."
				};
			}
		}
		return { available: true, reasonCode: "AVAILABLE", message: this.MESSAGES.AVAILABLE };
	},

	// Validation first, then availability.
	check (req, now, bookings) {
		const v = this.validate(req, now);
		if (!v.ok) return v.result;
		return this.calculate(v.startMin, v.endMin, req.blocked === true, bookings);
	},

	// Button "Check" -> onClick: {{Checker.onCheck()}}
	async onCheck () {
		const req = {
			start: StartInput.text,
			durationMinutes: DurationInput.text,
			blocked: BlockedSwitch.isSwitchedOn
		};
		const result = this.check(req, this.toLocal(new Date()), this.bookings);
		await storeValue("result", result, false);
		return result;
	}
}
