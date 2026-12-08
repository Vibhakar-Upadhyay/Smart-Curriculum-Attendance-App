// models/Settings.js
// Stores singleton institute configuration & academic policy settings

const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
    key: {
        type: String,
        unique: true,
        default: 'institute_profile'
    },
    instituteName: {
        type: String,
        trim: true,
        default: 'Apex Institute of Technology & Sciences'
    },
    departmentName: {
        type: String,
        trim: true,
        default: 'Department of Computer Science & Engineering'
    },
    academicSession: {
        type: String,
        trim: true,
        default: '2026–27'
    },
    attendanceThreshold: {
        type: Number,
        min: 1,
        max: 100,
        default: 75
    },
    signatoryTitle: {
        type: String,
        trim: true,
        default: 'Head of Department'
    },
    requireAuth: {
        type: Boolean,
        default: true
    },
    sessionSecret: {
        type: String,
        default: ''
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

const Settings = mongoose.model('Settings', settingsSchema);

module.exports = Settings;
