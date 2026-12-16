// This is a separate, optional self-reported attribute, not a gender category.
export const communityGroups = [
    { name: "Yes", label: "Identifies as LGBTQIA+", color: "#8438cb" },
    { name: "No", label: "Does not identify", color: "#0891b2" },
    { name: "Prefer not to say", label: "Prefer not to say", color: "#64748b" },
    { name: "Not recorded", label: "Not recorded / Skip", color: "#d97706" },
]
export function normalizeCommunity(value) {
    const key = String(value ?? "").trim().toLowerCase()
    return communityGroups.find(group => group.name.toLowerCase() === key)?.name || "Not recorded"
}
export function communityBreakdown(rows, countKey = "total") {
    const result = communityGroups.map(group => ({ ...group, total: 0 }))
    for (const row of rows) {
        const group = result.find(item => item.name === normalizeCommunity(row.community))
        const count = Number(row[countKey])
        if (Number.isFinite(count) && count >= 0) group.total += count
    }
    return result
}
