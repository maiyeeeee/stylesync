import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.jsx"

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <App />
    </StrictMode>,
)

// Production assets are precached as a complete versioned build.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(error => {
        console.error("Emergency cache could not be registered:", error)
    })
}
