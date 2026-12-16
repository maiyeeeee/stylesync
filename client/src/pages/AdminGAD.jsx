import { AnalyticsTable } from "../components/AnalyticsTable"
import CommunityBreakdown from "../components/CommunityBreakdown"
import { Pagination, listControl, usePagination } from "../components/AdminListControls"
import { useEffect, useMemo, useState } from "react"
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
} from "recharts"

import { API_URL, apiFetch } from "../lib/sessionApi"

const GROUPS = [
    {
        name: "Female",
        color: "#db2777",
        badge: "bg-pink-100 text-pink-800",
    },
    {
        name: "Male",
        color: "#7c3aed",
        badge: "bg-purple-100 text-purple-800",
    },
    {
        name: "Prefer not to say",
        color: "#64748b",
        badge: "bg-gray-100 text-gray-700",
    },
    {
        name: "Not recorded",
        color: "#d97706",
        badge: "bg-amber-100 text-amber-800",
    },
    { name: "Non-binary", color: "#0891b2", badge: "bg-cyan-100 text-cyan-800" },
    { name: "Self-described", color: "#0f766e", badge: "bg-teal-100 text-teal-800" },
    { name: "Other recorded value", color: "#6366f1", badge: "bg-indigo-100 text-indigo-800" },
]

const number = (value) => Number(value || 0).toLocaleString("en-PH")

function normalizeGender(value) {
    const normalized = String(value || "")
        .trim()
        .toLowerCase()

    if (!normalized || normalized === "not recorded") {
        return "Not recorded"
    }

    if (normalized === "female") return "Female"
    if (normalized === "male") return "Male"
    if (["non-binary", "nonbinary"].includes(normalized)) return "Non-binary"
    if (normalized === "self-described") return "Self-described"

    if (normalized === "prefer not to say") {
        return "Prefer not to say"
    }

    return "Other recorded value"
}

function Panel({ title, subtitle, children }) {
    return (
        <section className="min-w-0 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm md:p-6">
            <h3 className="text-lg font-bold text-purple-950">{title}</h3>

            {subtitle && <p className="mt-1 text-sm leading-relaxed text-gray-500">{subtitle}</p>}

            <div className="mt-5">{children}</div>
        </section>
    )
}

function Empty({ children }) {
    return <p className="rounded-xl bg-gray-50 p-5 text-sm text-gray-500">{children}</p>
}

function GenderBadge({ gender }) {
    const group = GROUPS.find((item) => item.name === gender)

    return (
        <span
            className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                group?.badge || "bg-gray-100 text-gray-700"
            }`}
        >
            {gender}
        </span>
    )
}

function BookingTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null

    const entries = payload.filter((item) => Number(item.value) > 0)

    return (
        <div className="max-w-xs rounded-xl border border-purple-100 bg-white p-4 shadow-lg">
            <p className="mb-2 font-semibold text-purple-950">{label}</p>

            {entries.map((item) => (
                <p key={item.dataKey} className="text-sm text-gray-600">
                    {item.name}: {number(item.value)}
                </p>
            ))}
        </div>
    )
}

async function getData(path, signal) {
    const response = await apiFetch(`${API_URL}/gad/${path}`, { signal })

    const data = await response.json()

    if (!response.ok || !Array.isArray(data)) {
        throw new Error(data?.error || "Unexpected GAD response. Please try again.")
    }

    return data
}

function AdminGAD() {
    const [preferences, setPreferences] = useState([])
    const [summary, setSummary] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [refresh, setRefresh] = useState(0)
    const [updatedAt, setUpdatedAt] = useState(null)

    const [search, setSearch] = useState("")
    const [genderFilter, setGenderFilter] = useState("All")
    const [tab, setTab] = useState("overview")
    const [community, setCommunity] = useState([])
    const [communityLoading, setCommunityLoading] = useState(true)
    const [communityError, setCommunityError] = useState("")

    useEffect(() => {
        const controller = new AbortController()

        setLoading(true)
        setError("")

        async function load() {
            try {
                const [bookingData, customerData] = await Promise.all([
                    getData("customer-preferences", controller.signal),
                    getData("gender-summary", controller.signal),
                ])

                if (controller.signal.aborted) return

                setPreferences(
                    bookingData.map((item) => ({
                        gender: normalizeGender(item.gender),
                        customer_type: item.customer_type || "Not recorded",
                        service: item.service || "Unspecified Service",
                        total_bookings: Number(item.total_bookings) || 0,
                    })),
                )

                setSummary(customerData)
                setUpdatedAt(new Date())
            } catch (requestError) {
                if (!controller.signal.aborted) {
                    setError(requestError.message || "Unable to load GAD analytics.")
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            }
        }

        load()

        return () => controller.abort()
    }, [refresh])

    // This endpoint is already implemented on the backend. A failure here
    // must not prevent the existing gender and service analytics from loading.
    useEffect(() => {
        const controller = new AbortController()
        setCommunityLoading(true)
        setCommunityError("")
        getData("lgbtqia-summary", controller.signal)
            .then(rows => { if (!controller.signal.aborted) setCommunity(rows) })
            .catch(() => { if (!controller.signal.aborted) setCommunityError("Unable to load LGBTQIA+ summary. Check the database field or refresh analytics.") })
            .finally(() => { if (!controller.signal.aborted) setCommunityLoading(false) })
        return () => controller.abort()
    }, [refresh])

    const totals = useMemo(() => {
        const result = new Map(GROUPS.map((item) => [item.name, 0]))

        summary.forEach((item) => {
            const gender = normalizeGender(item.gender)

            result.set(gender, result.get(gender) + (Number(item.total) || 0))
        })

        return result
    }, [summary])

    const customerTotal = [...totals.values()].reduce((sum, count) => sum + count, 0)
const genderChartData = GROUPS
    .map((group) => ({
        name: group.name,
        value: totals.get(group.name) || 0,
        color: group.color,
    }))
    .filter((item) => item.value > 0)

    const services = useMemo(() => {
        const grouped = new Map()

        preferences.forEach((item) => {
            if (!grouped.has(item.service)) {
                const row = {
                    service: item.service,
                    total: 0,
                }

                GROUPS.forEach((group, index) => {
                    row[`group${index}`] = 0
                })

                grouped.set(item.service, row)
            }

            const row = grouped.get(item.service)
            const index = GROUPS.findIndex((group) => group.name === item.gender)

            row[`group${index}`] += item.total_bookings
            row.total += item.total_bookings
        })

        return [...grouped.values()].sort(
            (a, b) => b.total - a.total || a.service.localeCompare(b.service),
        )
    }, [preferences])

    const bookingTotal = services.reduce((sum, item) => sum + item.total, 0)
    const customerTypeBreakdown = useMemo(() => {
    const grouped = new Map()

    preferences.forEach((item) => {
        const type = String(item.customer_type || "Not recorded").trim() || "Not recorded"
        const current = grouped.get(type) || 0

        grouped.set(type, current + item.total_bookings)
    })

    return [...grouped.entries()]
        .map(([type, bookings]) => ({
            type,
            bookings,
        }))
        .sort((a, b) => b.bookings - a.bookings || a.type.localeCompare(b.type))
}, [preferences])

    const leadingServices = services.length
        ? services.filter((item) => item.total === services[0].total)
        : []

    const missingBookings = preferences
        .filter((item) => item.gender === "Not recorded")
        .reduce((sum, item) => sum + item.total_bookings, 0)

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase()

        return preferences.filter((item) => {
            const matchesGender = genderFilter === "All" || item.gender === genderFilter

            const matchesSearch = [item.service, item.customer_type, item.gender].some((value) =>
                value.toLowerCase().includes(query),
            )

            return matchesGender && matchesSearch
        })
    }, [preferences, search, genderFilter])

    const paging = usePagination(filtered, JSON.stringify([search, genderFilter, refresh]))

    const chartServices = services.slice(0, 8)

    const displayedGroups = GROUPS.filter(
        (group) =>
            totals.get(group.name) > 0 || preferences.some((item) => item.gender === group.name),
    )

    if (loading) {
        return (
            <div
                role="status"
                className="rounded-2xl border border-purple-100 bg-white p-8 text-purple-700"
            >
                Loading customer analytics…
            </div>
        )
    }

    if (error) {
        return (
            <div role="alert" className="rounded-2xl bg-red-50 p-6 text-red-800">
                <p>{error}</p>

                <button
                    type="button"
                    onClick={() => setRefresh((value) => value + 1)}
                    className="mt-4 rounded-xl bg-red-700 px-4 py-2 font-semibold text-white"
                >
                    Retry
                </button>
            </div>
        )
    }

    return (
        <div className="min-w-0 space-y-4">
            <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-purple-950">Gender &amp; Development</h2>
                    <p className="mt-1 text-sm text-gray-600">Recorded customer profiles and service bookings for inclusive salon planning.</p>
                    <p className="mt-1 text-xs text-gray-500">All-time records · All appointment statuses{updatedAt && ` · Refreshed ${updatedAt.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })} Philippine time`}</p>
                </div>
                <button type="button" onClick={() => setRefresh(value => value + 1)} className="rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-50">Refresh analytics</button>
            </header>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[
                    ["Customer profiles", number(customerTotal), "Profile records, not unique people"],
                    ["Recorded bookings", number(bookingTotal), "All dates and appointment statuses"],
                    ["Services booked", number(services.length), "Distinct recorded service labels"],
                    ["Gender not recorded", number(totals.get("Not recorded")), "Profiles with no recorded gender"],
                ].map(([title, value, note]) => <article key={title} className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
                    <p className="text-sm text-gray-600">{title}</p><p className="mt-2 text-2xl font-bold text-purple-900">{value}</p><p className="mt-1 text-xs text-gray-500">{note}</p>
                </article>)}
            </div>
            <nav aria-label="GAD sections" className="grid grid-cols-1 gap-1 rounded-xl border border-purple-100 bg-white p-1 sm:grid-cols-3">
                {[["overview", "Overview"], ["community", "LGBTQIA+ identification"], ["preferences", "Service preferences"]].map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${tab === value ? "bg-purple-700 text-white" : "text-purple-900 hover:bg-purple-50"}`}>{label}</button>)}
            </nav>
            {tab === "overview" && <div className="grid items-start gap-4 xl:grid-cols-2">
                <Panel title="Customer profile distribution" subtitle="Recorded genders of customer profile records.">
                    {customerTotal ? <div className="relative mx-auto h-52 w-full max-w-[320px]">
                        <ResponsiveContainer width="100%" height="100%"><PieChart>
                            <Pie data={genderChartData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={87} paddingAngle={2} stroke="#fff">
                                {genderChartData.map(entry => <Cell key={entry.name} fill={entry.color}/>)}
                            </Pie>
                            <Tooltip formatter={(value, name) => [`${number(value)} profiles`, name]}/>
                        </PieChart></ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-bold text-purple-950">{number(customerTotal)}</span><span className="text-xs text-gray-500">Profile records</span></div>
                    </div> : <Empty>No customer profiles available.</Empty>}
                    <div className="flex flex-wrap gap-2">{GROUPS.map(group => <span key={group.name} className="inline-flex items-center gap-1.5 text-xs text-gray-700"><span className="h-2.5 w-2.5 rounded-full" style={{ background: group.color }}/>{group.name}</span>)}</div>
                    <AnalyticsTable rows={GROUPS.map(group => ({ ...group, count: totals.get(group.name) || 0 }))} rowKey={row => row.name} label="Gender distribution — exact figures" columns={[
                        { label: "Gender", key: "name" }, { label: "Profiles", numeric: true, render: row => number(row.count) },
                        { label: "Share", numeric: true, render: row => customerTotal ? `${(row.count / customerTotal * 100).toFixed(1)}%` : "—" },
                    ]}/>
                </Panel>
                <Panel title="Bookings by customer type" subtitle="All recorded bookings, not unique customers.">
                    {customerTypeBreakdown.length ? <div className="relative mx-auto h-52 w-full max-w-[320px]">
                        <ResponsiveContainer width="100%" height="100%"><PieChart>
                            <Pie data={customerTypeBreakdown} dataKey="bookings" nameKey="type" innerRadius={55} outerRadius={87} paddingAngle={2} stroke="#fff">
                                {customerTypeBreakdown.map((entry, i) => <Cell key={entry.type} fill={["#7c3aed","#db2777","#0891b2","#64748b","#d97706"][i % 5]}/>)}
                            </Pie>
                            <Tooltip formatter={(value,name) => [`${number(value)} bookings`,name]}/>
                        </PieChart></ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-bold text-purple-950">{number(bookingTotal)}</span><span className="text-xs text-gray-500">Total bookings</span></div>
                    </div> : <Empty>No customer-type booking data available.</Empty>}
                    <div className="flex flex-wrap gap-2">{customerTypeBreakdown.map((row,i) => <span key={row.type} className="inline-flex items-center gap-1.5 text-xs text-gray-700"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ["#7c3aed","#db2777","#0891b2","#64748b","#d97706"][i % 5] }}/>{row.type}</span>)}</div>
                    <AnalyticsTable rows={customerTypeBreakdown} rowKey={row => row.type} label="Customer type — exact figures"
                        columns={[{ label: "Customer type", key: "type" }, { label: "Bookings", numeric: true, render: row => number(row.bookings) }, { label: "Share", numeric: true, render: row => bookingTotal ? `${(row.bookings / bookingTotal * 100).toFixed(1)}%` : "—" }]}/>
                </Panel>
            </div>}
            {tab === "community" && <Panel title="LGBTQIA+ community identification" subtitle="All-time customer profile records, not unique individuals. Optional self-reported responses.">
                <CommunityBreakdown rows={community} loading={communityLoading} error={communityError} resetKey={String(refresh)}/>
            </Panel>}
            {tab === "preferences" && <>
                <Panel title="Bookings by service and recorded gender" subtitle="Top 8 services in the chart. The exact-figures table lists all recorded services.">
                    {chartServices.length ? <>
                        <div className="overflow-x-auto"><div className="min-w-[420px]" style={{ height: Math.max(220, chartServices.length * 37) }}>
                            <ResponsiveContainer width="100%" height="100%"><BarChart layout="vertical" data={chartServices} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ede9f2"/>
                                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }}/>
                                <YAxis type="category" dataKey="service" width={136} tick={{ fontSize: 11 }} tickFormatter={value => value.length > 22 ? `${value.slice(0,21)}…` : value}/>
                                <Tooltip content={<BookingTooltip/>}/>
                                {GROUPS.map((group, index) => <Bar key={group.name} dataKey={`group${index}`} name={group.name} stackId="bookings" fill={group.color} maxBarSize={24}/>)}
                            </BarChart></ResponsiveContainer>
                        </div></div>
                        <div className="flex flex-wrap gap-3">{displayedGroups.map(group => <span key={group.name} className="inline-flex items-center gap-1.5 text-xs text-gray-700"><span className="h-2.5 w-2.5 rounded-full" style={{ background: group.color }}/>{group.name}</span>)}</div>
                    </> : <Empty>No booking data available.</Empty>}
                    <AnalyticsTable rows={services} rowKey={row => row.service} label="Bookings by service and gender — exact figures" columns={[
                        { label: "Service", key: "service" }, ...GROUPS.map((group,index) => ({ label: group.name, numeric: true, render: row => number(row[`group${index}`]) })),
                        { label: "Total", numeric: true, render: row => number(row.total) },
                    ]}/>
                </Panel>
                <Panel title="Booking breakdown" subtitle="Search and gender filter affect this detailed table only. Charts and summary cards remain all-time.">
                    <div className="mb-3 grid gap-2 sm:grid-cols-[2fr_1fr]">
                        <input type="search" aria-label="Search booking groups" value={search} onChange={e => setSearch(e.target.value)} className={listControl} placeholder="Search service, customer type, or gender…"/>
                        <select aria-label="Filter recorded gender" value={genderFilter} onChange={e => setGenderFilter(e.target.value)} className={listControl}>
                            <option value="All">All genders</option>{GROUPS.map(group => <option key={group.name}>{group.name}</option>)}
                        </select>
                    </div>
                    <div className="overflow-x-auto"><table className="analytics-data-table w-full min-w-[560px] text-left text-sm">
                        <thead className="bg-purple-50 text-purple-950"><tr>{["Service","Recorded gender","Customer type","Bookings"].map(label => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
                        <tbody>{paging.items.length ? paging.items.map(item => <tr key={JSON.stringify([item.service,item.gender,item.customer_type])} className="border-b border-gray-100">
                            <td className="px-3 py-2 font-medium">{item.service}</td><td className="px-3 py-2"><GenderBadge gender={item.gender}/></td><td className="px-3 py-2 text-gray-600">{item.customer_type}</td><td className="px-3 py-2 font-semibold tabular-nums">{number(item.total_bookings)}</td>
                        </tr>) : <tr><td colSpan={4} className="p-5 text-center text-gray-500">No matching records.</td></tr>}</tbody>
                    </table></div>
                    <Pagination paging={paging} label="booking groups"/>
                </Panel>
                <Panel title="Recorded observations">
                    <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-xl bg-purple-50 p-4"><p className="text-xs text-purple-700">Leading service count</p>
                            {leadingServices.length ? <><p className="mt-1 font-bold text-purple-950">{leadingServices.map(item => item.service).join(", ")}</p><p className="mt-1 text-sm text-gray-600">{number(leadingServices[0].total)} recorded booking(s){leadingServices.length > 1 ? " each" : ""}. Describes activity, not every customer's preference.</p></> : <p className="mt-1 text-sm text-gray-600">No bookings available for comparison.</p>}
                        </div>
                        <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Data completeness</p><p className="mt-1 font-bold">{number(missingBookings)} booking(s) without recorded gender</p><p className="mt-1 text-sm text-gray-600">Includes unmatched profiles and blank values. “Prefer not to say” is a separate recorded choice.</p></div>
                    </div>
                </Panel>
            </>}
            <p className="text-xs leading-relaxed text-gray-500">Bookings use the latest customer profile matched by contact number. Shared numbers can associate bookings with the same profile. Customer totals may include duplicate records. These aggregates do not establish individual preferences or measure fairness of access.</p>
        </div>
    )
}

export default AdminGAD
