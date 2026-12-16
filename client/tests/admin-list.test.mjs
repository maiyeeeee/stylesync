import test from "node:test"
import assert from "node:assert/strict"
import { paginate, manilaDateKey, manilaWeekday, matchesDateScope, needsPaymentReview, bookingLabel } from "../src/lib/adminList.mjs"

const data = Array.from({ length: 37 }, (_, i) => i + 1)

test("default page is 10 records", () => {
    const page = paginate(data)
    assert.deepEqual(page.items, data.slice(0, 10))
    assert.deepEqual([page.page, page.pageCount, page.first, page.last, page.total], [1, 4, 1, 10, 37])
})
test("last page has remaining items, no duplicates", () => {
    assert.deepEqual(paginate(data, 4).items, [31, 32, 33, 34, 35, 36, 37])
})
test("clamps after filters or deletion reduce results", () => {
    const page = paginate(data.slice(0, 12), 4)
    assert.equal(page.page, 2)
    assert.deepEqual(page.items, [11, 12])
})
test("empty lists show zero records", () => {
    const page = paginate([], 7, 25)
    assert.deepEqual([page.total, page.first, page.last, page.page, page.pageCount], [0, 0, 0, 1, 1])
})
test("page size supports 25 and 50 without changing original data", () => {
    assert.deepEqual(paginate(data, 2, 25).items, data.slice(25))
    assert.equal(paginate(data, 1, 50).items.length, 37)
    assert.equal(data.length, 37)
})
test("timezone-aware dates roll over to the correct Philippine date", () => {
    assert.equal(manilaDateKey("2026-12-15T17:30:00Z"), "2026-12-16")
    assert.equal(manilaWeekday(new Date("2026-12-15T17:30:00Z")), 3)
})
test("SQL dates and local date-times are preserved", () => {
    assert.equal(manilaDateKey("2026-12-16"), "2026-12-16")
    assert.equal(manilaDateKey("2026-12-16 23:59:59"), "2026-12-16")
    assert.equal(manilaDateKey("2026-12-16T23:59:59"), "2026-12-16")
    assert.equal(manilaDateKey(""), "")
})
test("appointment date filters separate today, upcoming and past", () => {
    const today = "2026-12-16"
    assert.equal(matchesDateScope("2026-12-16", "Today", today), true)
    assert.equal(matchesDateScope("2026-12-16", "Upcoming", today), false)
    assert.equal(matchesDateScope("2026-12-17", "Upcoming", today), true)
    assert.equal(matchesDateScope("2026-12-15", "Past", today), true)
    assert.equal(matchesDateScope(null, "Today", today), false)
    assert.equal(matchesDateScope(null, "All", today), true)
})
test("needs-review matches the original payment queue predicate", () => {
    assert.equal(needsPaymentReview({ payment_status: "Awaiting Verification" }), true)
    for (const status of ["Pending", "Pending Validation"]) {
        assert.equal(needsPaymentReview({ payment_status: "Verified", appointment_status: status }), true)
    }
    assert.equal(needsPaymentReview({ payment_status: "Verified", appointment_status: "Approved" }), false)
    assert.equal(needsPaymentReview({ payment_status: "Rejected", appointment_status: "Pending" }), false)
})
test("booking labels don't invent booking numbers", () => {
    assert.equal(bookingLabel(12, 999), "#012")
    assert.equal(bookingLabel(undefined, 999), "Appointment ID: 999")
    assert.equal(bookingLabel(0, null), "Booking number unavailable")
})
