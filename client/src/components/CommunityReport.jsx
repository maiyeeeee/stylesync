import { useEffect, useState } from "react"
import { API_URL, apiFetch } from "../lib/sessionApi"
import CommunityBreakdown from "./CommunityBreakdown"

// Independent read-only query so a missing field or a rollout mismatch does
// not break the original financial/operational report or printing.
export default function CommunityReport({ period, selectedValue, refreshKey }) {
    const [result, setResult] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [retry, setRetry] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setError("")
        const params = new URLSearchParams({ period, [{ daily: "date", weekly: "week", monthly: "month" }[period]]: selectedValue })
        async function load() {
            try {
                const response = await apiFetch(`${API_URL}/reports/customer-demographics?${params}`, { signal: controller.signal })
                const data = await response.json()
                if (!response.ok || !Array.isArray(data?.community)) throw new Error("Unable to load the community breakdown.")
                if (!controller.signal.aborted) setResult(data)
            } catch {
                if (!controller.signal.aborted) setError("Unable to load the community breakdown. Check that the backend update has deployed.")
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        }
        load()
        return () => controller.abort()
    }, [period, selectedValue, refreshKey, retry])
    return <section className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 className="text-lg font-bold text-purple-950">LGBTQIA+ identification — booking records{!loading && !error && result?.periodLabel ? ` · ${result.periodLabel}` : ""}</h2>
                <p className="mt-1 text-xs text-gray-600">Scheduled appointment dates, all statuses (including unpaid holds and expired reservations). Counts bookings, not unique people, using the latest customer profile matched by contact number. Unmatched records are not recorded.</p>
            </div>
            {error && <button type="button" onClick={() => setRetry(value => value + 1)} className="rounded-lg border border-purple-200 px-3 py-2 text-xs font-semibold text-purple-800">Retry</button>}
        </div>
        <div className="mt-4"><CommunityBreakdown rows={result?.community || []} loading={loading} error={error} unit="Booking records" resetKey={`${period}:${selectedValue}`}/></div>
    </section>
}
