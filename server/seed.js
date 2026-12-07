/**
 * Seed script — creates tables and populates PostgreSQL with initial data.
 * Run: npm run seed
 */
const dotenv = require('dotenv');
dotenv.config();

const pool = require('./config/db');

const doctors = [
    {
        name: 'Dr. Sarah Sharma',
        specialty: 'Cardiology',
        designation: 'Cardiologist',
        location: 'Mumbai',
        experience: '10+ years',
        availability: 'Mon–Fri',
        initials: 'SS',
        rating: 4.8,
        bio: 'Expert in cardiovascular diseases with 10+ years of clinical experience.',
        availability_status: 'Available',
        is_available: true,
    },
    {
        name: 'Dr. Rohan Kulkarni',
        specialty: 'Orthopedics',
        designation: 'Orthopedic Surgeon',
        location: 'Pune',
        experience: '8+ years',
        availability: 'Tue, Thu, Sat',
        initials: 'RK',
        rating: 4.7,
        bio: 'Specialist in joint replacement and sports injuries.',
        availability_status: 'Available',
        is_available: true,
    },
    {
        name: 'Dr. Aisha Patel',
        specialty: 'Dermatology',
        designation: 'Dermatologist',
        location: 'Chennai',
        experience: '6+ years',
        availability: 'Mon, Wed, Fri',
        initials: 'AP',
        rating: 4.6,
        bio: 'Skin care specialist with expertise in cosmetic and medical dermatology.',
        availability_status: 'Available',
        is_available: true,
    },
    {
        name: 'Dr. Meera Singh',
        specialty: 'Neurology',
        designation: 'Neurologist',
        location: 'Delhi',
        experience: '12+ years',
        availability: 'Mon, Wed, Fri',
        initials: 'MS',
        rating: 4.9,
        bio: 'Leading neurologist specialising in epilepsy and movement disorders.',
        availability_status: 'Available',
        is_available: true,
    },
    {
        name: 'Dr. Amit Kumar',
        specialty: 'Pediatrics',
        designation: 'Pediatrician',
        location: 'Bangalore',
        experience: '9+ years',
        availability: 'Mon–Fri',
        initials: 'AK',
        rating: 4.7,
        bio: 'Child health specialist dedicated to newborn and adolescent care.',
        availability_status: 'Available',
        is_available: true,
    },
    {
        name: 'Dr. Priya Nair',
        specialty: 'General Medicine',
        designation: 'General Physician',
        location: 'Hyderabad',
        experience: '7+ years',
        availability: 'Mon–Sat',
        initials: 'PN',
        rating: 4.5,
        bio: 'General physician with expertise in preventive care and chronic disease management.',
        availability_status: 'Available',
        is_available: true,
    },
];

const users = [
    {
        name: 'Admin',
        email: 'admin@hospital.com',
        password: 'Admin@123',
        role: 'admin',
        phone: '9999999999',
    },
    {
        name: 'Test User',
        email: 'user@hospital.com',
        password: 'User@123',
        role: 'user',
        phone: '9876543210',
    },
];

async function seed() {
    try {
        console.log('⏳ Connecting to PostgreSQL...');
        await pool.query('SELECT 1');
        console.log('✅ PostgreSQL connected');

        await pool.initSchema();
        console.log('📐 Tables verified / created');

        await pool.withTransaction(async (client) => {
            await client.query('TRUNCATE TABLE appointments, doctors, users RESTART IDENTITY CASCADE');
            console.log('🗑️  Cleared existing tables (appointments, doctors, users)');

            for (const u of users) {
                await client.query(
                    `INSERT INTO users (name, email, password, role, phone)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [u.name, u.email, u.password, u.role, u.phone]
                );
            }
            console.log(`👥 Seeded ${users.length} users`);
            console.log('   👑 Admin:    admin@hospital.com  /  Admin@123');
            console.log('   👤 User:     user@hospital.com   /  User@123');

            for (const d of doctors) {
                await client.query(
                    `INSERT INTO doctors
                       (name, specialty, designation, location, experience, availability,
                        initials, rating, bio, availability_status, is_available)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
                    [
                        d.name,
                        d.specialty,
                        d.designation,
                        d.location,
                        d.experience,
                        d.availability,
                        d.initials,
                        d.rating,
                        d.bio,
                        d.availability_status,
                        d.is_available,
                    ]
                );
            }
            console.log(`👨‍⚕️  Seeded ${doctors.length} doctors`);
        });

        console.log('\n✅ PostgreSQL seeded successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding error:', err.message);
        console.error(err);
        process.exit(1);
    }
}

seed();
