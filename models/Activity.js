// models/Activity.js
// Syllabus Unit IV: MongoDB and Mongoose (Schema definition, Data Types)

const mongoose = require('mongoose');

// Define Schema for Curriculum Activities
const activitySchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Activity title is required'],
        trim: true
    },
    category: {
        type: String,
        enum: ['Lecture', 'Lab Session', 'Seminar', 'Workshop', 'Co-Curricular', 'Other'],
        default: 'Lecture'
    },
    date: {
        type: String, // 'YYYY-MM-DD'
        required: [true, 'Activity date is required']
    },
    description: {
        type: String,
        required: [true, 'Activity description is required'],
        trim: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Activity = mongoose.model('Activity', activitySchema);

module.exports = Activity;
