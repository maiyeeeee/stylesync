import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { API_URL } from "../lib/sessionApi"
import { LuArrowUpRight, LuPhone, LuSearch, LuSearchX, LuRefreshCw } from "react-icons/lu"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import ServiceCard from "../components/ServiceCard"
import { Button } from "../components/ui/button"
import { categoriesFor, categoryFor, useServices } from "../lib/services"

export default function Services() {
    const { services, loading, error, retry } = useServices()
    const [promotions, setPromotions] = useState([])

useEffect(() => {
    const controller = new AbortController()

    async function loadPromotions() {
        try {
            const response = await fetch(
    `${API_URL}/public/promotions`,
    { signal: controller.signal }
)

            if (!response.ok) {
                throw new Error("Unable to load promotions")
            }

            const data = await response.json()

            if (Array.isArray(data)) {
                setPromotions(data)
            }
        } catch (err) {
            if (err.name !== "AbortError") {
                console.error("Promotions loading failed:", err)
            }
        }
    }

    loadPromotions()

    return () => controller.abort()
}, [])

function promotionForService(service) {
    // Compare using the salon's local calendar date.
    const now = new Date()
    const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("-")

    const eligible = promotions.filter((promotion) => {
        const enabled = promotion.is_active == null || Number(promotion.is_active) === 1
        const startsOn = String(promotion.starts_on || "").slice(0, 10)
        const endsOn = String(promotion.ends_on || "").slice(0, 10)

        const matchingService = (
            promotion.service_ids || []
        ).some(
            (id) => Number(id) === Number(service.service_id)
        )

        return (
            enabled &&
            startsOn <= today &&
            endsOn >= today &&
            matchingService &&
            Number(promotion.percent_off) > 0
        )
    })

    // When multiple promotions apply, display the largest discount.
    eligible.sort(
        (a, b) =>
            Number(b.percent_off) - Number(a.percent_off)
    )

    return eligible[0] || null
}
    const [params, setParams] = useSearchParams()
    const [search, setSearch] = useState("")
    const selected = params.get("category") || "all"
    const categories = categoriesFor(services)
    // Old bookmarked theme links still work. New links identify the exact category.
    const legacySelection = ["hair", "nail", "spa", "face", "other"].includes(selected)
    const filtered = services.filter(
        (service) =>
            (selected === "all" || categoryFor(service.category).key === selected ||
                (legacySelection && categoryFor(service.category).legacyKey === selected)) &&
            `${service.service} ${service.category} ${service.description || ""}`
                .toLowerCase()
                .includes(search.toLowerCase()),
    )
    return (
        <div className="public-site">
            <Navbar />
            <main id="main-content" tabIndex={-1}>
                <section className="page-intro site-container">
                    <p className="eyebrow">THE SERVICE MENU</p>
                    <h1>
                        Find your <em>feel-good.</em>
                    </h1>
                    <p>
                        A fresh look, a quiet moment, or a little of both.
                        <br />
                        Choose the care that feels right for you.
                    </p>
                </section>
                <section
                    className="site-container services-section"
                    aria-label="Available services"
                >
                    <div className="service-toolbar">
                        <div className="filter-tabs" aria-label="Filter by category">
                            <button aria-pressed={selected === "all"} onClick={() => setParams({})}>
                                All services
                            </button>
                            {categories.map((category) => (
                                <button
                                    key={category.key}
                                    aria-pressed={selected === category.key}
                                    onClick={() => setParams({ category: category.key })}
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>
                        <label className="search-field">
                            <LuSearch />
                            <input
                                type="search"
                                placeholder="Find your treatment…"
                                aria-label="Search services"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                        </label>
                    </div>
                    {loading ? (
                        <div className="services-grid" role="status" aria-label="Loading services">
                            {[1, 2, 3].map((key) => (
                                <div className="service-skeleton" key={key}>
                                    <div />
                                    <span />
                                    <span />
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <div className="service-empty" role="alert">
                            <span className="empty-icon">
                                <LuRefreshCw />
                            </span>
                            <h2>A little pause in our menu</h2>
                            <p>{error}</p>
                            <div className="flex flex-wrap justify-center gap-3">
                                <Button onClick={retry}>
                                    <LuRefreshCw /> Try again
                                </Button>
                                <Button asChild variant="outline">
                                    <a href="tel:09695619380">
                                        <LuPhone /> Call the salon
                                    </a>
                                </Button>
                            </div>
                        </div>
                    ) : filtered.length ? (
                        <>
                            <p className="results-count" role="status">
                                {filtered.length}{" "}
                                {filtered.length === 1 ? "treatment" : "treatments"} for a little
                                more you
                            </p>
                            <div className="services-grid">
                                {filtered.map((service) => (
    <ServiceCard
        key={service.service_id}
        service={service}
        promotion={promotionForService(service)}
    />
))}
                            </div>
                        </>
                    ) : (
                        <div className="service-empty" role="status">
                            <span className="empty-icon">
                                <LuSearchX />
                            </span>
                            <h2>
                                {services.length
                                    ? "Let’s try something else"
                                    : "Your next visit starts here"}
                            </h2>
                            <p>
                                {services.length
                                    ? "No treatments match your search. Try another name or explore all services."
                                    : "Our online menu is being prepared. Call us to discover available treatments and plan your visit."}
                            </p>
                            {services.length ? (
                                <Button
                                    onClick={() => {
                                        setSearch("")
                                        setParams({})
                                    }}
                                >
                                    Show all services
                                </Button>
                            ) : (
                                <Button asChild>
                                    <a href="tel:09695619380">
                                        <LuPhone /> Call the salon
                                    </a>
                                </Button>
                            )}
                        </div>
                    )}
                    <div className="service-help">
                        <div>
                            <h3>Not sure where to start?</h3>
                            <p>Let’s find the right treatment for you.</p>
                        </div>
                        <a href="tel:09695619380" className="text-link">
                            Talk to our team <LuArrowUpRight />
                        </a>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    )
}
