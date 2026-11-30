// config/db.js
// MongoDB connection helper. The server starts only after this succeeds.

const mongoose = require('mongoose');

const connectDB = async () => {
    const localMongoUri = 'mongodb://127.0.0.1:27017/curriculum_attendance_db';
    const mongoUri = process.env.MONGODB_URI || (
        process.env.NODE_ENV === 'production' ? '' : localMongoUri
    );

    if (!mongoUri) {
        throw new Error('MONGODB_URI environment variable is required in production.');
    }

    try {
        const conn = await mongoose.connect(mongoUri);
        console.log(`✅ MongoDB Connected Successfully: ${conn.connection.host}`);
        return conn;
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        throw error;
    }
};

module.exports = connectDB;
