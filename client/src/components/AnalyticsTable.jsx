import { Children, cloneElement, isValidElement } from "react"
import { Pagination, disclosureClass, usePagination } from "./AdminListControls"
import "./AnalyticsTable.css"

// Presentation only: keep the existing native table and its exact cells. Only
// the displayed page is sliced; charts, KPIs, export and print are independent.
export function CollapsibleTable({ children, label = "View data table", resetKey = "", initiallyOpen = false }) {
    const table = Children.only(children)
    const sections = Children.toArray(table.props.children)
    const body = sections.find(section => isValidElement(section) && section.type === "tbody")
    const elements = Children.toArray(body?.props.children).filter(child => isValidElement(child))
    const placeholder = elements.length === 1 && Children.toArray(elements[0]?.props?.children).some(cell => cell?.props?.colSpan > 1)
    const paging = usePagination(placeholder ? [] : elements, resetKey)
    const pagedTable = cloneElement(table, {
        className: `${table.props.className || ""} analytics-data-table`,
        "aria-label": label,
        children: sections.map(section => section === body ? cloneElement(section, {}, placeholder ? elements : paging.items) : section)
    })
    return (
        <details className="analytics-table-disclosure mt-3 min-w-0 rounded-xl border border-purple-100 bg-white" open={initiallyOpen || undefined}>
            <summary className={`${disclosureClass} px-3 py-3`}>{label} <span className="ml-1 text-xs font-normal text-gray-500">({paging.total} rows)</span></summary>
            <div className="overflow-x-auto">{pagedTable}</div>
            {paging.total > 10 && <Pagination paging={paging} label="rows" />}
        </details>
    )
}

export function AnalyticsTable({ rows, columns, rowKey, label, resetKey = "", emptyText = "No records available." }) {
    return <CollapsibleTable label={label} resetKey={resetKey}>
        <table className="w-full text-left text-sm">
            <thead className="bg-purple-50 text-purple-950"><tr>{columns.map(column => <th key={column.label} scope="col" className={`px-3 py-2 ${column.numeric ? "text-right" : ""}`}>{column.label}</th>)}</tr></thead>
            <tbody>
                {rows.length ? rows.map((row, index) => <tr key={rowKey ? rowKey(row, index) : index} className="border-t border-gray-100">
                    {columns.map(column => <td key={column.label} className={`px-3 py-2 ${column.numeric ? "text-right tabular-nums" : ""}`}>{column.render ? column.render(row) : row[column.key]}</td>)}
                </tr>) : <tr><td colSpan={columns.length} className="p-4 text-center text-gray-500">{emptyText}</td></tr>}
            </tbody>
        </table>
    </CollapsibleTable>
}
