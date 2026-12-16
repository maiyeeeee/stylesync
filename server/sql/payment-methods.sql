-- Run only on the intended backed-up schema. Check columns first (see guide).
ALTER TABLE booking_payment_settings ADD COLUMN IF NOT EXISTS method_label VARCHAR(50) NULL;
ALTER TABLE booking_payment_settings ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100) NULL;
ALTER TABLE booking_payment_settings ADD COLUMN IF NOT EXISTS instructions VARCHAR(500) NULL;
ALTER TABLE booking_deposits ADD COLUMN IF NOT EXISTS bank_snapshot VARCHAR(100) NULL;
ALTER TABLE booking_deposits ADD COLUMN IF NOT EXISTS instructions_snapshot VARCHAR(500) NULL;
INSERT INTO booking_payment_settings (id,receiving_name,receiving_number,qr_data,enabled,method_label)
VALUES (2,'','','',0,'Maya'),(3,'','','',0,'Bank Transfer'),(4,'','','',0,NULL)
ON DUPLICATE KEY UPDATE id = id;
SELECT id,method_label,enabled,version FROM booking_payment_settings ORDER BY id;
