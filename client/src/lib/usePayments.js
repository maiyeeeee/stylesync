import { useEffect, useState } from "react"
import { API_URL } from "./sessionApi"
const key = "insightglow-custom-payment"
export function usePayments() {
    const [other,setOther] = useState(() => {
        try { return localStorage.getItem(key) } catch { return null }
    })
    useEffect(() => {
        const c = new AbortController()
        fetch(API_URL+"/booking-payments/methods",{cache:"no-store",signal:c.signal})
            .then(r=>r.ok?r.json():Promise.reject()).then(rows=>{
                const name=rows.find(m=>m.id===4)?.label || ""
                setOther(name)
                localStorage.setItem(key,name)
            }).catch(()=>{})
        return ()=>c.abort()
    },[])
    return ["Cash","GCash","Maya","Bank Transfer",other].filter(Boolean)
}
