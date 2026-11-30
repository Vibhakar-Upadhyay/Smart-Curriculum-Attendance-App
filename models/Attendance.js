// models/Attendance.js
// Syllabus Unit IV: MongoDB and Mongoose (Schema, Reference, Compound Index)

const mongoose = require('mongoose');

// Define Schema for Attendance
const attendanceSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student', // Student collection ke sath logical relationship (Unit IV)
        required: [true, 'Student reference is required']
    },
    date: {
        type: String, // Stored as 'YYYY-MM-DD' for simple date comparison
        required: [true, 'Attendance date is required']
    },
    status: {
        type: String,
        enum: ['Present', 'Absent'], // Strictly allowed values
        required: [true, 'Attendance status (Present/Absent) is required']
    },
    remarks: {
        type: String,
        trim: true,
        default: ''
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Prevent duplicate attendance for the SAME student on the SAME date (Compound Unique Index)
attendanceSchema.index({ student: 1, date: 1 }, { unique: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;
