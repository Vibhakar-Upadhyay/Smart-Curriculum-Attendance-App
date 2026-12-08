// routes/studentPortalRoutes.js
// Dedicated read-only API for authenticated Students: exposes ONLY their own attendance & their batch classes

const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Activity = require('../models/Activity');
const { getOrCreateSettings } = require('../utils/auth');

// @route   GET /api/student-portal/overview
// @desc    Get logged-in student's own attendance stats, history, and scheduled/completed classes
router.get('/overview', async (req, res) => {
    try {
        if (!req.user || !req.user.studentRef) {
            return res.status(404).json({
                success: false,
                message: 'No student profile is linked to this account.'
            });
        }

        const [student, settings] = await Promise.all([
            Student.findById(req.user.studentRef).lean(),
            getOrCreateSettings()
        ]);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student profile not found.'
            });
        }

        const [attendance, classes] = await Promise.all([
            Attendance.find({ student: student._id }).sort({ date: -1 }).lean(),
            Activity.find({
                classSection: { $in: [student.classSection, 'All Classes', ''] }
            }).sort({ date: -1, createdAt: -1 }).lean()
        ]);

        const presentCount = attendance.filter(r => r.status === 'Present').length;
        const absentCount = attendance.filter(r => r.status === 'Absent').length;
        const totalConducted = presentCount + absentCount;
        const threshold = settings.attendanceThreshold || 75;
        const percentage = totalConducted > 0
            ? parseFloat(((presentCount / totalConducted) * 100).toFixed(2))
            : 0;

        res.status(200).json({
            success: true,
            data: {
                student,
                institute: {
                    instituteName: settings.instituteName,
                    departmentName: settings.departmentName,
                    academicSession: settings.academicSession,
                    attendanceThreshold: threshold
                },
                stats: {
                    totalConducted,
                    presentCount,
                    absentCount,
                    percentage,
                    threshold,
                    eligible: totalConducted === 0 || percentage >= threshold
                },
                attendance,
                classes
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to load student portal data',
            error: error.message
        });
    }
});

module.exports = router;
