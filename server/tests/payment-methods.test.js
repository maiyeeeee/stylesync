const test=require("node:test")
const assert=require("node:assert/strict")
const {validPOS,methodLabel}=require("../lib/paymentMethods")
test("booking labels are fixed except for slot 4",()=>{
    assert.deepEqual([1,2,3,4].map(i=>methodLabel(i,"Card")),["GCash","Maya","Bank Transfer","Card"])
    for(const s of ["cash","gcash","NOT RECORDED"," ","<script>","x".repeat(41)]) assert.equal(methodLabel(4,s),null)
})
test("custom POS requires the current enabled label",async()=>{
    const pool={query:async sql=>{assert.match(sql,/enabled=1/);return [[{method_label:"Card"}]]}}
    assert.equal(await validPOS(pool,"Card"),true)
    assert.equal(await validPOS(pool,"Invented"),false)
    assert.equal(await validPOS({query:async()=>[[]]},"Card"),false)
})
