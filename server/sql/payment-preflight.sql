SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT
FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND
((TABLE_NAME='booking_deposits' AND COLUMN_NAME IN ('payment_method','receiving_number','qr_snapshot','bank_snapshot','instructions_snapshot'))
OR (TABLE_NAME='transactions' AND COLUMN_NAME='payment')
OR TABLE_NAME='booking_payment_settings')
ORDER BY TABLE_NAME,ORDINAL_POSITION;
SELECT id, enabled, version FROM booking_payment_settings ORDER BY id;
