// Shared category management for services and inventory.
// Keep category text (used by existing reports/POS) and update it atomically.
const definitions = Object.freeze({
  service: { table: "service_categories", items: "services", id: "service_id", count: "service_count", label: "services" },
  inventory: { table: "inventory_categories", items: "inventory", id: "id", count: "product_count", label: "products" },
});

function problem(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function categoryName(value) {
  if (typeof value !== "string") throw problem("Enter a category name.");
  const name = value.normalize("NFKC").trim().replace(/\s+/gu, " ");
  if (!name || name.length > 100 || !/[\p{L}\p{N}]/u.test(name)) {
    throw problem("Enter a category name of 1–100 characters containing letters or numbers.");
  }
  return name;
}

function categoryKey(value) {
  return String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

// Damerau-style distance (one adjacent transposition counts as one edit).
function editDistance(left, right) {
  const a = Array.from(left), b = Array.from(right);
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function checkCategoryName(name, rows, excludeId = 0) {
  const key = categoryKey(name);
  const others = rows.filter(row => Number(row.category_id) !== Number(excludeId));
  const duplicate = others.find(row => categoryKey(row.name) === key);
  if (duplicate) throw problem(`Category "${duplicate.name}" already exists. Select or edit the existing category.`, 409);
  const near = others.find(row => {
    const existing = categoryKey(row.name);
    const length = Math.max(existing.length, key.length);
    // Detect common typing errors, not broad semantic similarity.
    const threshold = length >= 10 ? 2 : length >= 3 ? 1 : 0;
    return threshold > 0 && editDistance(existing, key) <= threshold;
  });
  if (near) throw problem(`"${name}" is too similar to "${near.name}". Check the spelling or choose a more distinct category name.`, 409);
}

function positiveId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw problem("Invalid category.");
  return id;
}

// All category changes AND item assignments take the same lock. A real write
// gives concurrent transactions a conflict even on optimistic MySQL-compatible DBs.
async function lockCategories(connection, kind) {
  const [result] = await connection.query(
    "UPDATE category_write_locks SET revision = revision + 1 WHERE category_kind = ?", [kind]);
  if (result.affectedRows !== 1) throw new Error("Category migration has not been applied.");
}

async function resolveCategory(connection, kind, value) {
  const { table } = definitions[kind];
  const name = String(value ?? "").trim();
  if (!name || name.length > 100) throw problem("Select an existing category.");
  const [rows] = await connection.query(
    `SELECT name FROM ${table} WHERE name = ? FOR UPDATE`, [name]);
  if (rows.length !== 1) throw problem("That category no longer exists. Refresh and select an existing category.", 409);
  return rows[0].name;
}

function itemCategory(alias = "", kind = "inventory") {
  const expression = `COALESCE(NULLIF(TRIM(${alias}category), ''), 'Uncategorized')`;
  return kind === "service" ? `CONVERT(${expression} USING utf8mb4) COLLATE utf8mb4_unicode_ci` : expression;
}

async function withTransaction(db, kind, task) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await lockCategories(connection, kind);
    const result = await task(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

function sendError(res, error) {
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "This category already exists." });
  }
  if (error.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error("Category operation failed:", error);
  res.status(500).json({ error: "Unable to manage categories. Check the category migration and try again." });
}

function registerCategoryRoutes(router, db, kind) {
  const { table, items, id, count, label } = definitions[kind];
  router.get("/categories", async (req, res) => {
    try {
      const [rows] = await db.query(`
        SELECT c.category_id, c.name, COUNT(i.${id}) AS ${count}
        FROM ${table} c
        LEFT JOIN ${items} i ON ${itemCategory("i.", kind)} = c.name
        GROUP BY c.category_id, c.name
        ORDER BY c.name
      `);
      res.json(rows);
    } catch (error) { sendError(res, error); }
  });

  router.post("/categories", async (req, res) => {
    try {
      const name = categoryName(req.body?.name);
      const result = await withTransaction(db, kind, async connection => {
        const [rows] = await connection.query(`SELECT category_id, name FROM ${table} FOR UPDATE`);
        checkCategoryName(name, rows);
        const [insert] = await connection.query(`INSERT INTO ${table} (name) VALUES (?)`, [name]);
        return { category_id: insert.insertId, name, message: "Category added successfully." };
      });
      res.status(201).json(result);
    } catch (error) { sendError(res, error); }
  });

  router.put("/categories/:id", async (req, res) => {
    try {
      const categoryId = positiveId(req.params.id);
      const name = categoryName(req.body?.name);
      const result = await withTransaction(db, kind, async connection => {
        const [rows] = await connection.query(`SELECT category_id, name FROM ${table} FOR UPDATE`);
        const existing = rows.find(row => Number(row.category_id) === categoryId);
        if (!existing) throw problem("Category not found.", 404);
        if (existing.name === name) return { category_id: categoryId, name, message: "Category unchanged." };
        checkCategoryName(name, rows, categoryId);
        await connection.query(`UPDATE ${table} SET name = ? WHERE category_id = ?`, [name, categoryId]);
        await connection.query(`UPDATE ${items} SET category = ? WHERE ${itemCategory("", kind)} = ?`, [name, existing.name]);
        return { category_id: categoryId, name, message: "Category updated successfully." };
      });
      res.json(result);
    } catch (error) { sendError(res, error); }
  });

  router.delete("/categories/:id", async (req, res) => {
    try {
      const categoryId = positiveId(req.params.id);
      const replacementId = req.body?.replacement_id == null ? null : positiveId(req.body.replacement_id);
      if (replacementId === categoryId) throw problem("Choose a different replacement category.");
      const result = await withTransaction(db, kind, async connection => {
        const [rows] = await connection.query(`SELECT category_id, name FROM ${table} FOR UPDATE`);
        const existing = rows.find(row => Number(row.category_id) === categoryId);
        if (!existing) throw problem("Category not found.", 404);
        const replacement = replacementId == null ? null : rows.find(row => Number(row.category_id) === replacementId);
        if (replacementId != null && !replacement) throw problem("Replacement category no longer exists.", 409);
        const [linked] = await connection.query(`SELECT ${id} FROM ${items} WHERE ${itemCategory("", kind)} = ? FOR UPDATE`, [existing.name]);
        if (linked.length > 0 && !replacement) {
          throw problem(`Select another category to move the linked ${label} to before deleting.`, 409);
        }
        let moved = 0;
        if (replacement) {
          const [updated] = await connection.query(`UPDATE ${items} SET category = ? WHERE ${itemCategory("", kind)} = ?`, [replacement.name, existing.name]);
          moved = updated.affectedRows;
        }
        await connection.query(`DELETE FROM ${table} WHERE category_id = ?`, [categoryId]);
        return { message: "Category deleted successfully.", moved };
      });
      res.json(result);
    } catch (error) { sendError(res, error); }
  });
}

module.exports = { registerCategoryRoutes, lockCategories, resolveCategory, withTransaction, categoryName, categoryKey, checkCategoryName, editDistance };
