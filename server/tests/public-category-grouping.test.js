// The source archive contains client/src but not the Vite dependency tree.
// Load the pure helper exports without React or session API imports.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("public category identity uses the actual DB label, not the photo theme", async () => {
  const client = path.resolve(__dirname, "../../client/src/lib/services.js");
  const source = fs.readFileSync(client, "utf8").replace(/^import .*$/gm, "");
  const { categoriesFor, categoryFor, serviceGroups } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
  const rows = [
    { service_id: 1, category: "Hair Color" },
    { service_id: 2, category: "Hair Spa" },
    { service_id: 3, category: "Waxing & Threading" },
    { service_id: 4, category: "Other Beauty" },
  ];
  assert.equal(categoriesFor(rows).length, 4);
  assert.notEqual(categoryFor("Hair Color").key, categoryFor("Hair Spa").key);
  assert.notEqual(categoryFor("Waxing & Threading").key, categoryFor("Other Beauty").key);
  assert.equal(serviceGroups(rows).flatMap(group => group.services).length, rows.length);
  assert.equal(categoryFor("Waxing & Threading").name, "Waxing & Threading");
  const renamed = rows.map(row => row.service_id === 1 ? { ...row, category: "Hair Coloring" } : row);
  assert.ok(categoriesFor(renamed).some(category => category.name === "Hair Coloring"));
  assert.ok(!categoriesFor(renamed).some(category => category.name === "Hair Color"));
});
