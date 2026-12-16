import { DateScope, Pagination, StatusBadge, listControl, usePagination } from "../components/AdminListControls"
import { bookingLabel, manilaDateKey, matchesDateScope, needsPaymentReview } from "../lib/adminList.mjs"
import {

    useEffect,

    useRef,

    useState,

} from "react"

import {

    LuRefreshCw,

} from "react-icons/lu"

import {

    API_URL,

    apiFetch,

} from "../lib/sessionApi"

import {

    Button,

} from "../components/ui/button"

const peso = (value) =>

    Number(

        value || 0,

    ).toLocaleString(

        "en-PH",

        {

            style: "currency",

            currency: "PHP",

        },

    )

const field =

    "block text-sm font-medium text-purple-900"

const formatBookingNumber = row => bookingLabel(row?.booking_number, row?.appointment_id)

const emptyPaymentForm = {

    reference: "",

    amount: "",

    note: "",

    confirm_received: false,

}

const emptyDeclineForm = {

    reason: "",

    suggestedDate: "",

    suggestedTime: "",

}

export default function AdminPaymentReview() {

    const [

        rows,

        setRows,

    ] = useState([])

    const [

        chosen,

        setChosen,

    ] = useState(null)

    // Payment Review search and filter

    const [searchQuery, setSearchQuery] = useState("")

    const [reviewFilter, setReviewFilter] = useState("Needs review")
    const [dateScope, setDateScope] = useState("All")

    // Used to automatically scroll to the review panel

    const reviewPanelRef = useRef(null)

    const [

        form,

        setForm,

    ] = useState(

        emptyPaymentForm,

    )

    const [

        declineForm,

        setDeclineForm,

    ] = useState(

        emptyDeclineForm,

    )

    const [

        showDeclineForm,

        setShowDeclineForm,

    ] = useState(false)

    const [

        error,

        setError,

    ] = useState("")

    const [

        message,

        setMessage,

    ] = useState("")

    const [

        loading,

        setLoading,

    ] = useState(true)

    const [

        busy,

        setBusy,

    ] = useState(false)

    const lock =

        useRef(false)

    async function load(

        signal,

    ) {

        setLoading(true)

        try {

            const response =

                await apiFetch(

                    `${API_URL}/booking-payments/review`,

                    {

                        signal,

                    },

                )

            const data =

                await response.json()

            if (

                !response.ok ||

                !Array.isArray(

                    data,

                )

            ) {

                throw new Error(

                    data?.error ||

                        "Cannot load payments.",

                )

            }

            setRows(data)

        } catch (err) {

            if (

                !signal?.aborted

            ) {

                setError(

                    err.message ||

                        "Cannot load payments.",

                )

            }

        } finally {

            if (

                !signal?.aborted

            ) {

                setLoading(false)

            }

        }

    }

    useEffect(() => {

        const controller =

            new AbortController()

        load(

            controller.signal,

        )

        return () =>

            controller.abort()

    }, [])

    // ============================================

// PAYMENT REVIEW SEARCH AND FILTER

// ============================================

const today = manilaDateKey()
const filteredRows = rows.filter(row => {
    const term = searchQuery.trim().toLowerCase()
    const matchesSearch = [formatBookingNumber(row), row.booking_number, row.appointment_id, row.customer_name,
        row.contact_number, row.service, row.submitted_reference, row.payment_status, row.appointment_status]
        .map(value => String(value ?? "").toLowerCase()).join(" ").includes(term)
    const needsReview = needsPaymentReview(row)
    const matchesFilter = reviewFilter === "All" ||
        (reviewFilter === "Needs review" && needsReview) ||
        (reviewFilter === "Reviewed" && !needsReview) ||
        (reviewFilter === "Verified" && row.payment_status === "Verified") ||
        (reviewFilter === "Rejected" && row.payment_status === "Rejected")
    return matchesSearch && matchesFilter && matchesDateScope(row.appointment_date, dateScope, today)
}).sort((a, b) => Number(needsPaymentReview(b)) - Number(needsPaymentReview(a)))

const paging = usePagination(filteredRows, JSON.stringify([searchQuery, reviewFilter, dateScope]))
const paymentCounts = [
    { label: "Total payments", value: rows.length, filter: "All", color: "text-purple-800", detail: "All dates" },
    { label: "Needs review", value: rows.filter(needsPaymentReview).length, filter: "Needs review", color: "text-amber-800", detail: "Payment or appointment decision" },
    { label: "Verified payments", value: rows.filter(row => row.payment_status === "Verified").length, filter: "Verified", color: "text-emerald-800", detail: "Deposit verified" },
    { label: "Rejected payments", value: rows.filter(row => row.payment_status === "Rejected").length, filter: "Rejected", color: "text-red-800", detail: "Deposit rejected" },
]

// ============================================

// AUTO-SCROLL TO SELECTED PAYMENT

// ============================================

    useEffect(() => {

    if (!chosen) return

    reviewPanelRef.current?.scrollIntoView({

        behavior: window.matchMedia(

            "(prefers-reduced-motion: reduce)"

        ).matches

            ? "auto"

            : "smooth",

        block: "start",

    })

    }, [chosen])

    function openReview(

        row,

    ) {

        setChosen(row)

        setForm({

            reference:

                row.submitted_reference ||

                "",

            amount:

                row.submitted_amount ||

                "",

            note:

                row.review_note ||

                "",

            confirm_received:

                false,

        })

        setDeclineForm({

            reason:

                row.decline_reason ||

                "",

            suggestedDate:

                row.suggested_date

                    ? String(

                          row.suggested_date,

                      ).slice(

                          0,

                          10,

                      )

                    : "",

            suggestedTime:

                row.suggested_time

                    ? String(

                          row.suggested_time,

                      ).slice(

                          0,

                          5,

                      )

                    : "",

        })

        setShowDeclineForm(

            false,

        )

        setError("")

        setMessage("")

    }

    function closeReview() {

        if (busy) {

            return

        }

        setChosen(null)

        setForm(

            emptyPaymentForm,

        )

        setDeclineForm(

            emptyDeclineForm,

        )

        setShowDeclineForm(

            false,

        )

        setError("")

    }

    function validateVerify() {

        if (

            !form.confirm_received

        ) {

            setError(

                "Check the selected receiving account and confirm receipt first.",

            )

            return false

        }

        if (

            !form.reference.trim()

        ) {

            setError(

                "Enter the actual received payment reference.",

            )

            return false

        }

        if (

            !form.amount ||

            Number(

                form.amount,

            ) <= 0

        ) {

            setError(

                "Enter the actual received payment amount.",

            )

            return false

        }

        return true

    }

    async function verifyPayment() {

        const response =

            await apiFetch(

                `${API_URL}/booking-payments/review/${chosen.deposit_id}`,

                {

                    method:

                        "POST",

                    headers: {

                        "Content-Type":

                            "application/json",

                    },

                    body:

                        JSON.stringify({

                            ...form,

                            action:

                                "verify",

                        }),

                },

            )

        const data =

            await response

                .json()

                .catch(

                    () => ({}),

                )

        if (

            !response.ok

        ) {

            throw new Error(

                data?.error ||

                    "Cannot verify payment.",

            )

        }

        return data

    }

    async function rejectPayment() {

        const reason =

            form.note.trim()

        if (!reason) {

            throw new Error(

                "Enter a payment rejection reason.",

            )

        }

        const response =

            await apiFetch(

                `${API_URL}/booking-payments/review/${chosen.deposit_id}`,

                {

                    method:

                        "POST",

                    headers: {

                        "Content-Type":

                            "application/json",

                    },

                    body:

                        JSON.stringify({

                            ...form,

                            note:

                                reason,

                            action:

                                "reject",

                        }),

                },

            )

        const data =

            await response

                .json()

                .catch(

                    () => ({}),

                )

        if (

            !response.ok

        ) {

            throw new Error(

                data?.error ||

                    "Cannot reject payment.",

            )

        }

        return data

    }

    async function updateAppointment(

        status,

        extra = {},

    ) {

        const response =

            await apiFetch(

                `${API_URL}/appointments/${chosen.appointment_id}/status`,

                {

                    method:

                        "PUT",

                    headers: {

                        "Content-Type":

                            "application/json",

                    },

                    body:

                        JSON.stringify({

                            status,

                            ...extra,

                        }),

                },

            )

        const data =

            await response

                .json()

                .catch(

                    () => ({}),

                )

        if (

            !response.ok

        ) {

            throw new Error(

                data?.error ||

                    "Cannot update appointment.",

            )

        }

        return data

    }

    async function review(

        action,

    ) {

        if (

            lock.current ||

            !chosen

        ) {

            return

        }

        const paymentNeedsVerification =

            chosen.payment_status ===

            "Awaiting Verification"

        if (

            [

                "verify",

                "verify-and-approve",

                "verify-and-decline",

            ].includes(

                action,

            ) &&

            paymentNeedsVerification &&

            !validateVerify()

        ) {

            return

        }

        if (

            action ===

                "reject" &&

            !form.note.trim()

        ) {

            setError(

                "Enter a payment rejection reason.",

            )

            return

        }

        if (

            action ===

            "verify-and-decline"

        ) {

            const reason =

                declineForm.reason.trim()

            if (

                !reason ||

                !declineForm.suggestedDate ||

                !declineForm.suggestedTime

            ) {

                setError(

                    "Enter an appointment decline reason and a suggested alternative date and time.",

                )

                setShowDeclineForm(

                    true,

                )

                return

            }

        }

        lock.current = true

        setBusy(true)

        setError("")

        setMessage("")

        try {

            if (

                action ===

                "reject"

            ) {

                const result =

                    await rejectPayment()

                setChosen(null)

                setMessage(

                    result?.message ||

                        "Payment rejected and reservation released.",

                )

                await load()

                return

            }

            if (

                paymentNeedsVerification

            ) {

                await verifyPayment()

            }

            if (

                action ===

                "verify"

            ) {

                setChosen(null)

                setMessage(

                    "Payment verified. The appointment is now pending final approval.",

                )

                await load()

                return

            }

            if (

                action ===

                "verify-and-approve"

            ) {

                try {

                    const approval =

                        await updateAppointment(

                            "Approved",

                        )

                    setChosen(null)

                    setMessage(

                        approval?.message ||

                            "Payment verified and appointment approved.",

                    )

                } catch (

                    approvalError

                ) {

                    setChosen(null)

                    setError(

                        `Payment was verified successfully, but the appointment was not approved: ${approvalError.message}`,

                    )

                }

                await load()

                return

            }

            if (

                action ===

                "verify-and-decline"

            ) {

                try {

                    const decline =

                        await updateAppointment(

                            "Declined",

                            {

                                decline_reason:

                                    declineForm.reason.trim(),

                                suggested_date:

                                    declineForm.suggestedDate,

                                suggested_time:

                                    declineForm.suggestedTime,

                            },

                        )

                    setChosen(null)

                    setShowDeclineForm(

                        false,

                    )

                    setMessage(

                        decline?.message ||

                            "Payment verified and appointment declined.",

                    )

                } catch (

                    declineError

                ) {

                    setChosen(null)

                    setError(

                        `Payment was verified successfully, but the appointment was not declined: ${declineError.message}`,

                    )

                }

                await load()

                return

            }

        } catch (err) {

            setError(

                err.message ||

                    "Unable to complete this action.",

            )

            await load()

                .catch(

                    () => {},

                )

        } finally {

            lock.current = false

            setBusy(false)

        }

    }

    const awaitingVerification =

        chosen?.payment_status ===

        "Awaiting Verification"

    const paymentVerified =

        chosen?.payment_status ===

        "Verified"

    const appointmentStatus =

        chosen?.appointment_status ||

        ""

    const appointmentPending =

        appointmentStatus ===

            "Pending" ||

        appointmentStatus ===

            "Pending Validation" ||

        (

            !appointmentStatus &&

            (

                awaitingVerification ||

                paymentVerified

            )

        )

    const canDecideAppointment =

        (

            awaitingVerification ||

            paymentVerified

        ) &&

        appointmentPending

    return (

        <div className="space-y-6">

            <header className="dashboard-heading">

                <div className="flex flex-wrap items-start justify-between gap-5">

                    <div>

                        <h1>

                            Payment review

                        </h1>

                        <p className="dashboard-subtitle">

                            Check each deposit against the selected receiving account,

                            then decide what should happen to the appointment.

                        </p>

                    </div>

                    <Button

                        disabled={

                            busy ||

                            loading

                        }

                        onClick={() =>

                            load()

                        }

                        variant="outline"

                        size="sm"

                        className="bg-white"

                    >

                        <LuRefreshCw />

                        Refresh

                    </Button>

                </div>

            </header>

            {error && (

                <p

                    role="alert"

                    className="rounded-xl bg-red-50 p-4 text-sm text-red-700"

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

           {chosen && (

    <section

        ref={reviewPanelRef}

        className="scroll-mt-6 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm md:p-6"

    >

                    <div className="flex flex-wrap items-start justify-between gap-4">

                        <div>

                            <h2 className="text-lg font-bold text-purple-950">

                                Payment details for booking{" "}

                                {formatBookingNumber(chosen)}

                                {" — "}

                                {chosen.customer_name}

                            </h2>

                            <p className="mt-2 text-sm text-gray-500">

                                {chosen.payment_method} {chosen.bank_snapshot} · Receiving account shown to customer:{" "}

                                {chosen.receiving_name}

                                {" · "}

                                {chosen.receiving_number}

                            </p>

                        </div>

                        <Button

                            type="button"

                            variant="outline"

                            disabled={

                                busy

                            }

                            onClick={

                                closeReview

                            }

                        >

                            Close

                        </Button>

                    </div>

                    <div className="mb-5 mt-4 grid gap-2 rounded-xl bg-purple-50 p-4 text-sm text-gray-700 md:grid-cols-2">

                        <p>

                            Required deposit:{" "}

                            {peso(

                                chosen.required_amount,

                            )}

                        </p>

                        <p>

                            Submitted amount:{" "}

                            {peso(

                                chosen.submitted_amount,

                            )}

                        </p>

                        <p>

                            Customer reference:{" "}

                            {chosen.submitted_reference ||

                                "Not provided"}

                        </p>

                        <p>

                            Payment status:{" "}

                            <strong>

                                {chosen.payment_status}

                            </strong>

                        </p>

                        <p>

                            Appointment status:{" "}

                            <strong>

                                {chosen.appointment_status ||

                                    "Pending Validation"}

                            </strong>

                        </p>

                        <p>

                            Service:{" "}

                            <strong>

                                {chosen.service}

                            </strong>

                        </p>

                    </div>

                                        {awaitingVerification && (

                        <fieldset

                            disabled={

                                busy

                            }

                            className="grid gap-4 md:grid-cols-2"

                        >

                            <label

                                className={

                                    field

                                }

                            >

                                Actual received reference

                                <input

                                    className="input-field mt-2"

                                    value={

                                        form.reference

                                    }

                                    onChange={(

                                        event,

                                    ) =>

                                        setForm(

                                            (

                                                current,

                                            ) => ({

                                                ...current,

                                                reference:

                                                    event

                                                        .target

                                                        .value,

                                            }),

                                        )

                                    }

                                />

                            </label>

                            <label

                                className={

                                    field

                                }

                            >

                                Actual received amount (₱)

                                <input

                                    type="number"

                                    min="0.01"

                                    step="0.01"

                                    className="input-field mt-2"

                                    value={

                                        form.amount

                                    }

                                    onChange={(

                                        event,

                                    ) =>

                                        setForm(

                                            (

                                                current,

                                            ) => ({

                                                ...current,

                                                amount:

                                                    event

                                                        .target

                                                        .value,

                                            }),

                                        )

                                    }

                                />

                            </label>

                            <label

                                className={`${field} md:col-span-2`}

                            >

                                Payment review note / payment rejection reason

                                <p className="mt-1 text-xs font-normal leading-5 text-gray-500">

                                    Use this only for payment-related issues,

                                    such as incorrect amount, invalid reference,

                                    or payment not received. Do not use this

                                    field for schedule or appointment concerns.

                                </p>

                                <textarea

                                    className="input-field mt-2"

                                    maxLength={

                                        500

                                    }

                                    value={

                                        form.note

                                    }

                                    onChange={(

                                        event,

                                    ) =>

                                        setForm(

                                            (

                                                current,

                                            ) => ({

                                                ...current,

                                                note:

                                                    event

                                                        .target

                                                        .value,

                                            }),

                                        )

                                    }

                                />

                            </label>

                            <label className="flex gap-3 text-sm text-gray-600 md:col-span-2">

                                <input

                                    type="checkbox"

                                    className="accent-purple-700"

                                    checked={

                                        form.confirm_received

                                    }

                                    onChange={(

                                        event,

                                    ) =>

                                        setForm(

                                            (

                                                current,

                                            ) => ({

                                                ...current,

                                                confirm_received:

                                                    event

                                                        .target

                                                        .checked,

                                            }),

                                        )

                                    }

                                />

                                <span>

                                    I checked the receiving account and

                                    confirmed this payment was received.

                                </span>

                            </label>

                        </fieldset>

                    )}

                    {paymentVerified && (

                        <div className="mb-5 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-800">

                            <p className="font-semibold">

                                Payment already verified.

                            </p>

                            <p className="mt-1">

                                You can now approve or decline the appointment

                                without checking or verifying the payment again.

                            </p>

                        </div>

                    )}

                    {showDeclineForm &&

                        canDecideAppointment && (

                            <div className="mt-5 rounded-2xl border border-red-100 bg-red-50/40 p-5">

                                <h3 className="font-bold text-red-900">

                                    Decline appointment

                                </h3>

                                <p className="mt-1 text-sm leading-6 text-gray-600">

                                    Use this when the payment is valid, but the

                                    requested appointment cannot be approved.

                                    The customer will receive the appointment

                                    decline reason and suggested alternative

                                    schedule.

                                </p>

                                <div className="mt-4 grid gap-4 md:grid-cols-2">

                                    <label

                                        className={`${field} md:col-span-2`}

                                    >

                                        Appointment decline reason

                                        <textarea

                                            className="input-field mt-2"

                                            maxLength={

                                                500

                                            }

                                            placeholder="Example: No staff is available for the selected schedule."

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

                                        />

                                    </label>

                                    <label

                                        className={

                                            field

                                        }

                                    >

                                        Suggested alternative date

                                        <input

                                            type="date"

                                            className="input-field mt-2"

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

                                        />

                                    </label>

                                    <label

                                        className={

                                            field

                                        }

                                    >

                                        Suggested alternative time

                                        <input

                                            type="time"

                                            className="input-field mt-2"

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

                                        />

                                    </label>

                                </div>

                                <div className="mt-4 flex flex-wrap gap-3">

                                    <Button

                                        type="button"

                                        disabled={

                                            busy ||

                                            (

                                                awaitingVerification &&

                                                !form.confirm_received

                                            )

                                        }

                                        onClick={() =>

                                            review(

                                                "verify-and-decline",

                                            )

                                        }

                                        className="bg-red-700 text-white hover:bg-red-800"

                                    >

                                        {busy

                                            ? "Processing…"

                                            : paymentVerified

                                              ? "Decline appointment"

                                              : "Verify payment & decline appointment"}

                                    </Button>

                                    <Button

                                        type="button"

                                        variant="outline"

                                        disabled={

                                            busy

                                        }

                                        onClick={() =>

                                            setShowDeclineForm(

                                                false,

                                            )

                                        }

                                    >

                                        Cancel

                                    </Button>

                                </div>

                            </div>

                        )}

                    {canDecideAppointment && (

                        <div className="mt-5">

                            <p className="mb-3 text-sm font-semibold text-purple-950">

                                Choose what happens next:

                            </p>

                            <div className="flex flex-wrap gap-3">

                                {awaitingVerification && (

                                    <Button

                                        type="button"

                                        variant="outline"

                                        disabled={

                                            busy ||

                                            !form.confirm_received

                                        }

                                        onClick={() =>

                                            review(

                                                "verify",

                                            )

                                        }

                                    >

                                        {busy

                                            ? "Processing…"

                                            : "Verify payment only"}

                                    </Button>

                                )}

                                <Button

                                    type="button"

                                    disabled={

                                        busy ||

                                        (

                                            awaitingVerification &&

                                            !form.confirm_received

                                        )

                                    }

                                    onClick={() =>

                                        review(

                                            "verify-and-approve",

                                        )

                                    }

                                    className="bg-green-700 text-white hover:bg-green-800"

                                >

                                    {busy

                                        ? "Processing…"

                                        : paymentVerified

                                          ? "Approve appointment"

                                          : "Verify payment & approve appointment"}

                                </Button>

                                <Button

                                    type="button"

                                    disabled={

                                        busy ||

                                        (

                                            awaitingVerification &&

                                            !form.confirm_received

                                        )

                                    }

                                    onClick={() => {

                                        setError("")

                                        setShowDeclineForm(

                                            true,

                                        )

                                    }}

                                    className="bg-amber-50 text-amber-800 hover:bg-amber-100"

                                >

                                    {paymentVerified

                                        ? "Decline appointment"

                                        : "Verify payment & decline appointment"}

                                </Button>

                                {awaitingVerification && (

                                    <Button

                                        type="button"

                                        disabled={

                                            busy

                                        }

                                        onClick={() =>

                                            review(

                                                "reject",

                                            )

                                        }

                                        className="bg-red-50 text-red-700 hover:bg-red-100"

                                    >

                                        {busy

                                            ? "Processing…"

                                            : "Reject payment"}

                                    </Button>

                                )}

                                <Button

                                    type="button"

                                    variant="outline"

                                    disabled={

                                        busy

                                    }

                                    onClick={

                                        closeReview

                                    }

                                >

                                    Close

                                </Button>

                            </div>

                            <p className="mt-3 text-xs leading-5 text-gray-500">

                                Reject payment only when there is a payment

                                problem. If the payment is valid but the

                                appointment cannot be accommodated, use

                                Verify payment & decline appointment instead.

                            </p>

                        </div>

                    )}

                    {!canDecideAppointment && (

                        <div className="mt-5 space-y-4">

                            {chosen.review_note && (

                                <div className="rounded-xl border border-purple-100 p-4 text-sm text-gray-600">

                                    <p className="font-medium text-purple-950">

                                        Payment review note

                                    </p>

                                    <p className="mt-1">

                                        {chosen.review_note}

                                    </p>

                                </div>

                            )}

                            {chosen.appointment_status ===

                                "Declined" &&

                                chosen.decline_reason && (

                                    <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-800">

                                        <p className="font-semibold">

                                            Appointment decline reason

                                        </p>

                                        <p className="mt-1">

                                            {chosen.decline_reason}

                                        </p>

                                        {chosen.suggested_date &&

                                            chosen.suggested_time && (

                                                <p className="mt-2">

                                                    Suggested alternative:{" "}

                                                    {chosen.suggested_date}

                                                    {" at "}

                                                    {String(

                                                        chosen.suggested_time,

                                                    ).slice(

                                                        0,

                                                        5,

                                                    )}

                                                </p>

                                            )}

                                    </div>

                                )}

                            {!chosen.review_note &&

                                !chosen.decline_reason && (

                                    <div className="rounded-xl border border-purple-100 p-4 text-sm text-gray-600">

                                        No review note was recorded.

                                    </div>

                                )}

                            <Button

                                type="button"

                                variant="outline"

                                disabled={

                                    busy

                                }

                                onClick={

                                    closeReview

                                }

                            >

                                Close details

                            </Button>

                        </div>

                    )}

                </section>

            )}

            <section aria-label="Payment summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {paymentCounts.map(card => (
                    <button type="button" key={card.filter} aria-pressed={reviewFilter === card.filter}
                        onClick={() => { setReviewFilter(card.filter); setDateScope("All"); setSearchQuery("") }}
                        className={`rounded-2xl border bg-white p-4 text-left shadow-sm hover:border-purple-300 focus-visible:outline-2 focus-visible:outline-purple-500 ${reviewFilter === card.filter ? "border-purple-500 ring-1 ring-purple-200" : "border-purple-100"}`}>
                        <p className="text-sm font-medium text-gray-600">{card.label}</p>
                        <p className={`mt-2 text-2xl font-bold tabular-nums ${card.color}`}>{loading ? "…" : card.value}</p>
                        <p className="mt-1 text-xs text-gray-500">{card.detail}</p>
                    </button>
                ))}
            </section>
            <section className="min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
                <div className="space-y-3 p-4 md:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-lg font-bold text-purple-950">Deposit records</h2>
                            <p className="text-xs text-gray-500">{filteredRows.length} of {rows.length} payments</p>
                        </div>
                        <button type="button" className="text-sm font-semibold text-purple-700 hover:underline"
                            onClick={() => { setSearchQuery(""); setReviewFilter("All"); setDateScope("All") }}>Show all payments</button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(220px,2fr)_1fr_1fr]">
                        <input type="search" aria-label="Search payments" className={listControl} value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)} placeholder="Booking, customer, service, or reference…" />
                        <select aria-label="Review status" value={reviewFilter} className={listControl} onChange={e => setReviewFilter(e.target.value)}>
                            <option value="Needs review">Needs review</option>
                            <option value="All">All payments</option>
                            <option value="Verified">Verified payments</option>
                            <option value="Rejected">Rejected payments</option>
                            <option value="Reviewed">Reviewed</option>
                        </select>
                        <DateScope value={dateScope} onChange={setDateScope} />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="admin-compact-table w-full min-w-[790px] text-left text-sm">
                        <thead className="border-y border-purple-100 bg-purple-50 text-purple-950">
                            <tr>{["Booking / customer", "Service / date", "Deposit / reference", "Payment", "Appointment", "Action"].map(heading => (
                                <th key={heading} scope="col" className="px-3 py-3 text-xs font-semibold">{heading}</th>
                            ))}</tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {paging.items.map(row => (
                                <tr key={row.deposit_id} className="hover:bg-purple-50/40">
                                    <td className="px-3 py-3 align-top">
                                        <p className="text-xs font-semibold text-purple-700">{formatBookingNumber(row)}</p>
                                        <p className="mt-1 font-semibold text-gray-900">{row.customer_name}</p>
                                        <p className="mt-1 text-xs text-gray-500">{row.contact_number || "No contact"}</p>
                                    </td>
                                    <td className="px-3 py-3 align-top">
                                        <p className="font-medium text-gray-800">{row.service}</p>
                                        <p className="mt-1 text-xs text-gray-500">{manilaDateKey(row.appointment_date || "") || "Date not recorded"}</p>
                                    </td>
                                    <td className="px-3 py-3 align-top">
                                        <p className="font-semibold tabular-nums text-purple-950">{peso(row.required_amount)}</p>
                                        <p className="mt-1 max-w-[160px] break-all text-xs text-gray-600">{row.payment_method} · Ref: {row.submitted_reference || "—"}</p>
                                    </td>
                                    <td className="px-3 py-3 align-top"><StatusBadge value={row.payment_status} /></td>
                                    <td className="px-3 py-3 align-top"><StatusBadge value={row.appointment_status} /></td>
                                    <td className="px-3 py-3 align-top">
                                        <Button type="button" size="sm" variant={needsPaymentReview(row) ? "default" : "secondary"}
                                            disabled={busy || loading} onClick={() => openReview(row)}>
                                            {row.payment_status === "Awaiting Verification" ? "Review payment" : needsPaymentReview(row) ? "Review appointment" : "View details"}
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {!filteredRows.length && <tr><td colSpan={6} className="p-8 text-center text-gray-500">
                                {loading ? "Loading…" : rows.length ? reviewFilter === "Needs review" && !searchQuery && dateScope === "All" ? "No payments or appointments need review. See all payments for history." : "No payments match your filters." : "No submitted payments yet."}
                            </td></tr>}
                        </tbody>
                    </table>
                </div>
                <Pagination paging={paging} label="payments" />
            </section>
        </div>

    )

}
