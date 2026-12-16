import { DateScope, Pagination, RowActions, StatusBadge, listControl, usePagination } from "../components/AdminListControls"
import { bookingLabel, manilaDateKey, matchesDateScope } from "../lib/adminList.mjs"
import { useConfirm } from "../components/ConfirmModal"
import { useCallback, useEffect, useRef, useState } from "react"

import { API_URL, apiFetch } from "../lib/sessionApi"

function StaffPicker({ id, close, save, busy }) {
    const ref = useRef(null)
    const [slot, setSlot] = useState(null)
    const [error, setError] = useState("")
    const [selected, select] = useState("")
    const [revision, refresh] = useState(0)
    useEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
    }, [])
    useEffect(() => {
        let live = true
        select("")
        setSlot(null)
        setError("")
        apiFetch(`${API_URL}/appointments/${id}/staff-options`, {cache:"no-store"})
            .then(async response => {
                const data = await response.json()
                if (!response.ok) throw new Error(data.error || "Check availability again.")
                if (live) setSlot(data)
            }).catch(e => { if (live) setError(e.message) })
        return () => { live = false }
    }, [id,revision])
    return <dialog ref={ref} aria-label="Change staff" onCancel={e => {e.preventDefault(); if (!busy) close()}}
        className="m-auto w-full max-w-md rounded-2xl bg-white p-5 shadow-xl backdrop:bg-black/40">
        <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-purple-950">Change staff · #{id}</h2>
            <button disabled={busy} className="text-sm text-purple-700" onClick={() => refresh(x => x+1)}>Refresh</button>
        </div>
        {error && <p role="alert" className="my-3 text-red-700">{error}</p>}
        {!slot && !error && <p role="status">Checking schedules…</p>}
        {slot && <>
            <p className="my-3 text-sm">{slot.appointmentDate} · {slot.startTime} – {slot.endTime}</p>
            <div className="max-h-[48vh] space-y-2 overflow-y-auto">
                {slot.team.map(m => {
                    const current = slot.current === m.staff_id
                    const free = m.status === "Available"
                    return <label key={m.staff_id} className="flex items-center gap-2 rounded-xl border border-gray-200 p-3 text-sm">
                        <input type="radio" name="replacement" disabled={busy || current || !free}
                            checked={selected === m.staff_id} onChange={() => select(m.staff_id)}/>
                        <span className="flex-1">{m.name}{current && <small className="block">Currently assigned</small>}</span>
                        <span className={free ? "text-green-700" : m.status === "Occupied" ? "text-amber-800" : "text-gray-600"}>
                            {current && free ? "Assigned" : m.status}
                        </span>
                    </label>
                })}
            </div>
            {!slot.team.some(m => m.status === "Available" && m.staff_id !== slot.current) &&
                <p className="mt-3 text-sm">No other qualified staff available for the full service.</p>}
        </>}
        <div className="mt-5 flex justify-end gap-3">
            <button disabled={busy} onClick={close}>Cancel</button>
            <button className="rounded-xl bg-purple-700 px-4 py-2 text-white disabled:opacity-40"
                disabled={!selected || busy} onClick={async () => {
                    if (await save(selected,slot)) close()
                    else { select(""); setError("Change not confirmed. Refresh the appointment and check the assigned staff.") }
                }}>Confirm change</button>
        </div>
    </dialog>
}

const controlClass =
    "rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-100"

const actionClass =
    "rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40"

function getAppointmentId(appointment) {
    return appointment.id ?? appointment.appointment_id
}

function formatBookingNumber(appointment) {
    return bookingLabel(appointment?.booking_number, appointment ? getAppointmentId(appointment) : undefined)
}

function formatDate(value) {
    if (!value) return "N/A"

    const text = String(value)

    // Preserve a date-only value without shifting it across time zones.
    const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
        ? new Date(`${text}T00:00:00+08:00`)
        : new Date(text)

    if (Number.isNaN(date.getTime())) return "N/A"

    return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
    })
}

function todayInManila() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date())
}

function isClosedAppointment(appointment) {
    return ["Declined", "Cancelled", "Rejected"].includes(appointment.status)
}

function getServiceProgress(appointment) {
    return isClosedAppointment(appointment)
        ? "Not applicable"
        : appointment.service_status || "Pending"
}

function AdminAppointments() {
    const confirmAction = useConfirm()
    const [appointments, setAppointments] = useState([])
    const [search, setSearch] = useState("")
    const [statusFilter, setStatusFilter] = useState("All")
    const [serviceFilter, setServiceFilter] = useState("All")
    const [dateScope, setDateScope] = useState("All")

    const [picker, setPicker] = useState(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [error, setError] = useState("")
    const [message, setMessage] = useState("")
    const [busy, setBusy] = useState(false)

    const [declineTarget, setDeclineTarget] = useState(null)

    const [declineForm, setDeclineForm] = useState({
        reason: "",
        suggestedDate: "",
        suggestedTime: "",
    })

    const mutationLock = useRef(false)
    const loadSequence = useRef(0)

    const fetchAppointments = useCallback(async (signal) => {
        const sequence = ++loadSequence.current

        setLoading(true)
        setLoadError("")

        try {
            const response = await apiFetch(
                `${API_URL}/appointments`,
                {
                    signal,
                },
            )

            const data = await response
                .json()
                .catch(() => null)

            if (
                !response.ok ||
                !Array.isArray(data)
            ) {
                throw new Error(
                    data?.error ||
                        "Unable to load appointments.",
                )
            }

            if (
                signal?.aborted ||
                sequence !== loadSequence.current
            ) {
                return
            }

            setAppointments(data)
        } catch (requestError) {
            if (
                !signal?.aborted &&
                sequence === loadSequence.current
            ) {
                setLoadError(
                    requestError.message ||
                        "Unable to load appointments. Please try again.",
                )
            }
        } finally {
            if (
                !signal?.aborted &&
                sequence === loadSequence.current
            ) {
                setLoading(false)
            }
        }
    }, [])

    useEffect(() => {
        const controller = new AbortController()

        fetchAppointments(controller.signal)

        return () => controller.abort()
    }, [fetchAppointments])

    const blocked =
        busy ||
        loading ||
        Boolean(loadError)

    async function mutate(
        url,
        options,
        successMessage,
    ) {
        if (
            mutationLock.current ||
            blocked
        ) {
            return
        }

        mutationLock.current = true

        setBusy(true)
        setError("")
        setMessage("")

        try {
            const response =
                await apiFetch(
                    url,
                    options,
                )

            const data =
                await response
                    .json()
                    .catch(() => null)

            if (!response.ok) {
                throw new Error(
                    data?.error ||
                        "Unable to save this change.",
                )
            }

            setMessage(
                data?.message ||
                    successMessage,
            )

            await fetchAppointments()

            return true
        } catch (requestError) {
            setError(
                requestError.message ||
                    "Unable to save this change. Please try again.",
            )

            return false
        } finally {
            mutationLock.current = false
            setBusy(false)
        }
    }

    function updateStatus(
        id,
        status,
        details = {},
    ) {
        return mutate(
            `${API_URL}/appointments/${id}/status`,
            {
                method: "PUT",

                headers: {
                    "Content-Type":
                        "application/json",
                },

                body: JSON.stringify({
                    status,
                    ...details,
                }),
            },

            "Appointment status updated.",
        )
    }

    function updateServiceStatus(id, serviceStatus) {
        return mutate(
            `${API_URL}/appointments/${id}/service-status`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ service_status: serviceStatus }),
            },
            `Service marked as ${serviceStatus}.`,
        )
    }

    function openDecline(
        appointment,
    ) {
        setError("")
        setMessage("")

        setDeclineTarget(
            appointment,
        )

        setDeclineForm({
            reason:
                appointment.decline_reason ||
                "Selected schedule is unavailable.",

            suggestedDate:
                appointment.suggested_date
                    ? String(
                          appointment.suggested_date,
                      ).slice(
                          0,
                          10,
                      )
                    : "",

            suggestedTime:
                appointment.suggested_time
                    ? String(
                          appointment.suggested_time,
                      ).slice(
                          0,
                          5,
                      )
                    : "",
        })
    }

    async function submitDecline(
        event,
    ) {
        event.preventDefault()

        if (
            !declineTarget ||
            blocked ||
            mutationLock.current
        ) {
            return
        }

        const reason =
            declineForm.reason.trim()

        if (
            !reason ||
            !declineForm.suggestedDate ||
            !declineForm.suggestedTime
        ) {
            setError(
                "Enter a decline reason and a suggested alternative date and time.",
            )

            return
        }

        const saved =
            await updateStatus(
                getAppointmentId(
                    declineTarget,
                ),

                "Declined",

                {
                    decline_reason:
                        reason,

                    suggested_date:
                        declineForm.suggestedDate,

                    suggested_time:
                        declineForm.suggestedTime,
                },
            )

        if (saved) {
            setDeclineTarget(
                null,
            )

            setDeclineForm({
                reason: "",
                suggestedDate: "",
                suggestedTime: "",
            })
        }
    }

    const today = manilaDateKey()
    const filteredAppointments =
        appointments.filter(
            (
                item,
            ) => {
                const query =
                    search
                        .trim()
                        .toLowerCase()

                const matchesSearch =
                    [
                        item.booking_number,
                        formatBookingNumber(item),
                        getAppointmentId(item),
                        item.customer_name,
                        item.contact_number,
                        item.service,
                        item.staff_name,
                    ].some(
                        (
                            value,
                        ) =>
                            String(
                                value ||
                                    "",
                            )
                                .toLowerCase()
                                .includes(
                                    query,
                                ),
                    )

                const matchesStatus =
                    statusFilter ===
                        "All" ||
                    (
                        statusFilter ===
                        "Pending"
                            ? [
                                  "Pending",
                                  "Pending Validation",
                              ].includes(
                                  item.status,
                              )
                            : item.status ===
                              statusFilter
                    )

                const matchesService =
                    serviceFilter === "All" ||
                    getServiceProgress(item) === serviceFilter

                return matchesSearch && matchesStatus && matchesService && matchesDateScope(item.appointment_date, dateScope, today)
            },
        )

    const paging = usePagination(filteredAppointments, JSON.stringify([search, statusFilter, serviceFilter, dateScope]))

    const statuses = [
        ...new Set([
            "Pending",
            "Approved",
            "Declined",
            "Cancelled",

            ...appointments
                .map(
                    (
                        item,
                    ) =>
                        item.status,
                )
                .filter(
                    (
                        status,
                    ) =>
                        Boolean(
                            status,
                        ) &&
                        status !==
                            "Pending Validation",
                ),
        ]),
    ]

    const cards = [
        {
            title:
                "Total requests",

            value:
                appointments.length,

            color:
                "text-purple-800",
        },

        {
            title:
                "Pending review",

            value:
                appointments.filter(
                    (
                        item,
                    ) =>
                        [
                            "Pending",
                            "Pending Validation",
                        ].includes(
                            item.status,
                        ),
                ).length,

            color:
                "text-amber-700",
        },

        {
            title:
                "Approved",

            value:
                appointments.filter(
                    (
                        item,
                    ) =>
                        item.status ===
                        "Approved",
                ).length,

            color:
                "text-green-700",
        },

        {
            title:
                "Declined",

            value:
                appointments.filter(
                    (
                        item,
                    ) =>
                        item.status ===
                        "Declined",
                ).length,

            color:
                "text-red-700",
        },
    ]

    return (
        <div className="space-y-6">
            {picker && <StaffPicker id={picker} close={() => setPicker(null)} busy={blocked}
                save={(staff_id, {team, ...previous}) => mutate(`${API_URL}/appointments/${picker}/assign`, {
                    method:"PUT", headers:{"Content-Type":"application/json"},
                    body:JSON.stringify({staff_id,previous})
                }, "Assignment updated")}/>}
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-purple-600">
                        Salon operations
                    </p>

                    <h2 className="mt-2 text-3xl font-bold tracking-tight text-purple-950">
                        Appointment management
                    </h2>

                    <p className="mt-2 text-sm leading-relaxed text-gray-500">
                        Review assigned staff and the complete service interval
                        before approval.
                    </p>
                </div>

                <button
                    type="button"
                    disabled={
                        busy ||
                        loading
                    }
                    onClick={() =>
                        fetchAppointments()
                    }
                    className="rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {loading
                        ? "Refreshing…"
                        : "Refresh"}
                </button>
            </header>

            {loadError && (
                <div
                    role="alert"
                    className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
                >
                    {loadError}

                    <button
                        type="button"
                        onClick={() =>
                            fetchAppointments()
                        }
                        disabled={
                            busy ||
                            loading
                        }
                        className="ml-3 font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}

            {error && (
                <p
                    role="alert"
                    className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
                >
                    {error}
                </p>
            )}

            {message && (
                <p
                    role="status"
                    className="rounded-xl bg-green-50 p-4 text-sm text-green-800"
                >
                    {message}
                </p>
            )}

            {declineTarget && (
                <section
                    aria-labelledby="decline-appointment-title"
                    className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm md:p-6"
                >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-widest text-red-600">
                                Decline appointment
                            </p>

                            <h3
                                id="decline-appointment-title"
                                className="mt-2 text-xl font-bold text-purple-950"
                            >
                                {formatBookingNumber(
                                    declineTarget,
                                )}
                                {" · "}
                                {
                                    declineTarget.customer_name
                                }
                                {" — "}
                                {
                                    declineTarget.service
                                }
                            </h3>

                            <p className="mt-1 text-sm text-gray-500">
                                Explain why the request cannot be accepted and
                                provide another schedule the client may book.
                            </p>
                        </div>

                        <button
                            type="button"
                            disabled={
                                busy
                            }
                            onClick={() =>
                                setDeclineTarget(
                                    null,
                                )
                            }
                            className={`${actionClass} border-gray-200 bg-white text-gray-600 hover:bg-gray-100`}
                        >
                            Close
                        </button>
                    </div>

                    <form
                        onSubmit={
                            submitDecline
                        }
                        className="mt-5 grid gap-4 md:grid-cols-2"
                    >
                        <label className="text-sm font-medium text-purple-950 md:col-span-2">
                            Reason for declining

                            <textarea
                                required
                                maxLength={
                                    500
                                }
                                value={
                                    declineForm.reason
                                }
                                onChange={(
                                    event,
                                ) =>
                                    setDeclineForm(
                                        (
                                            current,
                                        ) => ({
                                            ...current,

                                            reason:
                                                event
                                                    .target
                                                    .value,
                                        }),
                                    )
                                }
                                className={`${controlClass} mt-2 min-h-24 w-full`}
                                placeholder="Example: The selected stylist is unavailable for the requested schedule."
                            />
                        </label>

                        <label className="text-sm font-medium text-purple-950">
                            Suggested alternative date

                            <input
                                required
                                type="date"
                                min={
                                    todayInManila()
                                }
                                value={
                                    declineForm.suggestedDate
                                }
                                onChange={(
                                    event,
                                ) =>
                                    setDeclineForm(
                                        (
                                            current,
                                        ) => ({
                                            ...current,

                                            suggestedDate:
                                                event
                                                    .target
                                                    .value,
                                        }),
                                    )
                                }
                                className={`${controlClass} mt-2 w-full`}
                            />
                        </label>

                        <label className="text-sm font-medium text-purple-950">
                            Suggested alternative time

                            <input
                                required
                                type="time"
                                value={
                                    declineForm.suggestedTime
                                }
                                onChange={(
                                    event,
                                ) =>
                                    setDeclineForm(
                                        (
                                            current,
                                        ) => ({
                                            ...current,

                                            suggestedTime:
                                                event
                                                    .target
                                                    .value,
                                        }),
                                    )
                                }
                                className={`${controlClass} mt-2 w-full`}
                            />
                        </label>

                        <div className="flex flex-wrap gap-3 md:col-span-2">
                            <button
                                type="submit"
                                disabled={
                                    busy
                                }
                                className={`${actionClass} border-red-600 bg-red-600 px-4 text-white hover:bg-red-700`}
                            >
                                {busy
                                    ? "Saving…"
                                    : "Decline and send suggestion"}
                            </button>

                            <button
                                type="button"
                                disabled={
                                    busy
                                }
                                onClick={() =>
                                    setDeclineTarget(
                                        null,
                                    )
                                }
                                className={`${actionClass} border-gray-200 bg-white px-4 text-gray-600 hover:bg-gray-100`}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map(
                    (
                        card,
                    ) => (
                        <div
                            key={
                                card.title
                            }
                            className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm"
                        >
                            <p className="text-sm text-gray-500">
                                {
                                    card.title
                                }
                            </p>

                            <p
                                className={`mt-2 text-3xl font-bold ${card.color}`}
                            >
                                {loading ||
                                loadError
                                    ? "—"
                                    : card.value}
                            </p>

                            <p className="mt-2 text-xs text-gray-400">
                                All dates
                            </p>
                        </div>
                    ),
                )}
            </div>

            <section className="min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
                <div className="space-y-3 p-4 md:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-lg font-bold text-purple-950">Appointment requests</h3>
                            <p className="mt-1 text-xs text-gray-500">{loading ? "Loading appointments…" : loadError ? "Could not refresh the list." : `${filteredAppointments.length} of ${appointments.length} records`}</p>
                        </div>
                        <button type="button" className="text-sm font-semibold text-purple-700 hover:underline"
                            onClick={() => { setSearch(""); setStatusFilter("All"); setServiceFilter("All"); setDateScope("All") }}>Clear filters</button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(200px,2fr)_1fr_1fr_1fr]">
                        <input type="search" aria-label="Search appointments" value={search} onChange={e => setSearch(e.target.value)}
                            placeholder="Booking, customer, service, or staff…" className={listControl}/>
                        <select aria-label="Filter booking status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={listControl}>
                            <option value="All">All booking statuses</option>
                            {statuses.map(status => <option key={status} value={status}>{status}</option>)}
                        </select>
                        <select aria-label="Filter service progress" value={serviceFilter} onChange={e => setServiceFilter(e.target.value)} className={listControl}>
                            <option value="All">All service progress</option>
                            <option value="Pending">Service pending</option>
                            <option value="In Progress">In progress</option>
                            <option value="Completed">Service completed</option>
                            <option value="Not applicable">Not applicable</option>
                        </select>
                        <DateScope value={dateScope} onChange={setDateScope}/>
                    </div>
                </div>
                <div className="overflow-x-auto" aria-label="Appointment requests table">
                    <table className="admin-compact-table w-full min-w-[800px] text-left text-sm">
                        <thead className="border-y border-purple-100 bg-purple-50 text-purple-900">
                            <tr>{["Booking / customer", "Service", "Schedule", "Assigned staff", "Booking status", "Service progress", "Actions"].map(heading =>
                                <th key={heading} scope="col" className="px-3 py-3 text-xs font-semibold">{heading}</th>
                            )}</tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {!filteredAppointments.length && <tr><td colSpan={7} className="p-8 text-center text-gray-500">{loading ? "Loading appointments…" : loadError ? "Appointments could not be loaded." : "No appointments match your filters."}</td></tr>}
                            {paging.items.map(appointment => {
                                const id = getAppointmentId(appointment)
                                const start = String(appointment.appointment_time || "").slice(0, 5)
                                const end = String(appointment.appointment_end_time || "").slice(0, 5)
                                const closed = isClosedAppointment(appointment)
                                const approved = appointment.status === "Approved"
                                const completed = appointment.service_status === "Completed"
                                const actions = closed ? [] : [
                                    ...(approved && !completed ? [{label:"Change staff", disabled:blocked, onClick:() => setPicker(id)}] : []),
                                    ...(!approved ? [{ label: "Approve", disabled: blocked, onClick: () => updateStatus(id, "Approved") }] : []),
                                    ...(approved && !completed && appointment.staff_id ? [{
                                        label: "Mark completed", disabled: blocked, onClick: async () => {
                                            if (await confirmAction(`Mark service for ${appointment.customer_name} as completed? This cannot be undone here.`, "complete")) {
                                                updateServiceStatus(id, "Completed")
                                            }
                                        }
                                    }] : []),
                                    { label: "Decline", danger: true, disabled: blocked, onClick: () => openDecline(appointment) },
                                ]
                                return <tr key={id} className="hover:bg-purple-50/40">
                                    <td className="px-3 py-3 align-top">
                                        <p className="text-xs font-semibold text-purple-700">{formatBookingNumber(appointment)}</p>
                                        <p className="mt-1 font-semibold text-gray-900">{appointment.customer_name}</p>
                                        <p className="mt-1 whitespace-nowrap text-xs text-gray-500">{appointment.contact_number || "No contact"}</p>
                                        <p className={`mt-1 text-xs ${appointment.offline_id ? "font-medium text-purple-700" : "text-gray-500"}`}>{appointment.offline_id ? "Emergency sync" : "Online"}</p>
                                    </td>
                                    <td className="max-w-[180px] px-3 py-3 align-top text-gray-700">{appointment.service}</td>
                                    <td className="whitespace-nowrap px-3 py-3 align-top"><p className="font-medium text-gray-800">{formatDate(appointment.appointment_date)}</p><p className="mt-1 text-xs text-gray-500">{start || "N/A"} – {end || "N/A"}</p></td>
                                    <td className="px-3 py-3 align-top text-gray-700">{appointment.staff_name || "Unassigned / legacy"}</td>
                                    <td className="px-3 py-3 align-top">
                                        <StatusBadge value={appointment.status}/>
                                        {appointment.status === "Declined" && appointment.decline_reason && <details className="mt-2 max-w-[200px] text-xs text-gray-600">
                                            <summary className="cursor-pointer font-medium text-purple-700">Decline details</summary>
                                            <p className="mt-1 break-words">{appointment.decline_reason}</p>
                                            {appointment.suggested_date && appointment.suggested_time && <p className="mt-1 font-medium text-purple-700">Suggested: {formatDate(appointment.suggested_date)} {String(appointment.suggested_time).slice(0, 5)}</p>}
                                        </details>}
                                    </td>
                                    <td className="px-3 py-3 align-top"><StatusBadge value={getServiceProgress(appointment)}/></td>
                                    <td className="px-3 py-3 align-top">
                                        {closed ? <span className="text-xs text-gray-500">Booking closed</span> : <>
                                            <RowActions actions={actions}/>
                                            {approved && !completed && !appointment.staff_id && <p className="mt-1 max-w-[135px] text-xs text-amber-800">Assign staff before completing</p>}
                                        </>}
                                    </td>
                                </tr>
                            })}
                        </tbody>
                    </table>
                </div>
                <Pagination paging={paging} label="appointments"/>
            </section>
        </div>
    )
}

export default AdminAppointments
