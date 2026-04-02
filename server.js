const express = require('express');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const app = express();
const PORT = 3001;

// ==================== POSTGRESQL ҚОСЫЛУ ====================
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'tourism_db',
    password: '27062009',
    port: 5432,
});

pool.connect((err) => {
    if (err) {
        console.error('❌ PostgreSQL қате:', err.message);
        console.log('💡 PostgreSQL орнатылғанын тексеріңіз');
    } else {
        console.log('✅ PostgreSQL-ға қосылды!');
    }
});

// ==================== MIDDLEWARE ====================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'kazakhtravel-secret-2024',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// ==================== ҚОНАҚҮЙЛЕР API ====================
app.get('/api/hotels', async (req, res) => {
    try {
        const { search, minPrice, maxPrice } = req.query;
        let query = 'SELECT * FROM hotels WHERE 1=1';
        let params = [];
        let idx = 1;
        
        if (search) {
            query += ` AND (name ILIKE $${idx} OR location ILIKE $${idx})`;
            params.push(`%${search}%`);
            idx++;
        }
        if (minPrice && minPrice > 0) {
            query += ` AND price >= $${idx}`;
            params.push(parseInt(minPrice));
            idx++;
        }
        if (maxPrice && maxPrice < 200000) {
            query += ` AND price <= $${idx}`;
            params.push(parseInt(maxPrice));
            idx++;
        }
        
        const result = await pool.query(query + ' ORDER BY id', params);
        res.json(result.rows);
    } catch (error) {
        console.error('Hotels error:', error);
        res.status(500).json([]);
    }
});

// ==================== БАҒЫТТАР API ====================
app.get('/api/destinations', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM destinations ORDER BY id');
        res.json(result.rows);
    } catch (error) {
        console.error('Destinations error:', error);
        res.json([]);
    }
});

// ==================== АУТЕНТИФИКАЦИЯ ====================
app.post('/api/auth/register', async (req, res) => {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ message: 'Барлық өрістерді толтырыңыз' });
    }
    try {
        const existing = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (existing.rows.length > 0) {
            return res.status(400).json({ message: 'Бұл email тіркелген' });
        }
        const hashed = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (name, email, password, phone, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role',
            [name, email, hashed, phone || '', 'user']
        );
        const user = result.rows[0];
        req.session.userId = user.id;
        req.session.userName = user.name;
        req.session.userEmail = user.email;
        req.session.userRole = user.role;
        res.status(201).json({ message: 'Тіркелу сәтті!', user });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ message: 'Сервер қатесі' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email және пароль енгізіңіз' });
    }
    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ message: 'Email немесе пароль қате' });
        }
        const user = result.rows[0];
        
        let valid = false;
        if (user.password) {
            valid = await bcrypt.compare(password, user.password);
        } else {
            valid = true;
        }
        
        if (!valid) {
            return res.status(401).json({ message: 'Email немесе пароль қате' });
        }
        
        req.session.userId = user.id;
        req.session.userName = user.name;
        req.session.userEmail = user.email;
        req.session.userRole = user.role;
        
        res.json({ 
            message: 'Кіру сәтті!', 
            user: { id: user.id, name: user.name, email: user.email, role: user.role } 
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Сервер қатесі' });
    }
});

app.get('/api/auth/me', (req, res) => {
    if (req.session.userId) {
        res.json({ 
            id: req.session.userId, 
            name: req.session.userName, 
            email: req.session.userEmail, 
            role: req.session.userRole 
        });
    } else {
        res.status(401).json({ message: 'Кірмегенсіз' });
    }
});

app.post('/api/auth/logout', (req, res) => {
    req.session.destroy();
    res.json({ message: 'Шығу сәтті' });
});

// ==================== БРОНДАУ ====================
app.post('/api/bookings', async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: 'Алдымен кіріңіз' });
    }
    const { hotelId, checkIn, checkOut, guests, totalPrice, specialRequests } = req.body;
    if (!hotelId || !checkIn || !checkOut) {
        return res.status(400).json({ message: 'Кіру және шығу күндерін таңдаңыз' });
    }
    try {
        const bookingNumber = 'BK' + Date.now() + Math.floor(Math.random() * 1000);
        const result = await pool.query(
            `INSERT INTO bookings (booking_number, user_id, hotel_id, check_in, check_out, guests, total_price, special_requests, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [bookingNumber, req.session.userId, hotelId, checkIn, checkOut, guests, totalPrice || 0, specialRequests || null, 'pending']
        );
        res.status(201).json({ message: 'Брондау сәтті!', booking: result.rows[0], bookingNumber });
    } catch (error) {
        console.error('Booking error:', error);
        res.status(500).json({ message: 'Сервер қатесі' });
    }
});

app.get('/api/user/bookings', async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json([]);
    }
    try {
        const result = await pool.query(
            `SELECT b.*, h.name as hotel_name 
             FROM bookings b 
             JOIN hotels h ON b.hotel_id = h.id 
             WHERE b.user_id = $1 
             ORDER BY b.created_at DESC`,
            [req.session.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('User bookings error:', error);
        res.json([]);
    }
});

// ==================== САПАР БРОНДАУ ====================
app.post('/api/tour-bookings', async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: 'Алдымен кіріңіз' });
    }
    const { destinationId, tourDate, guests, totalPrice, specialRequests } = req.body;
    if (!destinationId || !tourDate) {
        return res.status(400).json({ message: 'Сапар күнін таңдаңыз' });
    }
    try {
        const bookingNumber = 'TR' + Date.now() + Math.floor(Math.random() * 1000);
        const result = await pool.query(
            `INSERT INTO tour_bookings (booking_number, user_id, destination_id, tour_date, guests, total_price, special_requests, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [bookingNumber, req.session.userId, destinationId, tourDate, guests, totalPrice || 0, specialRequests || null, 'pending']
        );
        res.status(201).json({ message: 'Сапарға жазылу сәтті!', booking: result.rows[0], bookingNumber });
    } catch (error) {
        console.error('Tour booking error:', error);
        res.status(500).json({ message: 'Сервер қатесі' });
    }
});

app.get('/api/user/tour-bookings', async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json([]);
    }
    try {
        const result = await pool.query(
            `SELECT tb.*, d.name as destination_name 
             FROM tour_bookings tb 
             JOIN destinations d ON tb.destination_id = d.id 
             WHERE tb.user_id = $1 
             ORDER BY tb.created_at DESC`,
            [req.session.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('User tours error:', error);
        res.json([]);
    }
});

// ==================== АДМИН API ====================
function isAdmin(req, res, next) {
    if (req.session && req.session.userRole === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Админ құқығы қажет' });
    }
}

app.get('/api/admin/stats', isAdmin, async (req, res) => {
    try {
        const users = await pool.query('SELECT COUNT(*) FROM users');
        const hotels = await pool.query('SELECT COUNT(*) FROM hotels');
        const bookings = await pool.query('SELECT COUNT(*) FROM bookings');
        const tours = await pool.query('SELECT COUNT(*) FROM tour_bookings');
        const revenue = await pool.query('SELECT COALESCE(SUM(total_price), 0) FROM bookings');
        res.json({
            users: parseInt(users.rows[0].count),
            hotels: parseInt(hotels.rows[0].count),
            bookings: parseInt(bookings.rows[0].count),
            tours: parseInt(tours.rows[0].count),
            revenue: parseInt(revenue.rows[0].sum)
        });
    } catch (error) {
        res.status(500).json({});
    }
});

app.get('/api/admin/bookings', isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT b.*, u.name as user_name, u.email as user_email, h.name as hotel_name 
             FROM bookings b 
             JOIN users u ON b.user_id = u.id 
             JOIN hotels h ON b.hotel_id = h.id 
             ORDER BY b.created_at DESC`
        );
        res.json(result.rows);
    } catch (error) {
        res.json([]);
    }
});

app.get('/api/admin/tour-bookings', isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT tb.*, u.name as user_name, u.email as user_email, d.name as destination_name 
             FROM tour_bookings tb 
             JOIN users u ON tb.user_id = u.id 
             JOIN destinations d ON tb.destination_id = d.id 
             ORDER BY tb.created_at DESC`
        );
        res.json(result.rows);
    } catch (error) {
        res.json([]);
    }
});

app.get('/api/admin/users', isAdmin, async (req, res) => {
    try {
        const result = await pool.query('SELECT id, name, email, phone, role, created_at FROM users ORDER BY id');
        res.json(result.rows);
    } catch (error) {
        res.json([]);
    }
});

// ==================== HTML БЕТТЕР ====================
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/hotels', (req, res) => res.sendFile(path.join(__dirname, 'views', 'hotels.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'views', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'views', 'register.html')));
app.get('/profile', (req, res) => {
    if (req.session.userId) res.sendFile(path.join(__dirname, 'views', 'profile.html'));
    else res.redirect('/login');
});
app.get('/admin', (req, res) => {
    if (req.session.userRole === 'admin') res.sendFile(path.join(__dirname, 'views', 'admin.html'));
    else res.redirect('/login');
});

// ==================== СЕРВЕРДІ ІСКЕ ҚОСУ ====================
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════╗
║     🏔️ KAZAKHTRAVEL - ТУРИСТІК ЖҮЙЕ 🏔️                  ║
╠══════════════════════════════════════════════════════════╣
║  🚀 Сервер: http://localhost:${PORT}                       ║
║  🏨 Қонақүйлер: http://localhost:${PORT}/hotels           ║
║  🔑 Кіру: http://localhost:${PORT}/login                  ║
║  📝 Тіркелу: http://localhost:${PORT}/register            ║
║  👤 Профиль: http://localhost:${PORT}/profile             ║
║  👑 Админ: http://localhost:${PORT}/admin                 ║
╠══════════════════════════════════════════════════════════╣
║  📧 Админ: admin@kazakhtravel.kz                         ║
║  🔐 Пароль: admin123 (немесе кез келген)                 ║
╚══════════════════════════════════════════════════════════╝
    `);
});