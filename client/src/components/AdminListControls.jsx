import { useEffect, useRef, useState } from "react"
import { paginate } from "../lib/adminList.mjs"
import "./AdminListControls.css"

export const listControl = "w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
export const compactAction = "rounded-lg border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-40"
export const disclosureClass = "cursor-pointer rounded-lg text-sm font-medium text-purple-800 focus-visible:outline-2 focus-visible:outline-purple-500"

export function usePagination(items, filterKey) {
    const [state, setState] = useState({ filterKey, page: 1, pageSize: 10 })
    const current = paginate(items, state.filterKey === filterKey ? state.page : 1, state.pageSize)
    useEffect(() => {
        if (state.filterKey !== filterKey || state.page !== current.page) {
            setState(previous => ({ ...previous, filterKey, page: current.page }))
        }
    }, [filterKey, state.filterKey, state.page, current.page])
    return {
        ...current,
        setPage: page => setState(previous => ({ ...previous, filterKey, page })),
        setPageSize: pageSize => setState({ filterKey, page: 1, pageSize }),
    }
}

export function Pagination({ paging, label = "records" }) {
    return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-100 px-4 py-3 text-sm text-gray-600" aria-label={`${label} pagination`}>
        <span aria-live="polite">Showing <strong className="text-gray-900">{paging.first}–{paging.last}</strong> of {paging.total} {label}</span>
        <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs">Per page
                <select className="rounded-lg border border-gray-200 bg-white p-2 text-sm" value={paging.pageSize} onChange={e => paging.setPageSize(Number(e.target.value))}>
                    {[10, 25, 50].map(size => <option key={size}>{size}</option>)}
                </select>
            </label>
            <button type="button" className={compactAction} onClick={() => paging.setPage(paging.page - 1)} disabled={paging.page <= 1}>Previous</button>
            <span className="whitespace-nowrap text-xs">Page {paging.page} of {paging.pageCount}</span>
            <button type="button" className={compactAction} onClick={() => paging.setPage(paging.page + 1)} disabled={paging.page >= paging.pageCount}>Next</button>
        </div>
    </div>
}

export function DateScope({ value, onChange, className = listControl }) {
    return <select aria-label="Filter appointment date" className={className} value={value} onChange={e => onChange(e.target.value)}>
        <option value="All">All dates</option>
        <option value="Today">Today</option>
        <option value="Upcoming">Upcoming (after today)</option>
        <option value="Past">Past dates</option>
    </select>
}

export function StatusBadge({ value }) {
    const tone = ["Approved", "Verified", "Completed", "Available", "Active"].includes(value) ? "bg-emerald-100 text-emerald-800"
        : ["Rejected", "Declined", "Cancelled"].includes(value) ? "bg-red-100 text-red-800"
        : ["Pending", "Pending Validation", "Awaiting Verification"].includes(value) ? "bg-amber-100 text-amber-900"
        : value === "In Progress" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-700"
    return <span className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-xs font-semibold leading-tight ${tone}`}>{value || "Not specified"}</span>
}

// In-flow disclosure: no clipped dropdown inside horizontally scrolling tables.
export function RowActions({ actions, label = "Actions" }) {
    const ref = useRef(null)
    if (!actions.length) return <span className="text-xs text-gray-500">—</span>
    return <details ref={ref} className="min-w-[106px]" onKeyDown={e => {
        if (e.key === "Escape" && ref.current?.open) {
            ref.current.open = false
            ref.current.querySelector("summary")?.focus()
        }
    }}>
        <summary className={`${compactAction} cursor-pointer whitespace-nowrap`}>{label}</summary>
        <div className="mt-1 grid gap-1 rounded-lg border border-purple-100 bg-white p-1">
            {actions.map(action => <button key={action.label} type="button" disabled={action.disabled} className={`rounded-md px-2 py-2 text-left text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${action.danger ? "text-red-700 hover:bg-red-50" : "text-purple-800 hover:bg-purple-50"}`} onClick={() => {
                if (ref.current) {
                    ref.current.open = false
                    ref.current.querySelector("summary")?.focus()
                }
                action.onClick()
            }}>{action.label}</button>)}
        </div>
    </details>
}
