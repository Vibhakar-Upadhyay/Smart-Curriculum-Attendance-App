// server.js
// Main entry point for Smart Curriculum Activity & Attendance App
// Syllabus Units: Unit I (Node core modules), Unit II (Express.js HTTP server), Unit III (Middleware), Unit IV (MongoDB/Mongoose)

const express = require('express');
const path = require('path');
require('dotenv').config();

// Local Database & Auth Utilities
const connectDB = require('./config/db');
const { ensureDefaultAdmin, getOrCreateSettings, syncMissingStudentLogins } = require('./utils/auth');
const { requireAuthMiddleware, requireRole } = require('./middleware/authMiddleware');

// Import Routes (Unit II: express.Router)
const authRoutes = require('./routes/authRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const studentRoutes = require('./routes/studentRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const activityRoutes = require('./routes/activityRoutes');
const reportRoutes = require('./routes/reportRoutes');
const studentPortalRoutes = require('./routes/studentPortalRoutes');

// Express App Initialization (Unit II)
const app = express();
const PORT = process.env.PORT || 5000;

// ---------------- MIDDLEWARE SETUP (Unit III) ---------------- //
// 1. JSON Body Parser: Parses incoming requests with JSON payloads (req.body)
app.use(express.json({ limit: '2mb' }));

// 2. URL-encoded Parser: Parses standard form submissions
app.use(express.urlencoded({ extended: false }));

// 3. Static Files Middleware: Serves HTML, CSS, client-side JS from 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// ---------------- HEALTH CHECK ROUTE ---------------- //
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Smart Curriculum Activity & Attendance API is active and running!',
        timestamp: new Date().toISOString()
    });
});

// ---------------- PUBLIC & AUTH ROUTES ---------------- //
app.use('/api/auth', authRoutes);
app.use('/api/settings', settingsRoutes);

// ---------------- PROTECTED API ROUTES (Unit II + RBAC) ---------------- //
app.use('/api/students', requireAuthMiddleware, requireRole('Admin', 'Faculty'), studentRoutes);
app.use('/api/attendance', requireAuthMiddleware, requireRole('Admin', 'Faculty'), attendanceRoutes);
app.use('/api/activities', requireAuthMiddleware, requireRole('Admin', 'Faculty'), activityRoutes);
app.use('/api/reports', requireAuthMiddleware, requireRole('Admin', 'Faculty'), reportRoutes);
app.use('/api/student-portal', requireAuthMiddleware, requireRole('Student'), studentPortalRoutes);

// ---------------- GLOBAL ERROR HANDLER (Unit II) ---------------- //
app.use((err, req, res, next) => {
    console.error('Server Error:', err.stack);
    res.status(500).json({
        success: false,
        message: 'Internal Server Error',
        error: err.message
    });
});

// ---------------- START SERVER ONLY AFTER DB HANDSHAKE ---------------- //
const startServer = async () => {
    try {
        await connectDB();
        await getOrCreateSettings();
        await ensureDefaultAdmin();
        await syncMissingStudentLogins();

        return new Promise((resolve) => {
            const server = app.listen(PORT, '0.0.0.0', () => {
                const actualPort = server.address().port;
                console.log(`🚀 Server running on http://localhost:${actualPort}`);
                resolve(server);
            });
        });
    } catch (error) {
        console.error('Server startup failed:', error);
        process.exit(1);
    }
};

const ready = startServer();

module.exports = { app, ready };
