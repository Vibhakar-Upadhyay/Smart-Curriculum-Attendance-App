// routes/authRoutes.js
// Handles role-specific authentication, password updates, and faculty/admin user management

const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const User = require('../models/User');
const {
    COOKIE_NAME,
    SESSION_TTL_MS,
    hashPassword,
    verifyPassword,
    getOrCreateSettings,
    ensureDefaultAdmin,
    signSessionToken
} = require('../utils/auth');
const {
    attachUser,
    requireAuthMiddleware,
    requireAdminRole
} = require('../middleware/authMiddleware');

function setSessionCookie(res, token) {
    const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`
    );
}

function clearSessionCookie(res) {
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    );
}

function formatUserPayload(user) {
    return {
        id: user._id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        designation: user.designation,
        studentRef: user.studentRef || null,
        isDefaultPassword: user.isDefaultPassword
    };
}

// @route   GET /api/auth/status
// @desc    Check authentication state, portal lock, and first-time credential hints
router.get('/status', async (req, res) => {
    try {
        await ensureDefaultAdmin();
        const settings = await getOrCreateSettings();
        const user = await attachUser(req);

        const [defaultAdmin, defaultFaculty, defaultStudent] = await Promise.all([
            User.findOne({ username: 'admin', role: 'Admin', isDefaultPassword: true }).select('username').lean(),
            User.findOne({ role: 'Faculty', isDefaultPassword: true }).select('username').lean(),
            User.findOne({ role: 'Student', isDefaultPassword: true }).sort({ username: 1 }).select('username').lean()
        ]);

        res.status(200).json({
            success: true,
            data: {
                authenticated: Boolean(user),
                requireAuth: settings.requireAuth,
                hasDefaultAdmin: Boolean(defaultAdmin),
                defaultFacultyUsername: defaultFaculty ? defaultFaculty.username : null,
                defaultStudentUsername: defaultStudent ? defaultStudent.username : null,
                user: user ? formatUserPayload(user) : null
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to check auth status', error: error.message });
    }
});

// @route   POST /api/auth/login
// @desc    Role-aware portal sign-in (Admin / Faculty / Student)
router.post('/login', async (req, res) => {
    try {
        await ensureDefaultAdmin();
        const { username, password, expectedRole } = req.body;

        if (!username || !password) {
            return res.status(400).json({ success: false, message: 'Username / Roll No and password are required' });
        }

        const user = await User.findOne({ username: username.trim().toLowerCase() });
        if (!user || !verifyPassword(password, user.passwordHash)) {
            return res.status(401).json({ success: false, message: 'Invalid credentials. Please check username and password.' });
        }

        if (expectedRole && ['Admin', 'Faculty', 'Student'].includes(expectedRole) && user.role !== expectedRole) {
            return res.status(403).json({
                success: false,
                message: `This account is registered as ${user.role}. Please sign in from the ${user.role} Login tab.`
            });
        }

        const token = await signSessionToken(user);
        setSessionCookie(res, token);

        res.status(200).json({
            success: true,
            message: `Welcome, ${user.fullName} (${user.role})`,
            data: formatUserPayload(user)
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Login failed', error: error.message });
    }
});

// @route   POST /api/auth/logout
// @desc    Sign out current session
router.post('/logout', (req, res) => {
    clearSessionCookie(res);
    res.status(200).json({ success: true, message: 'Signed out successfully' });
});

// @route   POST /api/auth/change-password
// @desc    Update logged-in user's own password (Admin, Faculty, or Student)
router.post('/change-password', requireAuthMiddleware, async (req, res) => {
    try {
        if (!req.user || !req.user._id) {
            return res.status(400).json({ success: false, message: 'Sign in with an account to change password' });
        }

        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Provide current password and a new password (min 6 characters)'
            });
        }

        const user = await User.findById(req.user._id);
        if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect' });
        }

        user.passwordHash = hashPassword(newPassword);
        user.isDefaultPassword = false;
        await user.save();

        res.status(200).json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update password', error: error.message });
    }
});

// @route   GET /api/auth/users
// @desc    List faculty & admin accounts (plus student account count)
router.get('/users', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const users = await User.find({ role: { $in: ['Admin', 'Faculty'] } })
            .select('-passwordHash')
            .sort({ role: 1, fullName: 1 });
        const studentAccountCount = await User.countDocuments({ role: 'Student' });
        res.status(200).json({ success: true, count: users.length, studentAccountCount, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load accounts', error: error.message });
    }
});

// @route   POST /api/auth/users
// @desc    Create a new faculty or admin account
router.post('/users', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const { username, fullName, password, role, designation } = req.body;
        if (!username || !fullName || !password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Username, full name, and password (min 6 chars) are required'
            });
        }

        const normalized = username.trim().toLowerCase();
        const existing = await User.findOne({ username: normalized });
        if (existing) {
            return res.status(400).json({ success: false, message: `Username '${normalized}' already exists` });
        }

        const user = await User.create({
            username: normalized,
            fullName: fullName.trim(),
            role: ['Admin', 'Faculty'].includes(role) ? role : 'Faculty',
            designation: designation ? designation.trim() : 'Faculty Member',
            passwordHash: hashPassword(password),
            isDefaultPassword: false
        });

        res.status(201).json({
            success: true,
            message: `Account '${user.username}' created successfully`,
            data: {
                _id: user._id,
                username: user.username,
                fullName: user.fullName,
                role: user.role,
                designation: user.designation
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to create account', error: error.message });
    }
});

// @route   DELETE /api/auth/users/:id
// @desc    Delete a faculty/admin account
router.delete('/users/:id', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid user ID' });
        }

        if (req.user._id && req.user._id.toString() === req.params.id) {
            return res.status(400).json({ success: false, message: 'You cannot delete your own active account' });
        }

        const target = await User.findById(req.params.id);
        if (!target) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }

        if (target.role === 'Admin') {
            const adminCount = await User.countDocuments({ role: 'Admin' });
            if (adminCount <= 1) {
                return res.status(400).json({ success: false, message: 'Cannot delete the last Administrator account' });
            }
        }

        await User.findByIdAndDelete(req.params.id);
        res.status(200).json({ success: true, message: 'Account deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete account', error: error.message });
    }
});

module.exports = router;
