import { useEffect, useRef, useCallback } from "react"
import "./ConfirmModal.css"

const variants = {
    approve: ["Approve Registration?", "Approve", "positive", "✓"],
    reject: ["Reject Registration?", "Reject", "danger", "!"],
    delete: ["Confirm Deletion", "Delete", "danger", "!"],
    revoke: ["Confirm Revocation", "Revoke", "warning", "!"],
    complete: ["Mark Service as Completed?", "Mark Completed", "positive", "✓"],
    deactivate: ["Deactivate Staff?", "Deactivate", "warning", "!"],
    remove: ["Remove Unavailable Period?", "Remove", "warning", "!"],
    clear: ["Clear Synced Copies?", "Clear Synced Copies", "warning", "!"],
}

// Native dialog provides modal focus containment and makes the background inert.
// Text is inserted as textContent, never HTML.
export function useConfirm() {
    const pending = useRef(null)
    useEffect(() => () => pending.current?.(false), [])
    return useCallback((message, action) => {
        if (pending.current) return Promise.resolve(false)
        return new Promise((resolve) => {
            const [title, label, tone, symbol] = variants[action] || ["Confirm Action", "Confirm", "general", "?"]
            const previous = document.activeElement
            const dialog = document.createElement("dialog")
            dialog.className = `stylesync-confirm stylesync-confirm--${tone}`
            dialog.setAttribute("aria-label", title)
            const make = (tag, cls, text) => {
                const el = document.createElement(tag)
                el.className = cls
                if (text !== undefined) el.textContent = text
                return el
            }
            const body = make("div", "stylesync-confirm-body")
            const icon = make("div", "stylesync-confirm-icon", symbol)
            icon.setAttribute("aria-hidden", "true")
            const heading = make("h2", "stylesync-confirm-title", title)
            const description = make("p", "stylesync-confirm-description", message)
            description.id = "stylesync-confirm-description"
            dialog.setAttribute("aria-describedby", description.id)
            const actions = make("div", "stylesync-confirm-actions")
            const cancel = make("button", "stylesync-confirm-cancel", "Cancel")
            const accept = make("button", "stylesync-confirm-accept", label)
            cancel.type = accept.type = "button"
            cancel.autofocus = true
            let settled = false
            const finish = (answer) => {
                if (settled) return
                settled = true
                pending.current = null
                if (dialog.open) dialog.close()
                dialog.remove()
                if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
                resolve(answer)
            }
            pending.current = finish
            cancel.addEventListener("click", () => finish(false))
            accept.addEventListener("click", () => finish(true))
            dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(false) })
            dialog.addEventListener("close", () => finish(false))
            actions.append(cancel, accept)
            body.append(icon, heading, description, actions)
            dialog.append(body)
            document.body.append(dialog)
            try { dialog.showModal(); cancel.focus() } catch { finish(false) }
        })
    }, [])
}
