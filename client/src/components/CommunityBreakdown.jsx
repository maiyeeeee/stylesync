import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AnalyticsTable } from "./AnalyticsTable"
import { communityBreakdown } from "../lib/communityAnalytics.mjs"

const number = value => Number(value || 0).toLocaleString("en-PH")

export default function CommunityBreakdown({ rows, loading, error, countKey = "total", unit = "Profile records", resetKey = "" }) {
    if (loading) return <p role="status" className="rounded-xl bg-purple-50 p-4 text-sm text-purple-800">Loading community summary…</p>
    if (error) return <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{error} Other analytics remain available.</p>
    const data = communityBreakdown(rows, countKey)
    const total = data.reduce((sum, row) => sum + row.total, 0)
    return <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">{data.map(group => <div key={group.name} className="rounded-xl border border-purple-100 p-3">
            <p className="text-xs text-gray-600">{group.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums" style={{ color: group.color }}>{number(group.total)}</p>
        </div>)}</div>
        {total > 0 ? <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#eee8f3" strokeDasharray="3 3" horizontal={false}/>
                <XAxis type="number" allowDecimals={false}/>
                <YAxis type="category" dataKey="name" width={116} tick={{ fontSize: 11 }}/>
                <Tooltip formatter={value => [number(value), unit]}/>
                <Bar dataKey="total" name={unit} maxBarSize={24} radius={[0, 6, 6, 0]}>{data.map(group => <Cell key={group.name} fill={group.color}/>)}</Bar>
            </BarChart></ResponsiveContainer>
        </div> : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">No {unit.toLowerCase()} in this scope.</p>}
        <AnalyticsTable rows={data} label="Community breakdown — exact figures" resetKey={resetKey} rowKey={row => row.name}
            columns={[{ label: "Self-reported response", key: "label" }, { label: unit, numeric: true, render: row => number(row.total) },
                { label: "Share of records", numeric: true, render: row => total ? `${(row.total / total * 100).toFixed(1)}%` : "—" }]}/>
        <p className="text-xs text-gray-500">Optional recorded responses only. Gender and LGBTQIA+ identification are separate attributes; no identity is inferred from gender, service or appearance.</p>
    </div>
}
