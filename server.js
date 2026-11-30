// server.js
// Main entry point for Smart Curriculum Activity & Attendance App
// Syllabus Units: Node.js, Express.js, middleware, MongoDB/Mongoose

const express = require('express');
const path = require('path');
require('dotenv').config();

const connectDB = require('./config/db');

// Import application routes
const studentRoutes = require('./routes/studentRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const activityRoutes = require('./routes/activityRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api/students', studentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/reports', reportRoutes);

// Health check endpoint (also used by the hosting platform)
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Smart Curriculum Activity & Attendance API is active and running!',
        timestamp: new Date().toISOString()
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server Error:', err.stack || err);
    res.status(500).json({
        success: false,
        message: 'Internal Server Error',
        ...(process.env.NODE_ENV !== 'production' ? { error: err.message } : {})
    });
});

// Connect to MongoDB first, then start listening on the hosting platform's port.
const startServer = async () => {
    await connectDB();

    return app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Server running on port ${PORT}`);
    });
};

// Avoid starting a second server when this module is imported by another script.
if (require.main === module) {
    startServer().catch((error) => {
        console.error('❌ Application startup failed:', error.message);
        process.exit(1);
    });
}

module.exports = { app, startServer };
