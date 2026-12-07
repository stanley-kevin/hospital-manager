require('dotenv').config();
const bcrypt = require('bcryptjs');
const { eq, sql } = require('drizzle-orm');
const pool = require('../config/db');
const { db, schema } = require('./drizzle');

const INITIAL_DOCTORS = [
    {
        name: 'Dr. Aarav Mehta',
        specialty: 'Cardiology',
        designation: 'Senior Interventional Cardiologist',
        location: 'Block A, 2nd Floor',
        experience: '14+ years',
        availability: 'Mon–Sat',
        rating: '4.9',
        isAvailable: true,
        bio: 'Specializes in preventive cardiology, echocardiography, and coronary care.',
        initials: 'AM',
        email: 'aarav.mehta@hospital.com',
        phone: '+91 98765 11001',
        availabilityStatus: 'Available',
    },
    {
        name: 'Dr. Priya Nair',
        specialty: 'General Medicine',
        designation: 'Consultant Physician',
        location: 'Block B, Ground Floor',
        experience: '10+ years',
        availability: 'Mon–Fri',
        rating: '4.8',
        isAvailable: true,
        bio: 'Focuses on internal medicine, diabetes management, and infectious diseases.',
        initials: 'PN',
        email: 'priya.nair@hospital.com',
        phone: '+91 98765 11002',
        availabilityStatus: 'Available',
    },
    {
        name: 'Dr. Vikram Rao',
        specialty: 'Orthopedics',
        designation: 'Orthopedic & Joint Surgeon',
        location: 'Block C, 1st Floor',
        experience: '12+ years',
        availability: 'Tue–Sat',
        rating: '4.7',
        isAvailable: true,
        bio: 'Expert in sports injuries, fracture care, and arthroscopic procedures.',
        initials: 'VR',
        email: 'vikram.rao@hospital.com',
        phone: '+91 98765 11003',
        availabilityStatus: 'Available',
    },
    {
        name: 'Dr. Sneha Kulkarni',
        specialty: 'Dermatology',
        designation: 'Consultant Dermatologist',
        location: 'Block A, 1st Floor',
        experience: '8+ years',
        availability: 'Mon–Fri',
        rating: '4.8',
        isAvailable: true,
        bio: 'Clinical dermatology, allergy care, and skin therapeutics.',
        initials: 'SK',
        email: 'sneha.kulkarni@hospital.com',
        phone: '+91 98765 11004',
        availabilityStatus: 'Available',
    },
];

const INITIAL_CATALOG = [
    {
        name: 'Amoxicillin 500mg Capsules',
        genericName: 'Amoxicillin',
        category: 'prescription_medicine',
        subCategory: 'Antibiotic',
        strength: '500mg',
        dosageForm: 'Capsule',
        manufacturer: 'Cipla Ltd',
        price: '145.00',
        stockQuantity: 120,
        requiresPrescription: true,
        isActive: true,
        description: 'Broad-spectrum penicillin antibiotic. Dispensed only with valid pharmacist-verified prescription.',
        imageUrl: '/assets/pharmacy/rx-capsule.jpg',
    },
    {
        name: 'Atorvastatin 20mg Tablets',
        genericName: 'Atorvastatin',
        category: 'prescription_medicine',
        subCategory: 'Cardiovascular',
        strength: '20mg',
        dosageForm: 'Tablet',
        manufacturer: 'Sun Pharma',
        price: '180.00',
        stockQuantity: 95,
        requiresPrescription: true,
        isActive: true,
        description: 'Lipid-lowering statin medication. Requires valid prescription.',
        imageUrl: '/assets/pharmacy/rx-tablet.svg',
    },
    {
        name: 'Metformin 500mg SR Tablets',
        genericName: 'Metformin Hydrochloride',
        category: 'prescription_medicine',
        subCategory: 'Diabetes Care',
        strength: '500mg',
        dosageForm: 'Tablet',
        manufacturer: 'USV Pvt Ltd',
        price: '92.00',
        stockQuantity: 160,
        requiresPrescription: true,
        isActive: true,
        description: 'Sustained-release oral antidiabetic medication. Requires valid prescription.',
        imageUrl: '/assets/pharmacy/rx-tablet.svg',
    },
    {
        name: 'Azithromycin 500mg Tablets',
        genericName: 'Azithromycin',
        category: 'prescription_medicine',
        subCategory: 'Antibiotic',
        strength: '500mg',
        dosageForm: 'Tablet',
        manufacturer: 'Alembic Pharma',
        price: '118.00',
        stockQuantity: 80,
        requiresPrescription: true,
        isActive: true,
        description: 'Macrolide antibiotic. Dispensed strictly against verified prescription.',
        imageUrl: '/assets/pharmacy/rx-tablet.svg',
    },
    {
        name: 'Pantoprazole 40mg Tablets',
        genericName: 'Pantoprazole',
        category: 'prescription_medicine',
        subCategory: 'Gastrointestinal',
        strength: '40mg',
        dosageForm: 'Tablet',
        manufacturer: 'Alkem Labs',
        price: '110.00',
        stockQuantity: 140,
        requiresPrescription: true,
        isActive: true,
        description: 'Proton pump inhibitor for acid reflux and gastritis. Requires valid prescription.',
        imageUrl: '/assets/pharmacy/rx-tablet.svg',
    },
    {
        name: 'Amlodipine 5mg Tablets',
        genericName: 'Amlodipine Besylate',
        category: 'prescription_medicine',
        subCategory: 'Cardiovascular',
        strength: '5mg',
        dosageForm: 'Tablet',
        manufacturer: 'Pfizer India',
        price: '85.00',
        stockQuantity: 150,
        requiresPrescription: true,
        isActive: true,
        description: 'Calcium channel blocker for hypertension management. Requires valid prescription.',
        imageUrl: '/assets/pharmacy/rx-tablet.svg',
    },
    {
        name: 'Absorbent Surgical Cotton Roll (100g)',
        genericName: 'Surgical Cotton',
        category: 'healthcare_essential',
        subCategory: 'Wound Care',
        strength: '100g',
        dosageForm: 'Roll',
        manufacturer: 'MedPlus Essentials',
        price: '65.00',
        stockQuantity: 200,
        requiresPrescription: false,
        isActive: true,
        description: '100% pure bleached absorbent cotton wool for wound cleaning and first aid.',
        imageUrl: '/assets/pharmacy/otc-cotton.jpg',
    },
    {
        name: 'Sterile Gauze Swabs (Pack of 10)',
        genericName: 'Sterile Cotton Gauze',
        category: 'healthcare_essential',
        subCategory: 'Wound Care',
        strength: '10cm x 10cm',
        dosageForm: 'Swab Pack',
        manufacturer: 'Johnson & Johnson',
        price: '95.00',
        stockQuantity: 180,
        requiresPrescription: false,
        isActive: true,
        description: 'Individually packed sterile gauze pads for dressing minor wounds.',
        imageUrl: '/assets/pharmacy/otc-gauze.svg',
    },
    {
        name: 'Elastic Crepe Bandage (10cm x 4m)',
        genericName: 'Cotton Crepe Bandage',
        category: 'healthcare_essential',
        subCategory: 'Bandages & Support',
        strength: '10cm x 4m',
        dosageForm: 'Roll',
        manufacturer: '3M Health Care',
        price: '135.00',
        stockQuantity: 140,
        requiresPrescription: false,
        isActive: true,
        description: 'Breathable stretch bandage for sprains, strains, and joint support.',
        imageUrl: '/assets/pharmacy/otc-bandage.jpg',
    },
    {
        name: 'Hypoallergenic Micropore Medical Tape',
        genericName: 'Surgical Adhesive Tape',
        category: 'healthcare_essential',
        subCategory: 'Bandages & Support',
        strength: '2.5cm x 9m',
        dosageForm: 'Tape Roll',
        manufacturer: '3M Health Care',
        price: '110.00',
        stockQuantity: 160,
        requiresPrescription: false,
        isActive: true,
        description: 'Gentle skin-friendly paper surgical tape for securing dressings.',
        imageUrl: '/assets/pharmacy/otc-tape.jpg',
    },
    {
        name: 'Comprehensive Home First-Aid Kit',
        genericName: 'First-Aid Supplies',
        category: 'healthcare_essential',
        subCategory: 'First-Aid',
        strength: '32-Piece',
        dosageForm: 'Kit',
        manufacturer: 'Apollo Life',
        price: '499.00',
        stockQuantity: 60,
        requiresPrescription: false,
        isActive: true,
        description: 'Compact first-aid kit with antiseptic wipes, bandages, scissors, and dressings.',
        imageUrl: '/assets/pharmacy/otc-firstaid.jpg',
    },
    {
        name: 'Nitrile Disposable Examination Gloves (Box of 50)',
        genericName: 'Nitrile Gloves',
        category: 'healthcare_essential',
        subCategory: 'Protective Gear',
        strength: 'Medium',
        dosageForm: 'Gloves Box',
        manufacturer: 'Kimberly-Clark',
        price: '380.00',
        stockQuantity: 90,
        requiresPrescription: false,
        isActive: true,
        description: 'Powder-free, latex-free disposable medical examination gloves.',
        imageUrl: '/assets/pharmacy/otc-gloves.svg',
    },
    {
        name: 'Digital Clinical Thermometer',
        genericName: 'Digital Thermometer',
        category: 'healthcare_essential',
        subCategory: 'Monitoring Devices',
        strength: 'Standard',
        dosageForm: 'Device',
        manufacturer: 'Omron Healthcare',
        price: '295.00',
        stockQuantity: 75,
        requiresPrescription: false,
        isActive: true,
        description: 'Fast-read digital thermometer with fever alarm and memory recall.',
        imageUrl: '/assets/pharmacy/otc-thermometer.jpg',
    },
    {
        name: 'Antiseptic Liquid Solution (250ml)',
        genericName: 'Chloroxylenol Solution',
        category: 'healthcare_essential',
        subCategory: 'First-Aid',
        strength: '250ml',
        dosageForm: 'Liquid',
        manufacturer: 'Dettol Health',
        price: '125.00',
        stockQuantity: 130,
        requiresPrescription: false,
        isActive: true,
        description: 'Topical antiseptic liquid for first-aid wound cleansing.',
        imageUrl: '/assets/pharmacy/otc-antiseptic.svg',
    },
];

async function runSeed() {
    await pool.connectDB();

    // 1. Ensure default licensed pharmacist
    const existingPharmacists = await db.select({ id: schema.pharmacists.id }).from(schema.pharmacists);
    if (existingPharmacists.length === 0) {
        const email = process.env.PHARMACIST_EMAIL || 'pharmacist@hospital.com';
        const password = process.env.PHARMACIST_PASSWORD || 'Pharma@123';
        const licenseNumber = process.env.PHARMACIST_LICENSE || 'IN-PHARM-2026-0041';
        const passwordHash = await bcrypt.hash(password, 10);

        await db.insert(schema.pharmacists).values({
            name: 'Dr. Ananya Verma (Chief Pharmacist)',
            email: email.toLowerCase(),
            passwordHash,
            licenseNumber,
            qualification: 'M.Pharm, Registered Pharmacist (State Pharmacy Council)',
            isActive: true,
        });
        console.log(`✅ Seeded default pharmacist: ${email}`);
    }

    // 2. Ensure doctors if empty
    const existingDoctors = await db.select({ id: schema.doctors.id }).from(schema.doctors);
    if (existingDoctors.length === 0) {
        await db.insert(schema.doctors).values(INITIAL_DOCTORS);
        console.log(`✅ Seeded ${INITIAL_DOCTORS.length} doctors`);
    }

    // 3. Upsert catalog items & ensure images are up to date
    for (const item of INITIAL_CATALOG) {
        const found = await db
            .select({ id: schema.medicinesCatalog.id })
            .from(schema.medicinesCatalog)
            .where(eq(schema.medicinesCatalog.name, item.name))
            .limit(1);

        if (found.length === 0) {
            await db.insert(schema.medicinesCatalog).values(item);
        } else {
            await db
                .update(schema.medicinesCatalog)
                .set({ imageUrl: item.imageUrl, updatedAt: new Date() })
                .where(eq(schema.medicinesCatalog.id, found[0].id));
        }
    }

    const [{ count: docCount }] = await db
        .select({ count: sql`COUNT(*)::int` })
        .from(schema.doctors);
    const [{ count: pharmCount }] = await db
        .select({ count: sql`COUNT(*)::int` })
        .from(schema.pharmacists);
    const [{ count: medCount }] = await db
        .select({ count: sql`COUNT(*)::int` })
        .from(schema.medicinesCatalog);

    console.log(`📊 Neon DB Summary — Doctors: ${docCount}, Pharmacists: ${pharmCount}, Catalog Items: ${medCount}`);
    await pool.end();
}

runSeed().catch((err) => {
    console.error('❌ Drizzle seed failed:', err);
    process.exit(1);
});
