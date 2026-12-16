import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"

import Navbar from "../components/Navbar"
import Footer from "../components/Footer"

import {
    LuCalendarDays,
    LuCheck,
    LuClock,
    LuCreditCard,
    LuHeart,
    LuPhone,
    LuShieldCheck,
} from "react-icons/lu"

import { BrandMark } from "../components/Brand"
import { serviceGroups } from "../lib/services"

const base = (
    import.meta.env.VITE_API_URL || "/api"
).replace(/\/+$/, "")

const API = base.endsWith("/api")
    ? base
    : `${base}/api`

const input = "booking-input"
const button = "booking-button"

const peso = (value) =>
    Number(value || 0).toLocaleString(
        "en-PH",
        {
            style: "currency",
            currency: "PHP",
        },
    )

const KEY =
    "stylesync-payment-reservation-v1"

function readSaved() {
    try {
        return JSON.parse(
            sessionStorage.getItem(KEY) ||
                "null",
        )
    } catch {
        return null
    }
}

async function call(
    path,
    {
        method = "GET",
        body,
        token,
        signal,
    } = {},
) {
    const headers = {}

    if (token) {
        headers["X-Booking-Token"] =
            token
    }

    if (method !== "GET") {
        let response = await fetch(
            `${API}/auth/session`,
            {
                credentials: "include",
                cache: "no-store",
            },
        )

        if (response.status === 401) {
            response = await fetch(
                `${API}/auth/session`,
                {
                    credentials:
                        "include",

                    cache: "no-store",
                },
            )
        }

        const session =
            await response
                .json()
                .catch(() => null)

        if (
            !response.ok ||
            !session?.csrfToken
        ) {
            throw new Error(
                "Refresh the page to prepare a secure booking.",
            )
        }

        headers["X-CSRF-Token"] =
            session.csrfToken

        headers["Content-Type"] =
            "application/json"
    }

    const response = await fetch(
        `${API}${path}`,
        {
            method,
            credentials: "include",
            cache: "no-store",
            headers,

            body: body
                ? JSON.stringify(body)
                : undefined,

            signal,
        },
    )

    const data =
        await response
            .json()
            .catch(() => null)

    if (!response.ok) {
        throw Object.assign(
            new Error(
                data?.error ||
                    "The booking service is temporarily unavailable. Please try again or call the salon.",
            ),

            {
                status:
                    response.status,
            },
        )
    }

    if (!data) {
        throw new Error(
            "The booking service is temporarily unavailable. Please try again or call the salon.",
        )
    }

    return data
}

function Field({
    label,
    children,
}) {
    return (
        <label className="booking-field">
            <span>{label}</span>
            {children}
        </label>
    )
}

function formatBookingDate(value) {
    if (!value) return ""

    const text =
        String(value).slice(0, 10)

    const date = new Date(
        `${text}T00:00:00+08:00`,
    )

    if (
        Number.isNaN(
            date.getTime(),
        )
    ) {
        return text
    }

    return date.toLocaleDateString(
        "en-PH",
        {
            timeZone:
                "Asia/Manila",

            month: "long",
            day: "numeric",
            year: "numeric",
        },
    )
}

export default function Book() {
    const [methods,setMethods] = useState([])
    const [methodId,chooseMethod] = useState("")
    const [methodError,setMethodError] = useState("")
    const chosenMethod = methods.find(m=>String(m.id)===methodId)
    useEffect(()=>{
        const c = new AbortController()
        call("/booking-payments/methods",{signal:c.signal}).then(rows=>{
            if (c.signal.aborted) return
            setMethods(rows)
            if (rows.length===1) chooseMethod(String(rows[0].id))
            if (!rows.length) setMethodError("No online payment methods available. Please contact the salon.")
        }).catch(()=>{if (!c.signal.aborted) setMethodError("Could not load payment methods. Refresh to retry.")})
        return ()=>c.abort()
    },[])
    const location =
        useLocation()

    const [
        services,
        setServices,
    ] = useState([])

    const [
        form,
        setForm,
    ] = useState({
        customer_name: "",
        contact_number: "",
        email: "",

        gender:
            "Prefer not to say",
        lgbtqia_community: "",

        customer_type:
            "Regular",

        service_id: "",

        appointment_date: "",
        appointment_time: "",

        notes: "",

        privacy_consent: false,
    })

    const [
        entry,
        setEntry,
    ] = useState(readSaved)

    const [
        reservation,
        setReservation,
    ] = useState(null)

    const [
        availability,
        setAvailability,
    ] = useState(null)

    const [
        checking,
        setChecking,
    ] = useState(false)

    const [
        busy,
        setBusy,
    ] = useState(false)

    const [
        error,
        setError,
    ] = useState("")

    const [
        reviewing,
        setReviewing,
    ] = useState(false)

    const [
        reference,
        setReference,
    ] = useState("")

    const [
        clock,
        setClock,
    ] = useState(
        Date.now(),
    )

    const [
        offset,
        setOffset,
    ] = useState(0)

    const lock =
        useRef(false)

    const mutationVersion =
        useRef(0)

    const selected =
        services.find(
            (service) =>
                String(
                    service.service_id,
                ) ===
                String(
                    form.service_id,
                ),
        )

    const availabilityKey =
        `${form.service_id}|${form.appointment_date}|${form.appointment_time}`

    const validAvailability =
        availability?.key ===
            availabilityKey &&
        Number(
            availability.available_count,
        ) > 0

    const seconds =
        reservation
            ? Math.max(
                  0,
                  Math.ceil(
                      (
                          Date.parse(
                              reservation.expires_at,
                          ) -
                          clock -
                          offset
                      ) /
                          1000,
                  ),
              )
            : 0

    function accept(data) {
        setReservation(data)

        setOffset(
            Date.parse(
                data.server_now,
            ) - Date.now(),
        )
    }

    useEffect(() => {
        const controller =
            new AbortController()

        call("/services", {
            signal:
                controller.signal,
        })
            .then((rows) => {
                if (
                    !Array.isArray(
                        rows,
                    )
                ) {
                    throw new Error(
                        "Cannot load services.",
                    )
                }

                const list =
                    rows.filter(
                        (service) =>
                            service.status ===
                            "Available",
                    )

                setServices(list)

                const chosen =
                    list.find(
                        (service) =>
                            service.service ===
                            location.state
                                ?.selectedService,
                    )

                if (chosen) {
                    setForm(
                        (
                            current,
                        ) => ({
                            ...current,

                            service_id:
                                String(
                                    chosen.service_id,
                                ),
                        }),
                    )
                }
            })
            .catch((err) => {
                if (
                    !controller
                        .signal
                        .aborted
                ) {
                    setError(
                        err.message,
                    )
                }
            })

        const timer =
            setInterval(
                () =>
                    setClock(
                        Date.now(),
                    ),
                1000,
            )

        return () => {
            controller.abort()

            clearInterval(
                timer,
            )
        }
    }, [
        location.state
            ?.selectedService,
    ])

    useEffect(() => {
        if (!entry?.token) {
            return
        }

        const controller =
            new AbortController()

        let running = false

        async function refresh() {
            if (
                running ||
                lock.current
            ) {
                return
            }

            const version =
                mutationVersion.current

            running = true

            try {
                const data =
                    await call(
                        "/booking-payments/reservation",
                        {
                            token:
                                entry.token,

                            signal:
                                controller
                                    .signal,
                        },
                    )

                if (
                    !controller
                        .signal
                        .aborted &&
                    version ===
                        mutationVersion.current &&
                    !lock.current
                ) {
                    accept(data)
                    setError("")
                }
            } catch (err) {
                if (
                    !controller
                        .signal
                        .aborted &&
                    version ===
                        mutationVersion.current &&
                    !lock.current
                ) {
                    setError(
                        err.status ===
                            404
                            ? "Reservation not confirmed yet. Use Retry reservation below."
                            : err.message,
                    )
                }
            } finally {
                running = false
            }
        }

        refresh()

        const timer =
            setInterval(
                refresh,
                10000,
            )

        return () => {
            controller.abort()

            clearInterval(
                timer,
            )
        }
    }, [entry])

    useEffect(() => {
        setAvailability(null)

        if (
            entry ||
            !form.service_id ||
            !form.appointment_date ||
            !form.appointment_time
        ) {
            setChecking(false)
            return
        }

        const controller =
            new AbortController()

        setChecking(true)

        const query =
            new URLSearchParams(
                {
                    service_id:
                        form.service_id,

                    appointment_date:
                        form.appointment_date,

                    appointment_time:
                        form.appointment_time,
                },
            )

        call(
            `/appointments/availability?${query}`,
            {
                signal:
                    controller.signal,
            },
        )
            .then((data) => {
                if (
                    !controller
                        .signal
                        .aborted
                ) {
                    setAvailability({
                        ...data,
                        key: availabilityKey,
                    })
                }
            })
            .catch((err) => {
                if (
                    !controller
                        .signal
                        .aborted
                ) {
                    setError(
                        err.message,
                    )
                }
            })
            .finally(() => {
                if (
                    !controller
                        .signal
                        .aborted
                ) {
                    setChecking(
                        false,
                    )
                }
            })

        return () =>
            controller.abort()
    }, [
        form.service_id,
        form.appointment_date,
        form.appointment_time,
        availabilityKey,
        entry,
    ])

    function change(event) {
        const {
            name,
            value,
            type,
            checked,
        } = event.target

        setForm(
            (current) => ({
                ...current,

                [name]:
                    type ===
                    "checkbox"
                        ? checked
                        : value,
            }),
        )

        setError("")
    }

    function reviewBooking(event) {
        event.preventDefault()

        if (!validAvailability) {
            setError(
                "Choose an available slot first.",
            )
            return
        }

        if (!form.privacy_consent) {
            setError(
                "Please confirm the privacy consent before continuing.",
            )
            return
        }

        setError("")
        setReviewing(true)

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        })
    }

    async function reserve(
        event,
    ) {
        if (!entry && !chosenMethod) {
            event?.preventDefault()
            setError("Choose a payment method before continuing.")
            return
        }
        event?.preventDefault()

        if (lock.current) {
            return
        }

        if (
            !entry &&
            !validAvailability
        ) {
            setError(
                "Choose an available slot first.",
            )

            return
        }

        if (
            !entry &&
            !form.privacy_consent
        ) {
            setError(
                "Please confirm the privacy consent before continuing.",
            )

            return
        }

        lock.current = true

        mutationVersion.current++

        setBusy(true)
        setError("")

        let saved = entry

        try {
            if (!saved) {
                const bytes =
                    crypto.getRandomValues(
                        new Uint8Array(
                            32,
                        ),
                    )

                saved = {
                    token: Array.from(
                        bytes,

                        (value) =>
                            value
                                .toString(
                                    16,
                                )
                                .padStart(
                                    2,
                                    "0",
                                ),
                    ).join(""),

                    payload: {...form, method_id:chosenMethod.id, method_version:chosenMethod.version},
                }

                // Save the reservation key before
                // sending the request so Back/refresh
                // can continue the same reservation.
                sessionStorage.setItem(
                    KEY,
                    JSON.stringify(
                        saved,
                    ),
                )

                setEntry(saved)
            }

            accept(
                await call(
                    "/booking-payments/reserve",
                    {
                        method:
                            "POST",

                        token:
                            saved.token,

                        body:
                            saved.payload,
                    },
                ),
            )

            setReviewing(false)
        } catch (err) {
            setError(
                err.message,
            )

            if (
                err.status ===
                    400 ||
                err.status ===
                    409
            ) {
                try {
                    sessionStorage.removeItem(
                        KEY,
                    )
                } catch {
                    // Keep the form available.
                }

                setEntry(null)
                setReviewing(false)
            }
        } finally {
            lock.current = false
            setBusy(false)
        }
    }

    async function submit(
        event,
    ) {
        event.preventDefault()

        if (lock.current) {
            return
        }

        lock.current = true

        mutationVersion.current++

        setBusy(true)
        setError("")

        try {
            accept(
                await call(
                    "/booking-payments/submit",
                    {
                        method:
                            "POST",

                        token:
                            entry.token,

                        body: {
                            reference,

                            amount:
                                reservation.required_amount,
                        },
                    },
                ),
            )
        } catch (err) {
            setError(
                err.message,
            )
        } finally {
            lock.current = false
            setBusy(false)
        }
    }

    function newBooking(
        prefill = null,
    ) {
        sessionStorage.removeItem(
            KEY,
        )

        setEntry(null)
        setReservation(null)
        setReference("")
        setError("")
        setAvailability(null)
        setReviewing(false)

        if (prefill) {
            setForm(
                (current) => ({
                    ...current,
                    ...prefill,

                    privacy_consent:
                        false,
                }),
            )
        } else {
            setForm({
                customer_name:
                    "",

                contact_number:
                    "",

                email: "",

                gender:
                    "Prefer not to say",

                lgbtqia_community: "",

                customer_type:
                    "Regular",

                service_id:
                    "",

                appointment_date:
                    "",

                appointment_time:
                    "",

                notes: "",

                privacy_consent:
                    false,
            })
        }
    }

    function bookSuggestedSchedule() {
        const previous =
            entry?.payload ||
            {}

        newBooking({
            ...previous,

            service_id:
                String(
                    previous.service_id ||
                        reservation?.service_id ||
                        "",
                ),

            appointment_date:
                reservation?.suggested_date
                    ? String(
                          reservation.suggested_date,
                      ).slice(
                          0,
                          10,
                      )
                    : "",

            appointment_time:
                reservation?.suggested_time
                    ? String(
                          reservation.suggested_time,
                      ).slice(
                          0,
                          5,
                      )
                    : "",
        })
    }

    const total =
        Math.round(
            Number(
                selected?.price ||
                    0,
            ) * 100,
        )

    const down =
        Math.round(
            total / 5,
        )

    const dateParts =
        new Intl.DateTimeFormat(
            "en-US",
            {
                timeZone:
                    "Asia/Manila",

                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            },
        ).formatToParts(
            new Date(),
        )

    const part = (key) =>
        dateParts.find(
            (item) =>
                item.type === key,
        )?.value

    const today =
        `${part("year")}-${part("month")}-${part("day")}`

    const paymentSubmitted =
        reservation &&
        reservation.payment_status !==
            "Awaiting Payment"

    const step =
        paymentSubmitted
            ? 3
            : entry
              ? 2
              : 1

    return (
        <div className="public-site">
            <Navbar />

            <main
                id="main-content"
                tabIndex={-1}
            >
                <div className="page-intro site-container">
                    <p className="eyebrow">
                        YOUR NEXT MOMENT
                        OF SELF-CARE
                    </p>

                    <h1>
                        Make time
                        for{" "}
                        <em>
                            you.
                        </em>
                    </h1>

                    <p>
                        A fresh look
                        or a
                        well-deserved
                        pause.

                        <br />

                        Your next
                        escape is
                        just a few
                        details away.
                    </p>
                </div>

                <div className="booking-layout site-container">
                    <div>
                        <ol
                            className="booking-steps"
                            aria-label="Booking progress"
                        >
                            {[
                                "Your appointment",
                                "Down payment",
                                "Booking status",
                            ].map(
                                (
                                    label,
                                    index,
                                ) => (
                                    <li
                                        key={
                                            label
                                        }
                                        className={
                                            step ===
                                            index +
                                                1
                                                ? "current"
                                                : step >
                                                    index +
                                                        1
                                                  ? "complete"
                                                  : ""
                                        }
                                        aria-current={
                                            step ===
                                            index +
                                                1
                                                ? "step"
                                                : undefined
                                        }
                                    >
                                        <span>
                                            {step >
                                            index +
                                                1 ? (
                                                <LuCheck />
                                            ) : (
                                                index +
                                                1
                                            )}
                                        </span>

                                        {
                                            label
                                        }
                                    </li>
                                ),
                            )}
                        </ol>

                        <section className="booking-form-panel">
                            <div className="booking-form-heading">
                                <span>
                                    <LuCalendarDays />
                                </span>

                                <div>
                                    <h2>
                                        {entry
                                            ? "Your reservation"
                                            : reviewing
                                              ? "Review your booking"
                                              : "Let’s plan your visit"}
                                    </h2>

                                    <p>
                                        {entry
                                            ? "Your appointment and payment details, all in one place."
                                            : reviewing
                                              ? "Confirm that everything looks correct before proceeding to payment."
                                              : "Tell us a little about yourself and your ideal appointment."}
                                    </p>
                                </div>
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="mb-5 rounded-xl bg-red-50 p-4 text-red-700"
                                >
                                    {
                                        error
                                    }
                                </p>
                            )}

                            {entry ? (
                                !reservation ? (
                                    <div className="space-y-4">
                                        <p>
                                            Checking
                                            your
                                            reservation…
                                        </p>

                                        <button
                                            type="button"
                                            disabled={
                                                busy
                                            }
                                            onClick={() =>
                                                reserve()
                                            }
                                            className={
                                                button
                                            }
                                        >
                                            Retry
                                            reservation
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-5">
                                        <div className="rounded-xl bg-purple-50 p-4 text-purple-900">
                                            <p className="font-bold">
                                                {reservation.customer_name ||
                                                    entry
                                                        ?.payload
                                                        ?.customer_name ||
                                                    "Your booking"}{" "}
                                                ·{" "}
                                                {
                                                    reservation.service
                                                }
                                            </p>

                                            <p>
                                                {formatBookingDate(
                                                    reservation.appointment_date,
                                                )}{" "}
                                                ·{" "}
                                                {
                                                    reservation.start_time
                                                }
                                                –
                                                {
                                                    reservation.end_time
                                                }
                                            </p>
                                        </div>

                                        <p className="text-sm leading-relaxed text-gray-600">
                                            Appointment
                                            approval
                                            or
                                            decline
                                            updates
                                            will be
                                            sent to{" "}
                                            <strong>
                                                {reservation.email ||
                                                    entry
                                                        ?.payload
                                                        ?.email ||
                                                    "your email address"}
                                            </strong>
                                            .
                                        </p>

                                        {reservation.payment_status ===
                                        "Awaiting Payment" ? (
                                            <>
                                                <p className="text-center text-lg font-bold text-purple-800">
                                                    Time
                                                    remaining:{" "}
                                                    {Math.floor(
                                                        seconds /
                                                            60,
                                                    )}
                                                    :
                                                    {String(
                                                        seconds %
                                                            60,
                                                    ).padStart(
                                                        2,
                                                        "0",
                                                    )}
                                                </p>

                                                {seconds >
                                                0 ? (
                                                    <>
                                                        <p className="text-sm text-gray-600">
                                                            <strong>{reservation.payment_method} {reservation.bank_snapshot}</strong>
                                                            <span className="block whitespace-pre-line">{reservation.instructions_snapshot}</span>
                                                            Pay the exact amount to the account below and submit your reference before the timer ends.
                                                        </p>

                                                        {reservation.qr_snapshot && (
                                                            <img
                                                                src={
                                                                    reservation.qr_snapshot
                                                                }
                                                                alt="Payment QR"
                                                                className="mx-auto max-h-[520px] max-w-full rounded-xl object-contain"
                                                            />
                                                        )}

                                                        <div className="rounded-xl border border-purple-100 p-4 text-center">
                                                            <p className="font-semibold">
                                                                {
                                                                    reservation.receiving_name
                                                                }
                                                            </p>

                                                            <p>
                                                                {
                                                                    reservation.receiving_number
                                                                }
                                                            </p>

                                                            <p className="mt-3 text-3xl font-bold text-purple-800">
                                                                {peso(
                                                                    reservation.required_amount,
                                                                )}
                                                            </p>

                                                            <p className="mt-1 text-sm text-gray-500">
                                                                20%
                                                                down
                                                                payment
                                                                ·
                                                                Service
                                                                total{" "}
                                                                {peso(
                                                                    reservation.service_total,
                                                                )}
                                                            </p>
                                                        </div>

                                                        <form
                                                            onSubmit={
                                                                submit
                                                            }
                                                            className="space-y-4"
                                                        >
                                                            <Field label="Reference number from the completed payment">
                                                                <input
                                                                    className={
                                                                        input
                                                                    }
                                                                    value={
                                                                        reference
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setReference(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        )
                                                                    }
                                                                    required
                                                                    minLength={
                                                                        6
                                                                    }
                                                                    maxLength={
                                                                        100
                                                                    }
                                                                    pattern="[A-Za-z0-9-]+"
                                                                />
                                                            </Field>

                                                            <button
                                                                disabled={
                                                                    busy ||
                                                                    !seconds
                                                                }
                                                                className={`${button} w-full`}
                                                            >
                                                                {busy
                                                                    ? "Submitting…"
                                                                    : "Submit payment for verification"}
                                                            </button>
                                                        </form>
                                                    </>
                                                ) : (
                                                    <p className="rounded-xl bg-amber-50 p-4">
                                                        The
                                                        payment
                                                        window
                                                        has
                                                        ended.
                                                        Checking
                                                        the
                                                        final
                                                        reservation
                                                        status…
                                                        Do
                                                        not
                                                        send
                                                        a
                                                        new
                                                        payment.
                                                    </p>
                                                )}

                                                <p className="text-xs text-gray-500">
                                                    If no
                                                    payment
                                                    reference
                                                    is
                                                    submitted
                                                    within
                                                    15
                                                    minutes,
                                                    the
                                                    reservation
                                                    is
                                                    cancelled.
                                                    If you
                                                    paid but
                                                    could
                                                    not
                                                    submit
                                                    in
                                                    time,
                                                    contact
                                                    the
                                                    salon
                                                    and
                                                    keep
                                                    your
                                                    receipt.
                                                    Do not
                                                    pay
                                                    twice.
                                                </p>
                                            </>
                                        ) : reservation.payment_status ===
                                              "Verified" &&
                                          reservation.appointment_status ===
                                              "Approved" ? (
                                            <>
                                                <div
                                                    role="status"
                                                    className="rounded-xl bg-emerald-50 p-5 text-emerald-900"
                                                >
                                                    <p className="font-bold">
                                                        Your
                                                        appointment
                                                        is
                                                        approved.
                                                    </p>

                                                    <p className="mt-2 text-sm">
                                                        Please
                                                        arrive
                                                        on
                                                        time
                                                        for
                                                        your
                                                        scheduled
                                                        appointment
                                                        on{" "}
                                                        {formatBookingDate(
                                                            reservation.appointment_date,
                                                        )}{" "}
                                                        at{" "}
                                                        {
                                                            reservation.start_time
                                                        }
                                                        .
                                                    </p>
                                                </div>

                                                <p className="text-sm text-gray-500">
                                                    Payment
                                                    status:
                                                    Verified
                                                    ·
                                                    Appointment
                                                    status:
                                                    Approved
                                                </p>

                                                <button
                                                    type="button"
                                                    className={
                                                        button
                                                    }
                                                    onClick={() =>
                                                        newBooking()
                                                    }
                                                >
                                                    Start
                                                    another
                                                    booking
                                                </button>
                                            </>
                                        ) : reservation.payment_status ===
                                              "Verified" &&
                                          reservation.appointment_status ===
                                              "Declined" ? (
                                            <>
                                                <div
                                                    role="status"
                                                    className="rounded-xl bg-red-50 p-5 text-red-900"
                                                >
                                                    <p className="font-bold">
                                                        Your
                                                        appointment
                                                        request
                                                        was
                                                        declined.
                                                    </p>

                                                    <p className="mt-2 text-sm">
                                                        {reservation.decline_reason ||
                                                            "The selected schedule is unavailable. Please choose another date and time."}
                                                    </p>
                                                </div>

                                                {reservation.suggested_date &&
                                                    reservation.suggested_time && (
                                                        <div className="rounded-xl border border-purple-100 bg-purple-50 p-5 text-purple-900">
                                                            <p className="text-sm font-semibold">
                                                                Suggested
                                                                alternative
                                                                schedule
                                                            </p>

                                                            <p className="mt-1 text-lg font-bold">
                                                                {formatBookingDate(
                                                                    reservation.suggested_date,
                                                                )}{" "}
                                                                at{" "}
                                                                {String(
                                                                    reservation.suggested_time,
                                                                ).slice(
                                                                    0,
                                                                    5,
                                                                )}
                                                            </p>
                                                        </div>
                                                    )}

                                                <div className="flex flex-wrap gap-3">
                                                    {reservation.suggested_date &&
                                                        reservation.suggested_time && (
                                                            <button
                                                                type="button"
                                                                className={
                                                                    button
                                                                }
                                                                onClick={
                                                                    bookSuggestedSchedule
                                                                }
                                                            >
                                                                Book
                                                                suggested
                                                                schedule
                                                            </button>
                                                        )}

                                                    <button
                                                        type="button"
                                                        className="rounded-xl border border-purple-200 bg-white px-4 py-3 font-semibold text-purple-800"
                                                        onClick={() =>
                                                            newBooking(
                                                                entry?.payload ||
                                                                    {},
                                                            )
                                                        }
                                                    >
                                                        Choose
                                                        another
                                                        schedule
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <p
                                                    role="status"
                                                    className="rounded-xl bg-purple-50 p-4 text-purple-900"
                                                >
                                                    {reservation.payment_status ===
                                                    "Awaiting Verification"
                                                        ? "Your payment details were submitted. The salon will verify receipt before reviewing your appointment."
                                                        : reservation.payment_status ===
                                                            "Verified"
                                                          ? `Payment verified. Appointment status: ${reservation.appointment_status}.`
                                                          : "This reservation is closed and its slot has been released. If you sent a payment, contact the salon with your receipt."}
                                                </p>

                                                <p className="text-sm text-gray-500">
                                                    Payment
                                                    status:{" "}
                                                    {
                                                        reservation.payment_status
                                                    }
                                                </p>

                                                <button
                                                    type="button"
                                                    className={
                                                        button
                                                    }
                                                    onClick={() =>
                                                        newBooking()
                                                    }
                                                >
                                                    Start
                                                    another
                                                    booking
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )
                            ) : reviewing ? (
                                <div className="space-y-6">
                                    <div>
                                        <p className="eyebrow">
                                            BEFORE YOU CONTINUE
                                        </p>

                                        <h3 className="mt-2 text-xl font-bold text-purple-950">
                                            Please review your booking
                                        </h3>

                                        <p className="mt-2 text-sm leading-6 text-gray-600">
                                            Make sure your information and appointment details are
                                            correct before proceeding to payment.
                                        </p>
                                    </div>

                                    <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white">
                                        <div className="border-b border-purple-100 bg-purple-50 px-5 py-4">
                                            <p className="font-semibold text-purple-950">
                                                Customer information
                                            </p>
                                        </div>

                                        <div className="grid gap-4 p-5 text-sm sm:grid-cols-2">
                                            <div>
                                                <p className="text-gray-500">
                                                    Full name
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {form.customer_name}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Contact number
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {form.contact_number}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Email
                                                </p>

                                                <p className="mt-1 break-all font-semibold text-gray-900">
                                                    {form.email}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Customer type
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {form.customer_type}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Gender
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {form.gender}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white">
                                        <div className="border-b border-purple-100 bg-purple-50 px-5 py-4">
                                            <p className="font-semibold text-purple-950">
                                                Appointment details
                                            </p>
                                        </div>

                                        <div className="grid gap-4 p-5 text-sm sm:grid-cols-2">
                                            <div>
                                                <p className="text-gray-500">
                                                    Service
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {selected?.service}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Service price
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {peso(
                                                        total /
                                                            100,
                                                    )}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Appointment date
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {formatBookingDate(
                                                        form.appointment_date,
                                                    )}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Appointment time
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {availability?.start_time ||
                                                        form.appointment_time}
                                                    {availability?.end_time
                                                        ? `–${availability.end_time}`
                                                        : ""}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Required down payment
                                                </p>

                                                <p className="mt-1 font-bold text-purple-800">
                                                    {peso(
                                                        down /
                                                            100,
                                                    )}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-gray-500">
                                                    Remaining salon balance
                                                </p>

                                                <p className="mt-1 font-semibold text-gray-900">
                                                    {peso(
                                                        (total -
                                                            down) /
                                                            100,
                                                    )}
                                                </p>
                                            </div>

                                            {form.notes?.trim() && (
                                                <div className="sm:col-span-2">
                                                    <p className="text-gray-500">
                                                        Additional notes
                                                    </p>

                                                    <p className="mt-1 whitespace-pre-wrap font-semibold text-gray-900">
                                                        {form.notes}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <label className="block text-sm font-semibold text-purple-950">Down payment method
                                        <select className="mt-2 w-full rounded-xl border bg-white p-3" value={methodId} disabled={busy} onChange={e=>chooseMethod(e.target.value)}>
                                            <option value="">Choose a payment method</option>
                                            {methods.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
                                        </select>
                                        {methodError && <span role="alert">{methodError}</span>}
                                    </label>
                                    <div className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                                        <p className="font-semibold">
                                            Please check your details carefully.
                                        </p>

                                        <p className="mt-1">
                                            After you continue, your selected schedule will be
                                            temporarily reserved for 15 minutes and you will be
                                            directed to the payment step. Complete the required
                                            20% down payment and submit your payment reference within
                                            the reservation period.
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-purple-50 p-4 text-sm leading-6 text-purple-900">
                                        Your booking will be confirmed after Dahling&apos;s Escape
                                        Salon &amp; Spa verifies your payment. Please wait for the
                                        salon&apos;s confirmation after submitting your payment
                                        details.
                                    </div>

                                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                        <button
                                            type="button"
                                            disabled={
                                                busy
                                            }
                                            onClick={() => {
                                                setReviewing(
                                                    false,
                                                )
                                                setError(
                                                    "",
                                                )

                                                window.scrollTo({
                                                    top: 0,
                                                    behavior:
                                                        "smooth",
                                                })
                                            }}
                                            className="rounded-xl border border-purple-200 bg-white px-5 py-3 font-semibold text-purple-800 transition hover:bg-purple-50"
                                        >
                                            Back and edit
                                        </button>

                                        <button
                                            type="button"
                                            disabled={
                                                busy
                                            }
                                            onClick={() =>
                                                reserve()
                                            }
                                            className={
                                                button
                                            }
                                        >
                                            {busy
                                                ? "Preparing payment…"
                                                : "Confirm & continue to payment"}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <form
                                    onSubmit={
                                        reviewBooking
                                    }
                                >
                                    <fieldset
                                        disabled={
                                            busy
                                        }
                                        className="space-y-5"
                                    >
                                        <h3 className="booking-section-title">
                                            <span>
                                                01
                                            </span>{" "}
                                            A
                                            little
                                            about
                                            you
                                        </h3>

                                        <Field label="Full name">
                                            <input
                                                className={
                                                    input
                                                }
                                                placeholder="Your full name"
                                                name="customer_name"
                                                value={
                                                    form.customer_name
                                                }
                                                onChange={
                                                    change
                                                }
                                                required
                                                maxLength={
                                                    100
                                                }
                                                autoComplete="name"
                                            />
                                        </Field>

                                        <Field label="Contact number">
                                            <input
                                                className={
                                                    input
                                                }
                                                autoComplete="tel"
                                                name="contact_number"
                                                value={
                                                    form.contact_number
                                                }
                                                onChange={
                                                    change
                                                }
                                                required
                                                pattern="09[0-9]{9}"
                                                type="tel"
                                                placeholder="09XXXXXXXXX"
                                            />
                                        </Field>

                                        <Field label="Email address">
                                            <input
                                                className={
                                                    input
                                                }
                                                placeholder="you@example.com"
                                                autoComplete="email"
                                                name="email"
                                                value={
                                                    form.email
                                                }
                                                onChange={
                                                    change
                                                }
                                                type="email"
                                                required
                                                maxLength={
                                                    100
                                                }
                                            />

                                            <p className="mt-2 text-xs leading-relaxed text-gray-500">
                                                We
                                                will
                                                use
                                                this
                                                email
                                                to
                                                send
                                                your
                                                appointment
                                                approval
                                                or
                                                decline
                                                update.
                                            </p>
                                        </Field>

                                        <div className="grid gap-4 md:grid-cols-2">
                                            <Field label="Gender (optional)">
                                                <select
                                                    className={
                                                        input
                                                    }
                                                    name="gender"
                                                    value={
                                                        form.gender
                                                    }
                                                    onChange={
                                                        change
                                                    }
                                                >
                                                    <option>
                                                        Prefer
                                                        not
                                                        to
                                                        say
                                                    </option>

                                                    <option>
                                                        Female
                                                    </option>

                                                    <option>
                                                        Male
                                                    </option>

                                                    <option value="Non-binary">Non-binary</option>
                                                    <option value="Self-described">Another gender identity</option>
                                                </select>
                                            </Field>

                                            <Field label="LGBTQIA+ community identification (optional)">
                                                <select
                                                    className={input}
                                                    name="lgbtqia_community"
                                                    value={form.lgbtqia_community || ""}
                                                    onChange={change}
                                                >
                                                    <option value="">Not recorded / Skip</option>
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                    <option value="Prefer not to say">Prefer not to say</option>
                                                </select>
                                                <p className="mt-2 text-xs text-gray-500">
                                                    Optional self-identification for aggregate Gender and Development reporting.
                                                    This does not affect booking or salon services. Choose Skip if you do not wish to disclose.
                                                </p>
                                            </Field>

                                            <Field label="Customer type">
                                                <select
                                                    className={
                                                        input
                                                    }
                                                    name="customer_type"
                                                    value={
                                                        form.customer_type
                                                    }
                                                    onChange={
                                                        change
                                                    }
                                                >
                                                    {[
                                                        "Regular",
                                                        "Student",
                                                        "Senior Citizen",
                                                        "PWD",
                                                    ].map(
                                                        (
                                                            type,
                                                        ) => (
                                                            <option
                                                                key={
                                                                    type
                                                                }
                                                            >
                                                                {
                                                                    type
                                                                }
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </Field>
                                        </div>

                                        <h3 className="booking-section-title">
                                            <span>
                                                02
                                            </span>{" "}
                                            Your
                                            moment
                                            of
                                            care
                                        </h3>

                                        <Field label="Service">
                                            <select
                                                required
                                                className={
                                                    input
                                                }
                                                name="service_id"
                                                value={
                                                    form.service_id
                                                }
                                                onChange={
                                                    change
                                                }
                                            >
                                                <option value="">
                                                    Select
                                                    a
                                                    service
                                                </option>

                                                {serviceGroups(services).map(group => (
                                                    <optgroup key={group.key} label={group.name}>
                                                        {group.services.map(service => (
                                                            <option key={service.service_id} value={service.service_id}>
                                                                {service.service} · {service.duration_minutes || 60} min · {peso(service.price)}
                                                            </option>
                                                        ))}
                                                    </optgroup>
                                                ))}
                                            </select>
                                        </Field>

                                        <div className="grid gap-4 md:grid-cols-2">
                                            <Field label="Appointment date">
                                                <input
                                                    type="date"
                                                    required
                                                    min={
                                                        today
                                                    }
                                                    className={
                                                        input
                                                    }
                                                    name="appointment_date"
                                                    value={
                                                        form.appointment_date
                                                    }
                                                    onChange={
                                                        change
                                                    }
                                                />
                                            </Field>

                                            <Field label="Start time">
                                                <input
                                                    type="time"
                                                    required
                                                    className={
                                                        input
                                                    }
                                                    name="appointment_time"
                                                    value={
                                                        form.appointment_time
                                                    }
                                                    onChange={
                                                        change
                                                    }
                                                />
                                            </Field>
                                        </div>

                                        <p className="text-xs text-gray-500">
                                            Times
                                            use
                                            Philippine
                                            time.
                                            Choose
                                            a slot
                                            more
                                            than
                                            15
                                            minutes
                                            from
                                            now.
                                        </p>

                                        {checking && (
                                            <p role="status">
                                                Checking
                                                availability…
                                            </p>
                                        )}

                                        {availability?.key ===
                                            availabilityKey && (
                                            <p
                                                role="status"
                                                className={`rounded-xl p-4 text-sm ${
                                                    validAvailability
                                                        ? "bg-emerald-50 text-emerald-800"
                                                        : "bg-amber-50 text-amber-800"
                                                }`}
                                            >
                                                {validAvailability ? (
                                                    <>
                                                        Available:{" "}
                                                        {
                                                            availability.start_time
                                                        }
                                                        –
                                                        {
                                                            availability.end_time
                                                        }
                                                        {" · "}

                                                        {Number(
                                                            availability.qualified_staff_count ??
                                                                availability.available_count,
                                                        )}{" "}
                                                        qualified
                                                        staff{" "}

                                                        {Number(
                                                            availability.qualified_staff_count ??
                                                                availability.available_count,
                                                        ) ===
                                                        1
                                                            ? "member"
                                                            : "members"}{" "}
                                                        available

                                                        {availability.daily_limit_configured && (
                                                            <>
                                                                {" · "}

                                                                {Number(
                                                                    availability.daily_remaining,
                                                                )}{" "}
                                                                daily
                                                                client{" "}

                                                                {Number(
                                                                    availability.daily_remaining,
                                                                ) ===
                                                                1
                                                                    ? "slot"
                                                                    : "slots"}{" "}
                                                                remaining
                                                            </>
                                                        )}
                                                    </>
                                                ) : availability?.daily_limit_configured &&
                                                  Number(
                                                      availability.daily_remaining,
                                                  ) ===
                                                      0 ? (
                                                    "The owner's daily client limit has been reached. Choose another date."
                                                ) : (
                                                    "Slot unavailable. Choose another time."
                                                )}
                                            </p>
                                        )}

                                        {selected && (
                                            <p className="rounded-xl bg-purple-50 p-4 text-purple-800">
                                                Required
                                                down
                                                payment
                                                (20%):{" "}
                                                <strong>
                                                    {peso(
                                                        down /
                                                            100,
                                                    )}
                                                </strong>

                                                <br />

                                                Estimated
                                                salon
                                                balance:{" "}
                                                {peso(
                                                    (total -
                                                        down) /
                                                        100,
                                                )}
                                            </p>
                                        )}

                                        <Field label="Additional notes">
                                            <textarea
                                                className={
                                                    input
                                                }
                                                placeholder="Anything you’d like us to know before your visit?"
                                                name="notes"
                                                value={
                                                    form.notes
                                                }
                                                onChange={
                                                    change
                                                }
                                                maxLength={
                                                    4000
                                                }
                                                rows={
                                                    3
                                                }
                                            />
                                        </Field>

                                        <label className="flex items-start gap-3 rounded-xl border border-purple-100 bg-purple-50/60 p-4 text-sm leading-relaxed text-gray-700">
                                            <input
                                                type="checkbox"
                                                name="privacy_consent"
                                                checked={
                                                    form.privacy_consent
                                                }
                                                onChange={
                                                    change
                                                }
                                                required
                                                className="mt-1 h-4 w-4 shrink-0 accent-purple-700"
                                            />

                                            <span>
                                                <strong>
                                                    Data
                                                    Privacy
                                                    Consent.
                                                </strong>{" "}
                                                I
                                                confirm
                                                that
                                                the
                                                information
                                                I
                                                provided
                                                is
                                                accurate
                                                and I
                                                consent
                                                to
                                                Dahling’s
                                                Escape
                                                Salon
                                                &
                                                Spa
                                                collecting
                                                and
                                                using
                                                my
                                                name,
                                                contact
                                                number,
                                                email
                                                address,
                                                selected
                                                service,
                                                appointment
                                                details,
                                                and
                                                payment-reference
                                                information
                                                for
                                                booking,
                                                payment
                                                verification,
                                                appointment
                                                updates,
                                                and
                                                salon
                                                recordkeeping.
                                            </span>
                                        </label>

                                        <p className="text-xs leading-relaxed text-gray-500">
                                            Your
                                            information
                                            will be
                                            used
                                            for
                                            salon
                                            booking
                                            and
                                            related
                                            customer
                                            communication.
                                            Passwords,
                                            PINs,
                                            OTPs,
                                            and
                                            electronic-wallet
                                            credentials
                                            are
                                            not
                                            requested
                                            by
                                            this
                                            booking
                                            form.
                                        </p>

                                        <button
                                            className={`${button} w-full`}
                                            disabled={
                                                busy ||
                                                checking ||
                                                !validAvailability ||
                                                !total ||
                                                !form.privacy_consent
                                            }
                                        >
                                            Review booking
                                        </button>
                                    </fieldset>
                                </form>
                            )}
                        </section>
                    </div>

                    <aside className="booking-sidebar">
                        <div className="booking-summary">
                            <BrandMark />

                            <p className="eyebrow">
                                A LITTLE
                                CARE, A
                                LITTLE
                                CLARITY
                            </p>

                            <h2>
                                Your
                                escape,
                                <br />

                                <em>
                                    made
                                    simple.
                                </em>
                            </h2>

                            <div className="booking-explainer">
                                <span>
                                    <LuCalendarDays />
                                </span>

                                <div>
                                    <h3>
                                        Choose
                                        your
                                        moment
                                    </h3>

                                    <p>
                                        Pick
                                        your
                                        service
                                        and a
                                        time
                                        that
                                        works
                                        for
                                        you.
                                        We’ll
                                        check
                                        staff
                                        availability.
                                    </p>
                                </div>
                            </div>

                            <div className="booking-explainer">
                                <span>
                                    <LuCreditCard />
                                </span>

                                <div>
                                    <h3>
                                        Save
                                        your
                                        spot
                                    </h3>

                                    <p>
                                        Pay a
                                        20%
                                        deposit
                                        via
                                        your selected method
                                        and
                                        submit
                                        your
                                        reference
                                        within
                                        15
                                        minutes.
                                    </p>
                                </div>
                            </div>

                            <div className="booking-explainer">
                                <span>
                                    <LuShieldCheck />
                                </span>

                                <div>
                                    <h3>
                                        Leave
                                        the
                                        rest
                                        to
                                        us
                                    </h3>

                                    <p>
                                        Our
                                        team
                                        will
                                        verify
                                        your
                                        payment
                                        and
                                        review
                                        your
                                        appointment.
                                    </p>
                                </div>
                            </div>

                            <div className="booking-summary-footer">
                                <LuClock />

                                <span>
                                    8:00
                                    AM –
                                    7:00
                                    PM

                                    <br />

                                    <small>
                                        All
                                        appointments
                                        use
                                        Philippine
                                        time.
                                    </small>
                                </span>
                            </div>
                        </div>

                        <div className="booking-assistance">
                            <LuHeart />

                            <h3>
                                A little
                                help?
                            </h3>

                            <p>
                                We’re
                                here to
                                help you
                                plan the
                                right
                                visit.
                            </p>

                            <a href="tel:09695619380">
                                <LuPhone />{" "}
                                0969
                                561
                                9380
                            </a>
                        </div>
                    </aside>
                </div>
            </main>

            <Footer />
        </div>
    )
}
