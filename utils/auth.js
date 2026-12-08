// utils/auth.js
// Pure Node.js crypto utilities for password hashing and HMAC-signed session cookies

const crypto = require('crypto');
const Settings = require('../models/Settings');
const User = require('../models/User');

const COOKIE_NAME = 'scaa_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

let cachedSecret = process.env.SESSION_SECRET || null;

/**
 * Hash a plaintext password with a random 16-byte salt using scrypt.
 */
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}

/**
 * Verify a plaintext password against a stored `salt:hash` string.
 */
function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

/**
 * Retrieve or initialize the singleton Settings document (also persists sessionSecret).
 */
async function getOrCreateSettings() {
    let settings = await Settings.findOne({ key: 'institute_profile' });
    if (!settings) {
        settings = await Settings.create({
            key: 'institute_profile',
            sessionSecret: crypto.randomBytes(32).toString('hex')
        });
    } else if (!settings.sessionSecret) {
        settings.sessionSecret = crypto.randomBytes(32).toString('hex');
        await settings.save();
    }
    if (!cachedSecret) {
        cachedSecret = settings.sessionSecret;
    }
    return settings;
}

/**
 * Ensure at least one Admin user exists on first startup.
 */
async function ensureDefaultAdmin() {
    const adminExists = await User.exists({ role: 'Admin' });
    if (!adminExists) {
        const existingUsername = await User.findOne({ username: 'admin' });
        if (!existingUsername) {
            await User.create({
                username: 'admin',
                fullName: 'Academic Administrator',
                role: 'Admin',
                designation: 'Head of Department',
                passwordHash: hashPassword('admin123'),
                isDefaultPassword: true
            });
        }
    }
}

/**
 * Provision or sync a Student login account linked to a Student document.
 * Username defaults to lowercase Roll Number; default password is the uppercase Roll Number unless customPassword is given.
 */
async function ensureStudentLogin(studentDoc, customPassword = '') {
    const username = studentDoc.rollNo.trim().toLowerCase();
    const rawPassword = customPassword && customPassword.trim().length >= 4
        ? customPassword.trim()
        : studentDoc.rollNo.trim().toUpperCase();
    const isDefault = !(customPassword && customPassword.trim().length >= 4);

    let user = await User.findOne({ studentRef: studentDoc._id });
    if (!user) {
        user = await User.findOne({ username });
    }

    if (!user) {
        user = await User.create({
            username,
            fullName: studentDoc.name,
            role: 'Student',
            designation: studentDoc.classSection,
            studentRef: studentDoc._id,
            passwordHash: hashPassword(rawPassword),
            isDefaultPassword: isDefault
        });
    } else if (user.role === 'Student') {
        user.username = username;
        user.fullName = studentDoc.name;
        user.designation = studentDoc.classSection;
        user.studentRef = studentDoc._id;
        if (customPassword && customPassword.trim().length >= 4) {
            user.passwordHash = hashPassword(customPassword.trim());
            user.isDefaultPassword = false;
        }
        await user.save();
    }
    return user;
}

/**
 * Backfill missing Student login accounts for existing students without overwriting existing accounts.
 */
async function syncMissingStudentLogins() {
    const Student = require('../models/Student');
    const [students, linkedUsers] = await Promise.all([
        Student.find().lean(),
        User.find({ role: 'Student' }).select('studentRef username').lean()
    ]);
    const linkedIds = new Set(linkedUsers.filter(u => u.studentRef).map(u => u.studentRef.toString()));
    for (const st of students) {
        if (!linkedIds.has(st._id.toString())) {
            await ensureStudentLogin(st);
        }
    }
}

async function getSessionSecret() {
    if (cachedSecret) return cachedSecret;
    const settings = await getOrCreateSettings();
    return settings.sessionSecret;
}

/**
 * Sign a session token for a user.
 */
async function signSessionToken(user) {
    const secret = await getSessionSecret();
    const payload = {
        uid: user._id.toString(),
        username: user.username,
        role: user.role,
        exp: Date.now() + SESSION_TTL_MS
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
}

/**
 * Verify a session token and return the decoded payload or null.
 */
async function verifySessionToken(token) {
    if (!token || !token.includes('.')) return null;
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;

    const secret = await getSessionSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }

    try {
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!payload.exp || Date.now() > payload.exp) return null;
        return payload;
    } catch {
        return null;
    }
}

/**
 * Parse cookies from the HTTP Cookie header without external dependencies.
 */
function parseCookies(cookieHeader) {
    const cookies = {};
    if (!cookieHeader) return cookies;
    cookieHeader.split(';').forEach(pair => {
        const idx = pair.indexOf('=');
        if (idx > -1) {
            const key = pair.slice(0, idx).trim();
            const val = pair.slice(idx + 1).trim();
            cookies[key] = decodeURIComponent(val);
        }
    });
    return cookies;
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_MS,
    hashPassword,
    verifyPassword,
    getOrCreateSettings,
    ensureDefaultAdmin,
    ensureStudentLogin,
    syncMissingStudentLogins,
    signSessionToken,
    verifySessionToken,
    parseCookies
};
