const test = require("node:test")
const assert = require("node:assert/strict")
const {rankStaff, conflictReason, reserveAvailableStaff} = require("../lib/availability")
const slot = {staffId:1, appointmentDate:"2026-12-17", startTime:"13:00", endTime:"14:00"}
const team = [{staff_id:1},{staff_id:2},{staff_id:3}]
test("least booked first, then oldest last appointment ID", async () => {
    const conn = {query:async () => [[{staff_id:1, workload:2, latest:3},
        {staff_id:2, workload:1, latest:8},{staff_id:3, workload:1, latest:4}]]}
    assert.deepEqual((await rankStaff(conn,team,slot.appointmentDate)).map(m=>m.staff_id),[3,2,1])
})
for (const kind of ["appointments","walkin_staff_assignments","staff_unavailability"]) {
    test(kind+" blocks overlap but permits adjacent services", async () => {
        const conn = {query:async (sql,args) => {
            if (!sql.includes("FROM "+kind+" ")) {
                if (!sql.includes("FROM "+kind+"\n")) return [[]]
            }
            const leave = kind === "staff_unavailability"
            const end = leave ? args[1].slice(11,16) : args[2]
            const start = leave ? args[2].slice(11,16) : args[3]
            assert.match(sql, /(?:appointment_time|start_time|start_at) < \?/)
            assert.match(sql, /> \?/)
            return [start < "14:00" && end > "13:00" ? [{}] : []]
        }}
        for (const [startTime,endTime,busy] of [["12:00","13:00",false],["12:30","13:30",true],
            ["13:00","14:00",true],["13:45","15:00",true],["14:00","15:00",false]]) {
            assert.equal(await conflictReason(conn,{...slot,startTime,endTime}),
                busy ? kind === "staff_unavailability" ? "Unavailable" : "Occupied" : null)
        }
    })
}
test("a conflict appearing at final lock prevents manual assignment",async()=>{
    const conn = {query:async(sql,args)=>{
        if(sql.includes("FROM staff s")) return [[team[0]]]
        if(sql.includes("FROM appointments a") && sql.includes("FOR UPDATE")){
            assert.equal(args[4],42)
            return [[{id:43}]]
        }
        return [[]]
    }}
    const result=await reserveAvailableStaff(conn,{...slot,serviceId:2,durationMinutes:60,preferredStaffId:1,excludeAppointmentId:42})
    assert.equal(result.staff,null)
})
