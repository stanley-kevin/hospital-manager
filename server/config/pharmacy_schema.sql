-- AI-Powered Prescription Verification & Medicine Ordering System
-- Additive PostgreSQL Schema (Zero destructive changes to existing tables)

-- 1. Licensed Pharmacists (Separate from general admin accounts)
CREATE TABLE IF NOT EXISTS pharmacists (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    license_number  VARCHAR(100) NOT NULL UNIQUE,
    qualification   VARCHAR(150) NOT NULL DEFAULT 'B.Pharm / Registered Pharmacist',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pharmacists_email ON pharmacists(email);

-- 2. Patient Delivery Addresses
CREATE TABLE IF NOT EXISTS patient_addresses (
    id              SERIAL PRIMARY KEY,
    patient_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label           VARCHAR(60) NOT NULL DEFAULT 'Home',
    recipient_name  VARCHAR(255) NOT NULL,
    phone           VARCHAR(50) NOT NULL,
    email           VARCHAR(255),
    address_line1   VARCHAR(255) NOT NULL,
    address_line2   VARCHAR(255),
    city            VARCHAR(120) NOT NULL,
    state           VARCHAR(120) NOT NULL,
    pincode         VARCHAR(20) NOT NULL,
    is_default      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patient_addresses_patient_id ON patient_addresses(patient_id);

-- 3. Medicines & Healthcare Essentials Catalog
CREATE TABLE IF NOT EXISTS medicines_catalog (
    id                      SERIAL PRIMARY KEY,
    name                    VARCHAR(255) NOT NULL,
    generic_name            VARCHAR(255),
    category                VARCHAR(50) NOT NULL CHECK (category IN ('prescription_medicine', 'healthcare_essential')),
    sub_category            VARCHAR(100),
    strength                VARCHAR(100),
    dosage_form             VARCHAR(100),
    manufacturer            VARCHAR(150),
    price                   NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    stock_quantity          INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    requires_prescription   BOOLEAN NOT NULL DEFAULT TRUE,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    description             TEXT,
    image_url               TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_category_rx CHECK (
        (category = 'healthcare_essential' AND requires_prescription = FALSE) OR
        (category = 'prescription_medicine' AND requires_prescription = TRUE)
    )
);

CREATE INDEX IF NOT EXISTS idx_medicines_category ON medicines_catalog(category, is_active);
CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines_catalog(name);

ALTER TABLE medicines_catalog ADD COLUMN IF NOT EXISTS image_url TEXT;

-- 4. Prescriptions
CREATE TABLE IF NOT EXISTS prescriptions (
    id                          SERIAL PRIMARY KEY,
    patient_id                  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name                   VARCHAR(255) NOT NULL,
    file_path                   TEXT NOT NULL,
    file_mime_type              VARCHAR(100) NOT NULL,
    file_size                   INTEGER NOT NULL,
    file_sha256                 VARCHAR(64) NOT NULL,
    patient_notes               TEXT,
    status                      VARCHAR(60) NOT NULL DEFAULT 'Pending Verification'
                                CHECK (status IN (
                                    'Pending Verification',
                                    'AI Screening Completed',
                                    'Requires Pharmacist Review',
                                    'Verified by Pharmacist',
                                    'Rejected',
                                    'Expired'
                                )),
    ocr_raw_text                TEXT,
    ai_extracted_data           JSONB DEFAULT '{}'::jsonb,
    ai_suspicious_flags         JSONB DEFAULT '[]'::jsonb,
    ai_screened_at              TIMESTAMPTZ,
    verified_by_pharmacist_id   INTEGER REFERENCES pharmacists(id) ON DELETE SET NULL,
    verification_notes          TEXT,
    rejection_reason            TEXT,
    clarification_requested     BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at                 TIMESTAMPTZ,
    expires_at                  DATE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
CREATE INDEX IF NOT EXISTS idx_prescriptions_sha256 ON prescriptions(file_sha256);

-- 5. Pharmacist-Approved Prescription Items
CREATE TABLE IF NOT EXISTS prescription_approved_items (
    id                          SERIAL PRIMARY KEY,
    prescription_id             INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medicine_id                 INTEGER NOT NULL REFERENCES medicines_catalog(id) ON DELETE RESTRICT,
    prescribed_name             VARCHAR(255) NOT NULL,
    strength                    VARCHAR(100),
    dosage                      VARCHAR(150),
    frequency                   VARCHAR(150),
    duration                    VARCHAR(100),
    approved_quantity           INTEGER NOT NULL CHECK (approved_quantity > 0),
    allow_generic_equivalent    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rx_approved_items_rx_id ON prescription_approved_items(prescription_id);

-- 6. Pharmacy Orders
CREATE TABLE IF NOT EXISTS pharmacy_orders (
    id                          SERIAL PRIMARY KEY,
    order_number                VARCHAR(40) NOT NULL UNIQUE,
    patient_id                  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prescription_id             INTEGER REFERENCES prescriptions(id) ON DELETE SET NULL,
    delivery_address            JSONB NOT NULL,
    subtotal                    NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    delivery_charge             NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
    total_amount                NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    payment_method              VARCHAR(60) NOT NULL DEFAULT 'razorpay',
    payment_status              VARCHAR(40) NOT NULL DEFAULT 'pending'
                                CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    payment_gateway_order_id    VARCHAR(120),
    payment_gateway_payment_id  VARCHAR(120),
    order_status                VARCHAR(50) NOT NULL DEFAULT 'Order Placed'
                                CHECK (order_status IN (
                                    'Order Placed',
                                    'Pharmacist Approved',
                                    'Preparing Order',
                                    'Dispatched',
                                    'Out for Delivery',
                                    'Delivered',
                                    'Cancelled'
                                )),
    status_history              JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pharmacy_orders_patient_id ON pharmacy_orders(patient_id);
CREATE INDEX IF NOT EXISTS idx_pharmacy_orders_status ON pharmacy_orders(order_status);

-- 7. Pharmacy Order Line Items
CREATE TABLE IF NOT EXISTS pharmacy_order_items (
    id                      SERIAL PRIMARY KEY,
    order_id                INTEGER NOT NULL REFERENCES pharmacy_orders(id) ON DELETE CASCADE,
    medicine_id             INTEGER NOT NULL REFERENCES medicines_catalog(id) ON DELETE RESTRICT,
    prescription_item_id    INTEGER REFERENCES prescription_approved_items(id) ON DELETE SET NULL,
    item_name               VARCHAR(255) NOT NULL,
    unit_price              NUMERIC(10, 2) NOT NULL,
    quantity                INTEGER NOT NULL CHECK (quantity > 0),
    line_total              NUMERIC(10, 2) NOT NULL,
    requires_prescription   BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_pharmacy_order_items_order_id ON pharmacy_order_items(order_id);

-- 8. Pharmacy & Verification Audit Logs
CREATE TABLE IF NOT EXISTS pharmacy_audit_logs (
    id          SERIAL PRIMARY KEY,
    actor_type  VARCHAR(40) NOT NULL CHECK (actor_type IN ('patient', 'pharmacist', 'admin', 'system')),
    actor_id    VARCHAR(100),
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id   INTEGER,
    metadata    JSONB DEFAULT '{}'::jsonb,
    ip_address  VARCHAR(64),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pharmacy_audit_entity ON pharmacy_audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_pharmacy_audit_created ON pharmacy_audit_logs(created_at DESC);

-- Seed Initial Catalog Items (Idempotent: only inserts if catalog is empty)
INSERT INTO medicines_catalog (name, generic_name, category, sub_category, strength, dosage_form, manufacturer, price, stock_quantity, requires_prescription, description)
SELECT * FROM (VALUES
    ('Amoxicillin 500mg Capsules', 'Amoxicillin', 'prescription_medicine', 'Antibiotic', '500mg', 'Capsule', 'Cipla Ltd', 145.00, 120, TRUE, 'Broad-spectrum penicillin antibiotic. Dispensed only with valid pharmacist-verified prescription.'),
    ('Atorvastatin 20mg Tablets', 'Atorvastatin', 'prescription_medicine', 'Cardiovascular', '20mg', 'Tablet', 'Sun Pharma', 180.00, 95, TRUE, 'Lipid-lowering statin medication. Requires valid prescription.'),
    ('Metformin 500mg SR Tablets', 'Metformin Hydrochloride', 'prescription_medicine', 'Diabetes Care', '500mg', 'Tablet', 'USV Pvt Ltd', 92.00, 160, TRUE, 'Sustained-release oral antidiabetic medication. Requires valid prescription.'),
    ('Azithromycin 500mg Tablets', 'Azithromycin', 'prescription_medicine', 'Antibiotic', '500mg', 'Tablet', 'Alembic Pharma', 118.00, 80, TRUE, 'Macrolide antibiotic. Dispensed strictly against verified prescription.'),
    ('Pantoprazole 40mg Tablets', 'Pantoprazole', 'prescription_medicine', 'Gastrointestinal', '40mg', 'Tablet', 'Alkem Labs', 110.00, 140, TRUE, 'Proton pump inhibitor for acid reflux and gastritis. Requires valid prescription.'),
    ('Amlodipine 5mg Tablets', 'Amlodipine Besylate', 'prescription_medicine', 'Cardiovascular', '5mg', 'Tablet', 'Pfizer India', 85.00, 150, TRUE, 'Calcium channel blocker for hypertension management. Requires valid prescription.'),
    ('Absorbent Surgical Cotton Roll (100g)', 'Surgical Cotton', 'healthcare_essential', 'Wound Care', '100g', 'Roll', 'MedPlus Essentials', 65.00, 200, FALSE, '100% pure bleached absorbent cotton wool for wound cleaning and first aid.'),
    ('Sterile Gauze Swabs (Pack of 10)', 'Sterile Cotton Gauze', 'healthcare_essential', 'Wound Care', '10cm x 10cm', 'Swab Pack', 'Johnson & Johnson', 95.00, 180, FALSE, 'Individually packed sterile gauze pads for dressing minor wounds.'),
    ('Elastic Crepe Bandage (10cm x 4m)', 'Cotton Crepe Bandage', 'healthcare_essential', 'Bandages & Support', '10cm x 4m', 'Roll', '3M Health Care', 135.00, 140, FALSE, 'Breathable stretch bandage for sprains, strains, and joint support.'),
    ('Hypoallergenic Micropore Medical Tape', 'Surgical Adhesive Tape', 'healthcare_essential', 'Bandages & Support', '2.5cm x 9m', 'Tape Roll', '3M Health Care', 110.00, 160, FALSE, 'Gentle skin-friendly paper surgical tape for securing dressings.'),
    ('Comprehensive Home First-Aid Kit', 'First-Aid Supplies', 'healthcare_essential', 'First-Aid', '32-Piece', 'Kit', 'Apollo Life', 499.00, 60, FALSE, 'Compact first-aid kit with antiseptic wipes, bandages, scissors, and dressings.'),
    ('Nitrile Disposable Examination Gloves (Box of 50)', 'Nitrile Gloves', 'healthcare_essential', 'Protective Gear', 'Medium', 'Gloves Box', 'Kimberly-Clark', 380.00, 90, FALSE, 'Powder-free, latex-free disposable medical examination gloves.'),
    ('Digital Clinical Thermometer', 'Digital Thermometer', 'healthcare_essential', 'Monitoring Devices', 'Standard', 'Device', 'Omron Healthcare', 295.00, 75, FALSE, 'Fast-read digital thermometer with fever alarm and memory recall.'),
    ('Antiseptic Liquid Solution (250ml)', 'Chloroxylenol Solution', 'healthcare_essential', 'First-Aid', '250ml', 'Liquid', 'Dettol Health', 125.00, 130, FALSE, 'Topical antiseptic liquid for first-aid wound cleansing.')
) AS seed(name, generic_name, category, sub_category, strength, dosage_form, manufacturer, price, stock_quantity, requires_prescription, description)
WHERE NOT EXISTS (SELECT 1 FROM medicines_catalog LIMIT 1);

-- Backfill image_url for any existing catalog items
UPDATE medicines_catalog
SET image_url = CASE
    WHEN LOWER(name) LIKE '%cotton%' THEN '/assets/pharmacy/otc-cotton.jpg'
    WHEN LOWER(name) LIKE '%gauze%' THEN '/assets/pharmacy/otc-gauze.svg'
    WHEN LOWER(name) LIKE '%bandage%' THEN '/assets/pharmacy/otc-bandage.jpg'
    WHEN LOWER(name) LIKE '%tape%' THEN '/assets/pharmacy/otc-tape.jpg'
    WHEN LOWER(name) LIKE '%first-aid%' OR LOWER(name) LIKE '%first aid%' THEN '/assets/pharmacy/otc-firstaid.jpg'
    WHEN LOWER(name) LIKE '%glove%' THEN '/assets/pharmacy/otc-gloves.svg'
    WHEN LOWER(name) LIKE '%thermometer%' THEN '/assets/pharmacy/otc-thermometer.jpg'
    WHEN LOWER(name) LIKE '%antiseptic%' THEN '/assets/pharmacy/otc-antiseptic.svg'
    WHEN LOWER(COALESCE(dosage_form, name)) LIKE '%capsule%' THEN '/assets/pharmacy/rx-capsule.jpg'
    WHEN category = 'healthcare_essential' THEN '/assets/pharmacy/otc-firstaid.jpg'
    ELSE '/assets/pharmacy/rx-tablet.svg'
END
WHERE image_url IS NULL OR image_url = '' OR image_url LIKE '/assets/pharmacy/%.svg';

