import { useRef, useState } from "react"
import { useConfirm } from "./ConfirmModal"
import { API_URL, apiFetch } from "../lib/sessionApi"

const primary = "rounded-xl bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-800 disabled:opacity-40"
const secondary = "rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-50 disabled:opacity-40"
const field = "w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-200"

export default function CategoryManager({ kind, categories, busy, loading, setBusy, onRefresh, onClose }) {
    const isService = kind === "service"
    const endpoint = isService ? "/services/categories" : "/inventory/categories"
    const label = isService ? "Service" : "Inventory"
    const items = isService ? "services" : "products"
    const count = category => Number(isService ? category.service_count : category.product_count) || 0
    const confirmAction = useConfirm()
    const lock = useRef(false)
    const [editing, setEditing] = useState(null)
    const [name, setName] = useState("")
    const [deleting, setDeleting] = useState(null)
    const [replacement, setReplacement] = useState("")
    const [error, setError] = useState("")
    const [message, setMessage] = useState("")
    const reset = () => {
        setEditing(null)
        setDeleting(null)
        setName("")
        setReplacement("")
        setError("")
    }

    async function mutate(path, method, body, success) {
        if (lock.current || busy || loading) return
        lock.current = true
        setBusy(true)
        setError("")
        setMessage("")
        try {
            await apiFetch(`${API_URL}${path}`, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            })
            reset()
            await onRefresh()
            setMessage(success)
        } catch (err) {
            setError(err.message || "Unable to manage categories.")
        } finally {
            lock.current = false
            setBusy(false)
        }
    }

    async function save(event) {
        event.preventDefault()
        const value = name.trim().replace(/\s+/gu, " ")
        if (!value) return setError("Enter a category name.")
        await mutate(editing ? `${endpoint}/${editing.category_id}` : endpoint,
            editing ? "PUT" : "POST", { name: value },
            editing ? "Category renamed. Linked records have been updated." : "Category added successfully.")
    }

    async function remove(event) {
        event.preventDefault()
        if (!deleting || busy || loading || lock.current) return
        const selected = categories.find(c => String(c.category_id) === replacement)
        if (count(deleting) && !selected) return setError(`Choose a replacement category for the linked ${items}.`)
        const detail = selected
            ? `Move all linked ${items} to "${selected.name}" and delete "${deleting.name}"? No ${items} will be deleted.`
            : `Delete the empty category "${deleting.name}"?`
        if (!(await confirmAction(detail, "delete"))) return
        await mutate(`${endpoint}/${deleting.category_id}`, "DELETE",
            { replacement_id: selected ? Number(selected.category_id) : null },
            "Category deleted successfully. No linked records were deleted.")
    }

    return (
        <section className="scroll-mt-6 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm sm:p-6">
            <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-purple-950">Manage {label} Categories</h2>
                    <p className="mt-1 text-sm text-gray-500">Create, rename, or delete categories. Linked {items} are never deleted by this screen.</p>
                </div>
                <button type="button" className={secondary} disabled={busy} onClick={onClose}>Close</button>
            </header>

            {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {message && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}

            <form onSubmit={save} className="mb-5 rounded-xl bg-purple-50 p-4">
                <h3 className="mb-3 font-semibold text-purple-950">{editing ? "Edit category" : "Add new category"}</h3>
                <fieldset disabled={busy || loading} className="flex flex-wrap items-end gap-3">
                    <label className="min-w-0 flex-1 basis-48">
                        <span className="mb-2 block text-sm font-medium">Category name</span>
                        <input type="text" className={field} maxLength={100} required value={name}
                            placeholder={isService ? "e.g. Hair Treatments" : "e.g. Hair Products"}
                            onChange={event => { setName(event.target.value); setError(""); setMessage("") }} />
                    </label>
                    <button type="submit" className={primary}>{editing ? "Save changes" : "+ Add category"}</button>
                    {editing && <button type="button" className={secondary} onClick={reset}>Cancel edit</button>}
                </fieldset>
                <p className="mt-2 text-xs text-purple-800">Duplicate names and common spelling variations are not allowed.</p>
            </form>

            {deleting && (
                <form onSubmit={remove} className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4">
                    <h3 className="font-semibold text-red-900">Delete {deleting.name}?</h3>
                    {count(deleting) > 0 ? (
                        <>
                            <p className="my-2 text-sm text-red-900">{count(deleting)} linked {items}. Choose where to move them before deleting this category.</p>
                            <label className="block text-sm font-medium">
                                Replacement category
                                <select className={`${field} mt-1`} required value={replacement} disabled={busy || loading}
                                    onChange={event => setReplacement(event.target.value)}>
                                    <option value="">Select another category</option>
                                    {categories.filter(c => String(c.category_id) !== String(deleting.category_id)).map(c =>
                                        <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                                </select>
                            </label>
                            {categories.length < 2 && <p className="mt-2 text-sm text-red-900">Create another category first, then return here.</p>}
                        </>
                    ) : <p className="my-2 text-sm text-red-900">This category has no linked {items}.</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <button type="submit" disabled={busy || loading || (count(deleting) > 0 && !replacement)}
                            className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                            {count(deleting) > 0 ? "Move & delete" : "Delete category"}
                        </button>
                        <button type="button" disabled={busy} onClick={reset} className={secondary}>Cancel</button>
                    </div>
                </form>
            )}

            <div className="overflow-x-auto">
                <table className="w-full min-w-[360px] text-left text-sm">
                    <thead className="bg-purple-50 text-purple-950">
                        <tr><th className="p-3">Category name</th><th className="p-3">{isService ? "Services" : "Products"}</th><th className="p-3">Actions</th></tr>
                    </thead>
                    <tbody>
                        {categories.map(c => (
                            <tr className="border-b" key={c.category_id}>
                                <td className="p-3 font-semibold">{c.name}</td>
                                <td className="p-3">{count(c)}</td>
                                <td className="p-3">
                                    <div className="flex flex-wrap gap-2">
                                        <button type="button" disabled={busy || loading}
                                            onClick={() => { reset(); setEditing(c); setName(c.name); setMessage("") }}
                                            className="rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700 disabled:opacity-40">Edit</button>
                                        <button type="button" disabled={busy || loading}
                                            onClick={() => { reset(); setDeleting(c); setMessage("") }}
                                            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-40">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {!categories.length && <p className="p-4 text-center text-sm text-gray-500">{loading ? "Loading categories…" : "No categories yet. Add one above."}</p>}
            </div>
        </section>
    )
}
