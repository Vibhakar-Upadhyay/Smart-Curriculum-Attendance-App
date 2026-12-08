// routes/settingsRoutes.js
// Institutional profile settings, JSON data backup, sample dataset seeding, and reset controls

const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Activity = require('../models/Activity');
const User = require('../models/User');
const { getOrCreateSettings, hashPassword, ensureStudentLogin } = require('../utils/auth');
const { requireAuthMiddleware, requireAdminRole } = require('../middleware/authMiddleware');

function sanitizeSettings(doc) {
    return {
        instituteName: doc.instituteName,
        departmentName: doc.departmentName,
        academicSession: doc.academicSession,
        attendanceThreshold: doc.attendanceThreshold,
        signatoryTitle: doc.signatoryTitle,
        requireAuth: doc.requireAuth,
        updatedAt: doc.updatedAt
    };
}

// @route   GET /api/settings/public
// @desc    Public branding info for header and sign-in screen
router.get('/public', async (req, res) => {
    try {
        const settings = await getOrCreateSettings();
        res.status(200).json({ success: true, data: sanitizeSettings(settings) });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load institute settings', error: error.message });
    }
});

// @route   GET /api/settings
// @desc    Get full institutional configuration
router.get('/', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const settings = await getOrCreateSettings();
        res.status(200).json({ success: true, data: sanitizeSettings(settings) });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load settings', error: error.message });
    }
});

// @route   PUT /api/settings
// @desc    Update institute branding, attendance threshold, or portal lock
router.put('/', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const settings = await getOrCreateSettings();
        const {
            instituteName,
            departmentName,
            academicSession,
            attendanceThreshold,
            signatoryTitle,
            requireAuth
        } = req.body;

        if (instituteName !== undefined && instituteName.trim()) {
            settings.instituteName = instituteName.trim();
        }
        if (departmentName !== undefined && departmentName.trim()) {
            settings.departmentName = departmentName.trim();
        }
        if (academicSession !== undefined && academicSession.trim()) {
            settings.academicSession = academicSession.trim();
        }
        if (signatoryTitle !== undefined && signatoryTitle.trim()) {
            settings.signatoryTitle = signatoryTitle.trim();
        }
        if (attendanceThreshold !== undefined) {
            const num = Number(attendanceThreshold);
            if (Number.isNaN(num) || num < 1 || num > 100) {
                return res.status(400).json({
                    success: false,
                    message: 'Attendance threshold must be between 1 and 100'
                });
            }
            settings.attendanceThreshold = num;
        }
        if (typeof requireAuth === 'boolean') {
            settings.requireAuth = requireAuth;
        }

        settings.updatedAt = new Date();
        await settings.save();

        res.status(200).json({
            success: true,
            message: 'Institute settings updated successfully',
            data: sanitizeSettings(settings)
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update settings', error: error.message });
    }
});

// @route   GET /api/settings/backup
// @desc    Export complete database snapshot as JSON
router.get('/backup', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const [settings, students, attendance, activities] = await Promise.all([
            getOrCreateSettings(),
            Student.find().sort({ rollNo: 1 }).lean(),
            Attendance.find().sort({ date: -1 }).lean(),
            Activity.find().sort({ date: -1 }).lean()
        ]);

        const snapshot = {
            exportedAt: new Date().toISOString(),
            institute: sanitizeSettings(settings),
            counts: {
                students: students.length,
                attendance: attendance.length,
                activities: activities.length
            },
            students,
            attendance,
            activities
        };

        res.status(200).json({ success: true, data: snapshot });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to generate backup', error: error.message });
    }
});

// @route   POST /api/settings/seed-demo
// @desc    Populate realistic institutional sample dataset for evaluation/onboarding
router.post('/seed-demo', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        const sampleStudents = [
            { rollNo: 'CSE2601', name: 'Aarav Sharma', classSection: 'B.Tech CSE - 6A', email: 'aarav.sharma@institute.edu', phone: '9876501001', guardianPhone: '9811101001', status: 'Active' },
            { rollNo: 'CSE2602', name: 'Ananya Verma', classSection: 'B.Tech CSE - 6A', email: 'ananya.verma@institute.edu', phone: '9876501002', guardianPhone: '9811101002', status: 'Active' },
            { rollNo: 'CSE2603', name: 'Rohan Kulkarni', classSection: 'B.Tech CSE - 6A', email: 'rohan.k@institute.edu', phone: '9876501003', guardianPhone: '9811101003', status: 'Active' },
            { rollNo: 'CSE2604', name: 'Priya Nair', classSection: 'B.Tech CSE - 6A', email: 'priya.nair@institute.edu', phone: '9876501004', guardianPhone: '9811101004', status: 'Active' },
            { rollNo: 'CSE2605', name: 'Kabir Mehta', classSection: 'B.Tech CSE - 6A', email: 'kabir.mehta@institute.edu', phone: '9876501005', guardianPhone: '9811101005', status: 'Active' },
            { rollNo: 'CSE2606', name: 'Sneha Iyer', classSection: 'B.Tech CSE - 6A', email: 'sneha.iyer@institute.edu', phone: '9876501006', guardianPhone: '9811101006', status: 'Active' },
            { rollNo: 'CSE2651', name: 'Vikramaditya Rao', classSection: 'B.Tech CSE - 6B', email: 'vikram.rao@institute.edu', phone: '9876502001', guardianPhone: '9811102001', status: 'Active' },
            { rollNo: 'CSE2652', name: 'Ishita Banerjee', classSection: 'B.Tech CSE - 6B', email: 'ishita.b@institute.edu', phone: '9876502002', guardianPhone: '9811102002', status: 'Active' },
            { rollNo: 'CSE2653', name: 'Siddharth Joshi', classSection: 'B.Tech CSE - 6B', email: 'siddharth.j@institute.edu', phone: '9876502003', guardianPhone: '9811102003', status: 'Active' },
            { rollNo: 'CSE2654', name: 'Meera Deshmukh', classSection: 'B.Tech CSE - 6B', email: 'meera.d@institute.edu', phone: '9876502004', guardianPhone: '9811102004', status: 'Active' }
        ];

        let addedStudents = 0;
        const studentDocs = [];
        for (const item of sampleStudents) {
            let doc = await Student.findOne({ rollNo: item.rollNo });
            if (!doc) {
                doc = await Student.create(item);
                addedStudents++;
            }
            await ensureStudentLogin(doc);
            studentDocs.push(doc);
        }

        // Ensure a sample Faculty login exists for role demonstration
        const facultyExists = await User.exists({ role: 'Faculty' });
        if (!facultyExists) {
            await User.create({
                username: 'faculty',
                fullName: 'Prof. R. K. Malhotra',
                role: 'Faculty',
                designation: 'Assistant Professor',
                passwordHash: hashPassword('faculty123'),
                isDefaultPassword: true
            });
        }

        // Generate 6 recent weekdays of attendance ending today
        const dates = [];
        const cursor = new Date();
        while (dates.length < 6) {
            const day = cursor.getDay();
            if (day !== 0) {
                const y = cursor.getFullYear();
                const m = String(cursor.getMonth() + 1).padStart(2, '0');
                const d = String(cursor.getDate()).padStart(2, '0');
                dates.unshift(`${y}-${m}-${d}`);
            }
            cursor.setDate(cursor.getDate() - 1);
        }

        // Deterministic attendance pattern so some students are >=75% and 3 are <75% for alerts
        const absentPatterns = {
            CSE2601: [0],
            CSE2602: [],
            CSE2603: [0, 2, 4],       // 50% (Defaulter)
            CSE2604: [1],
            CSE2605: [1, 3, 5],       // 50% (Defaulter)
            CSE2606: [],
            CSE2651: [2],
            CSE2652: [],
            CSE2653: [0, 1, 3, 4],    // 33.3% (Defaulter)
            CSE2654: [5]
        };

        const ops = [];
        dates.forEach((dateStr, dateIdx) => {
            studentDocs.forEach(st => {
                const absents = absentPatterns[st.rollNo] || [];
                const status = absents.includes(dateIdx) ? 'Absent' : 'Present';
                ops.push({
                    updateOne: {
                        filter: { student: st._id, date: dateStr },
                        update: {
                            $setOnInsert: {
                                student: st._id,
                                date: dateStr,
                                status,
                                remarks: status === 'Absent' ? 'Uninformed absence' : ''
                            }
                        },
                        upsert: true
                    }
                });
            });
        });

        if (ops.length > 0) {
            await Attendance.bulkWrite(ops);
        }

        const sampleActivities = [
            {
                title: 'REST API Architecture & Express Router Patterns',
                category: 'Lecture',
                date: dates[5],
                classSection: 'B.Tech CSE - 6A',
                instructor: 'Prof. R. K. Malhotra',
                duration: '1 Hr',
                status: 'Completed',
                description: 'Modular routing, controller separation, HTTP status semantics, and validation middleware.'
            },
            {
                title: 'MongoDB Indexing & Aggregation Workshop',
                category: 'Lab Session',
                date: dates[4],
                classSection: 'B.Tech CSE - 6B',
                instructor: 'Dr. S. Kulkarni',
                duration: '2 Hrs',
                status: 'Completed',
                description: 'Hands-on compound unique indexes, schema validation, and populate queries in Mongoose.'
            },
            {
                title: 'Full-Stack Security & Session Hardening Seminar',
                category: 'Seminar',
                date: dates[3],
                classSection: 'All Classes',
                instructor: 'Industry Guest Speaker',
                duration: '1.5 Hrs',
                status: 'Completed',
                description: 'Password hashing with scrypt, HMAC cookie signing, and XSS prevention in DOM rendering.'
            },
            {
                title: 'Mid-Term Practical Evaluation & Code Review',
                category: 'Assessment',
                date: dates[2],
                classSection: 'B.Tech CSE - 6A',
                instructor: 'Prof. R. K. Malhotra',
                duration: '2 Hrs',
                status: 'Completed',
                description: 'Live CRUD verification and database schema walkthrough for all student project groups.'
            },
            {
                title: 'Cloud Deployment & Production Readiness Clinic',
                category: 'Workshop',
                date: dates[5],
                classSection: 'All Classes',
                instructor: 'Dept. Technical Cell',
                duration: '2 Hrs',
                status: 'Scheduled',
                description: 'Environment variables, MongoDB Atlas configuration, and automated backup routines.'
            }
        ];

        let addedActivities = 0;
        for (const act of sampleActivities) {
            const exists = await Activity.findOne({ title: act.title, date: act.date });
            if (!exists) {
                await Activity.create(act);
                addedActivities++;
            }
        }

        res.status(200).json({
            success: true,
            message: `Sample dataset ready (${addedStudents} students added, ${dates.length} days attendance synced, ${addedActivities} activities added)`
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to seed sample dataset', error: error.message });
    }
});

// @route   POST /api/settings/reset-data
// @desc    Clear students, attendance, and activities for fresh institutional rollout
router.post('/reset-data', requireAuthMiddleware, requireAdminRole, async (req, res) => {
    try {
        if (req.body.confirm !== 'RESET') {
            return res.status(400).json({ success: false, message: 'Confirmation keyword RESET is required' });
        }

        await Promise.all([
            Attendance.deleteMany({}),
            Student.deleteMany({}),
            Activity.deleteMany({}),
            User.deleteMany({ role: 'Student' })
        ]);

        res.status(200).json({
            success: true,
            message: 'All operational records cleared. System is ready for fresh data.'
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to reset data', error: error.message });
    }
});

module.exports = router;
