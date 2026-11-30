// models/Student.js
// Syllabus Unit IV: MongoDB and Mongoose (Schema, Models, Validation)

const mongoose = require('mongoose');

// Define Schema for Student
const studentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Student name is required'],
        trim: true
    },
    rollNo: {
        type: String,
        required: [true, 'Roll number is required'],
        unique: true, // Duplicate roll numbers prevent karne ke liye (Unit IV)
        trim: true,
        uppercase: true
    },
    classSection: {
        type: String,
        required: [true, 'Class or Section is required'],
        trim: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Compile Schema into Mongoose Model (Unit IV)
const Student = mongoose.model('Student', studentSchema);

module.exports = Student;
