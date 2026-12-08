// models/User.js
// Faculty & Administrator accounts for institutional portal access

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required'],
        unique: true,
        trim: true,
        lowercase: true
    },
    fullName: {
        type: String,
        required: [true, 'Full name is required'],
        trim: true
    },
    role: {
        type: String,
        enum: ['Admin', 'Faculty', 'Student'],
        default: 'Faculty'
    },
    designation: {
        type: String,
        trim: true,
        default: 'Faculty Member'
    },
    studentRef: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        default: null
    },
    passwordHash: {
        type: String,
        required: true
    },
    isDefaultPassword: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const User = mongoose.model('User', userSchema);

module.exports = User;
