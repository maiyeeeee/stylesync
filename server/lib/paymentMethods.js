const fixed = ["Cash","GCash","Maya","Bank Transfer"]
function methodLabel(id, custom) {
    if (Number.isInteger(id) && id >= 1 && id <= 3) return fixed[id]
    const label = String(custom || "").trim().replace(/\s+/g," ")
    if (id !== 4 || !/^[\p{L}\p{N}][\p{L}\p{N} .&()_-]{0,39}$/u.test(label) ||
        [...fixed,"Not recorded","Other","Others"].some(x=>x.toLowerCase()===label.toLowerCase())) return null
    return label
}
async function validPOS(pool, payment) {
    if (fixed.includes(payment)) return true
    if (!payment || methodLabel(4,payment) !== payment) return false
    const [rows] = await pool.query("SELECT method_label FROM booking_payment_settings WHERE id=4 AND enabled=1")
    return rows[0]?.method_label === payment
}
module.exports = {methodLabel, validPOS}
