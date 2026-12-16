// Pure list helpers shared by the admin screens; no API or database changes.
export function paginate(items, requestedPage = 1, pageSize = 10) {
    const size = [10, 25, 50].includes(pageSize) ? pageSize : 10
    const total = items.length
    const pageCount = Math.max(1, Math.ceil(total / size))
    const page = Math.min(pageCount, Math.max(1, Math.trunc(Number(requestedPage) || 1)))
    const offset = (page - 1) * size
    return { items: items.slice(offset, offset + size), total, page, pageCount, pageSize: size, first: total ? offset + 1 : 0, last: Math.min(offset + size, total) }
}

export function manilaDateKey(value = new Date()) {
    if (typeof value === "string") {
        // SQL DATE / timezone-less DATETIME already represents the salon's calendar date.
        const local = /^(\d{4}-\d{2}-\d{2})(?:$|[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$)/.exec(value.trim())
        if (local) return local[1]
    }
    if (!value) return ""
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ""
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date)
    const get = type => parts.find(part => part.type === type)?.value
    return `${get("year")}-${get("month")}-${get("day")}`
}
export function manilaWeekday(now = new Date()) {
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", weekday: "short" }).format(now)
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday)
}
export function matchesDateScope(value, scope, today = manilaDateKey()) {
    if (scope === "All") return true
    if (!value) return false
    const date = manilaDateKey(value)
    if (!date) return false
    if (scope === "Today") return date === today
    if (scope === "Upcoming") return date > today
    if (scope === "Past") return date < today
    return true
}
export function needsPaymentReview(row) {
    return row.payment_status === "Awaiting Verification" ||
        (row.payment_status === "Verified" && ["Pending", "Pending Validation"].includes(row.appointment_status))
}
export function bookingLabel(bookingNumber, appointmentId) {
    const number = Number(bookingNumber)
    if (Number.isSafeInteger(number) && number > 0) return `#${String(number).padStart(3, "0")}`
    return appointmentId != null && String(appointmentId).trim() !== ""
        ? `Appointment ID: ${appointmentId}` : "Booking number unavailable"
}
