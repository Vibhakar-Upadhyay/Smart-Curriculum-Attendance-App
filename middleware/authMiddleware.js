// middleware/authMiddleware.js
// Protects institutional API routes and enforces role-based access control (Admin / Faculty / Student)

const User = require('../models/User');
const {
    COOKIE_NAME,
    getOrCreateSettings,
    verifySessionToken,
    parseCookies
} = require('../utils/auth');

async function attachUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const user = await User.findById(payload.uid).select('-passwordHash');
    return user || null;
}

async function requireAuthMiddleware(req, res, next) {
    try {
        const settings = await getOrCreateSettings();
        const user = await attachUser(req);
        if (user) {
            req.user = user;
        }

        if (!settings.requireAuth) {
            if (!req.user) {
                req.user = {
                    username: 'kiosk',
                    fullName: 'Portal Kiosk',
                    role: 'Admin',
                    designation: settings.signatoryTitle
                };
            }
            return next();
        }

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required. Please sign in to continue.'
            });
        }

        next();
    } catch (error) {
        next(error);
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`
            });
        }
        next();
    };
}

function requireAdminRole(req, res, next) {
    return requireRole('Admin')(req, res, next);
}

module.exports = {
    attachUser,
    requireAuthMiddleware,
    requireRole,
    requireAdminRole
};
