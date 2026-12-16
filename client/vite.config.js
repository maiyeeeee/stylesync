import { readFileSync, writeFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { createHash } from "node:crypto"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath, URL } from "node:url"

function emergencyPrecache() {
    let outDir
    return {
        name: "emergency-precache",
        apply: "build",
        configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
        closeBundle() {
            const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
                .filter(entry => entry.isFile())
                .map(entry => resolve(entry.parentPath || entry.path, entry.name))
                .filter(file => !file.endsWith("/sw.js") && !file.endsWith("\\sw.js") && !file.endsWith(".map"))
                .sort()
            const hash = createHash("sha256")
            for (const file of files) hash.update(readFileSync(file))
            const workerPath = resolve(outDir, "sw.js")
            const worker = readFileSync(workerPath, "utf8")
            hash.update(worker)
            const assets = files.map(file => "/" + file.slice(outDir.length + 1).replaceAll("\\", "/"))
                .filter(file => file !== "/index.html")
            writeFileSync(workerPath, worker.replace("__EMERGENCY_BUILD__", hash.digest("hex").slice(0, 16))
                .replace("/*__EMERGENCY_ASSETS__*/ []", JSON.stringify(assets)))
        },
    }
}

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
        proxy: {
            "/api": "http://127.0.0.1:5000",
            "/uploads": "http://127.0.0.1:5000",
        },
    },
    plugins: [react(), tailwindcss(), emergencyPrecache()],
})
