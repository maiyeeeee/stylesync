-- Run once on the same database used by InsightGlow BEFORE deploying the code.
-- Additive: no existing service, product, appointment, or transaction is deleted.
CREATE TABLE IF NOT EXISTS service_categories (
    category_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    PRIMARY KEY (category_id),
    UNIQUE KEY uq_service_category_name (name)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS category_write_locks (
    category_kind VARCHAR(20) NOT NULL,
    revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (category_kind)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO category_write_locks (category_kind) VALUES ('service'), ('inventory');

-- Preserve and register all existing category labels (including legacy blanks).
-- inventory_categories is already present in the existing system.
INSERT IGNORE INTO service_categories (name)
SELECT DISTINCT COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized') FROM services;

INSERT IGNORE INTO inventory_categories (name)
SELECT DISTINCT COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized') FROM inventory;

-- Verify results after executing:
SELECT category_id, name FROM service_categories ORDER BY name;
SELECT category_id, name FROM inventory_categories ORDER BY name;
SELECT category_kind FROM category_write_locks ORDER BY category_kind;
