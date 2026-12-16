const test = require("node:test");
const assert = require("node:assert/strict");
const { categoryName, categoryKey, checkCategoryName, editDistance, registerCategoryRoutes, resolveCategory, lockCategories } = require("../utils/categoryManagement");

const existing = [{ category_id: 1, name: "Hair Care" }, { category_id: 2, name: "Nail Care" }];
test("normalizes whitespace, punctuation, case and accents for duplicates", () => {
  assert.equal(categoryName("  Hair   Care "), "Hair Care");
  assert.equal(categoryKey("HÁIR-care"), "haircare");
  for (const name of ["HAIR CARE", " hair-care ", "Haircare", "Háir Care"]) {
    assert.throws(() => checkCategoryName(name, existing), /already exists/);
  }
  assert.throws(() => categoryName(" - "), /letters or numbers/);
});
test("blocks common misspellings and transpositions", () => {
  for (const name of ["Hair Catre", "Hari Care", "Hair Car", "Hair Cares", "Hiar Care"]) {
    assert.throws(() => checkCategoryName(name, existing), /too similar/);
  }
  assert.equal(editDistance("spa", "sap"), 1);
  assert.doesNotThrow(() => checkCategoryName("Massage", existing));
  assert.doesNotThrow(() => checkCategoryName("Hair Care", existing, 1));
});

function fake(kind, { used = true, failMove = false } = {}) {
  const routes = {};
  const calls = [];
  const table = kind === "service" ? "service_categories" : "inventory_categories";
  const items = kind === "service" ? "services" : "inventory";
  const connection = {
    async beginTransaction() { calls.push(["begin"]); },
    async commit() { calls.push(["commit"]); },
    async rollback() { calls.push(["rollback"]); },
    release() { calls.push(["release"]); },
    async query(sql, args) {
      sql = sql.trim().replace(/\s+/g, " ");
      calls.push([sql, args]);
      if (sql.startsWith("UPDATE category_write_locks")) return [{ affectedRows: 1 }];
      if (sql.startsWith("SELECT category_id, name")) return [existing];
      if (sql.startsWith("SELECT name FROM")) return [args[0] === "Hair Care" ? [{ name: "Hair Care" }] : []];
      if (sql.startsWith("SELECT ") && sql.includes(`FROM ${items} WHERE`)) return [used ? [{ id: 9 }] : []];
      if (sql.startsWith(`UPDATE ${items} SET category`) && failMove) throw Error("write failed");
      if (sql.startsWith(`INSERT INTO ${table}`)) return [{ insertId: 3 }];
      if (sql.startsWith("UPDATE ") || sql.startsWith("DELETE ")) return [{ affectedRows: 1 }];
      throw new Error("Unexpected query " + sql);
    }
  };
  const router = Object.fromEntries(["get", "post", "put", "delete"].map(method => [method, (path, fn) => routes[method + " " + path] = fn]));
  registerCategoryRoutes(router, { getConnection: async () => connection }, kind);
  const invoke = async (method, path, params = {}, body = {}) => {
    const res = { code: 200, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
    await routes[method + " " + path]({ params, body }, res);
    return res;
  };
  return { calls, invoke, connection };
}
for (const kind of ["service", "inventory"]) {
  test(`${kind}: rename changes category only and commits`, async () => {
    const f = fake(kind);
    const result = await f.invoke("put", "/categories/:id", { id: 1 }, { name: "Hair Treatments" });
    assert.equal(result.code, 200);
    assert.ok(f.calls.some(([sql, args]) => sql.includes("SET category = ?") && args[0] === "Hair Treatments" && args[1] === "Hair Care"));
    assert.ok(f.calls.some(([sql]) => sql === "commit"));
    assert.ok(f.calls[1][0].startsWith("UPDATE category_write_locks"));
  });
  test(`${kind}: reject delete when used without replacement`, async () => {
    const f = fake(kind);
    const result = await f.invoke("delete", "/categories/:id", { id: 1 });
    assert.equal(result.code, 409);
    assert.ok(f.calls.some(([sql]) => sql === "rollback"));
    assert.ok(!f.calls.some(([sql]) => sql.startsWith("DELETE FROM")));
  });
  test(`${kind}: safely reassign and delete only the category`, async () => {
    const f = fake(kind);
    const result = await f.invoke("delete", "/categories/:id", { id: 1 }, { replacement_id: 2 });
    assert.equal(result.code, 200);
    const move = f.calls.findIndex(([sql, args]) => sql.includes("SET category = ?") && args[0] === "Nail Care");
    const deletion = f.calls.findIndex(([sql]) => sql.startsWith("DELETE FROM"));
    assert.ok(move > 0 && deletion > move);
    assert.match(f.calls[deletion][0], /DELETE FROM (service_categories|inventory_categories)/);
    assert.equal(result.data.moved, 1);
    assert.ok(f.calls.some(([sql]) => sql === "commit"));
  });
  test(`${kind}: delete empty category and reject invalid replacement`, async () => {
    let f = fake(kind, { used: false });
    assert.equal((await f.invoke("delete", "/categories/:id", { id: 1 })).code, 200);
    f = fake(kind);
    assert.equal((await f.invoke("delete", "/categories/:id", { id: 1 }, { replacement_id: 999 })).code, 409);
    assert.ok(!f.calls.some(([sql]) => sql.startsWith("DELETE FROM")));
  });
  test(`${kind}: duplicate create is rejected at API level`, async () => {
    const f = fake(kind);
    assert.equal((await f.invoke("post", "/categories", {}, { name: "Hari care" })).code, 409);
    assert.ok(!f.calls.some(([sql]) => sql.startsWith("INSERT INTO")));
    assert.equal((await f.invoke("post", "/categories", {}, { name: "Massage" })).code, 201);
  });
  test(`${kind}: validates item category assignment`, async () => {
    const f = fake(kind);
    await lockCategories(f.connection, kind);
    assert.equal(await resolveCategory(f.connection, kind, "Hair Care"), "Hair Care");
    await assert.rejects(resolveCategory(f.connection, kind, "Hiar Care"), /no longer exists/);
  });
}
test("rolls back a failed move before deleting the category", async () => {
  const f = fake("service", { failMove: true });
  const result = await f.invoke("delete", "/categories/:id", { id: 1 }, { replacement_id: 2 });
  assert.equal(result.code, 500);
  assert.ok(f.calls.some(([sql]) => sql === "rollback"));
  assert.ok(!f.calls.some(([sql]) => sql.startsWith("DELETE FROM")));
});
