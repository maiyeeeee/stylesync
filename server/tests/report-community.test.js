const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const vm = require("node:vm")
const path = require("node:path")

function setup({ fail = false } = {}) {
  const handlers = new Map()
  const queries = []
  let released = false
  const conn = {
    async query(sql, args) {
      queries.push({sql,args})
      if (sql.startsWith("SET ")) return [[],[]]
      if (fail) throw Error("simulated query error")
      return [[{community:"Yes", total:"2", privateField:"not exported"},{community:"Not recorded",total:"1"}],[]]
    },
    release() { released = true }
  }
  const source = fs.readFileSync(path.join(__dirname,"../routes/reportRoutes.js"),"utf8")
  const router = { get(route, handler) { handlers.set(route, handler) } }
  vm.runInNewContext(source,{
    require(name) {
      if (name === "express") return { Router: () => router }
      if (name === "../db") return { promise: () => ({getConnection: async () => conn}) }
      throw Error("Unexpected dependency " + name)
    },
    module:{exports:{}}, console:{error(){}},
  })
  return {
    queries, handlers, released: () => released,
    async invoke(query) {
      let result, status = 200
      await handlers.get("/customer-demographics")({query},{
        json(value) { result = JSON.parse(JSON.stringify(value)); return this },
        status(code) { status = code; return this }
      })
      return {status,result}
    }
  }
}

for (const [query,start,end] of [
  [{period:"daily",date:"2026-12-16"},"2026-12-16","2026-12-17"],
  [{period:"weekly",week:"2026-12-16"},"2026-12-14","2026-12-21"],
  [{period:"monthly",month:"2026-12"},"2026-12-01","2027-01-01"]
]) {
  test("community reporting respects "+query.period+" period and returns aggregate counts", async () => {
    const context = setup()
    const {status,result} = await context.invoke(query)
    assert.equal(status,200)
    assert.equal(result.periodStart,start)
    assert.equal(result.periodEnd,end)
    assert.deepEqual(result.community,[{community:"Yes",total:2},{community:"Not recorded",total:1}])
    assert.equal(context.queries[1].args[0],start)
    assert.equal(context.queries[1].args[1],end)
    assert.match(context.queries[1].sql,/COUNT\(DISTINCT a\.id\)/)
    assert.match(context.queries[1].sql,/LEFT JOIN/)
    assert.match(context.queries[1].sql,/MAX\(customer_id\)/)
    assert.match(context.queries[1].sql,/lgbtqia_community/)
    assert.doesNotMatch(context.queries[1].sql,/\ba\.status\b/)
    assert.equal(context.released(),true)
    assert.equal(typeof context.handlers.get("/"),"function")
  })
}
test("a demographic query failure is isolated and releases the connection", async () => {
  const context = setup({fail:true})
  const result = await context.invoke({period:"weekly",week:"2026-12-16"})
  assert.equal(result.status,500)
  assert.equal(context.released(),true)
  assert.equal(typeof context.handlers.get("/"),"function")
})
