# InsightGlow manual payments

Extract over the matching project root. This ZIP contains replacements, not a complete application. Save your current work first. No data cleanup is included.

## Before deployment

1. Select the intended schema in TiDB. Run server/sql/payment-preflight.sql first. Check that booking_deposits.payment_method and transactions.payment accept 50 characters, booking_deposits.receiving_number accepts 30 and qr_snapshot is LONGTEXT or equivalent. Stop if columns are missing, narrower, restricted by ENUM or CHECK, or settings IDs 2–4 are already used for another purpose. Preserve the original nullability and defaults when planning any schema changes. Never send account numbers, secrets or QR data.
2. Confirm settings id 1 is the existing GCash account. Back up the database and test on a separate copy. Run server/sql/payment-methods.sql on the copy before starting the updated backend. New settings start disabled. Review each result. Do not run payment-setup.js to reset settings.
3. With dependencies installed, run from the root

    node --test server/tests/payment-methods.test.js server/tests/cart-checkout.test.js server/tests/appointment-checkout.test.js server/tests/emergency-reconciliation.test.js
    npm --prefix client run build

4. Use a staging API and database. Deploy backend before frontend. Confirm the public methods list contains only enabled names, IDs and versions. In owner Payment Settings save each tab before switching. GCash and Maya require matching QR and mobile number. Bank Transfer requires a bank name and account. Others allows one custom provider with a distinct name. Enter only public receiving instructions. Never enter PINs or passwords.
5. On staging test each method for booking, retry, deposit reference, manual review, rejection, approval, balance checkout, printed receipt and sales breakdown. Test a changed account while an existing reservation is open. Its old details should remain visible. Verify discounts, cash change, unavailable methods, offline saving and duplicate prevention. Do not use actual money. The existing booking flow takes a reference, not a screenshot. No gateway or automatic verification is added.
6. Fixed POS choices remain available independently of online reservation toggles. Custom POS and emergency choices use the enabled custom name. Open Emergency Mode online after changes to refresh it. Reconcile pending custom sales before renaming or disabling that method. Offline custom records with an obsolete label need review. Cart non-cash references are checked at checkout and shown on the immediate receipt. This patch does not add permanent POS reference storage.
7. Only after staging passes, back up production, repeat schema checks and migration, then release backend and frontend. If the rollout fails restore prior code and retain additive columns and issued reservation records. Do not revert to old unlabelled review screens while non-GCash deposits remain outstanding. Do not clear local offline queues.
