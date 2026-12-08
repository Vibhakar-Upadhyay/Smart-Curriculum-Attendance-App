// config/db.js
// Unit IV Topic: Mongoose & MongoDB Connection
// Unit I Topic: Local Modules (module.exports) & async/await

const mongoose = require('mongoose');

// Function to connect with MongoDB database asynchronously
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/curriculum_attendance_db');
        console.log(`✅ MongoDB Connected Successfully: ${conn.connection.host}`);
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        // Agar database connect na ho, toh process terminate kar dete hain
        process.exit(1);
    }
};

module.exports = connectDB;
