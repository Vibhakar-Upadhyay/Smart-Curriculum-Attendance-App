// routes/reportRoutes.js
// Syllabus Unit II: Express Routing
// Syllabus Unit IV: MongoDB aggregation & statistics calculation

const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Activity = require('../models/Activity');

// @route   GET /api/reports/dashboard
// @desc    Get live dashboard metric counts directly from database
router.get('/dashboard', async (req, res) => {
    try {
        const totalStudents = await Student.countDocuments();
        const totalAttendance = await Attendance.countDocuments();
        const totalActivities = await Activity.countDocuments();

        const totalPresent = await Attendance.countDocuments({ status: 'Present' });
        const totalAbsent = await Attendance.countDocuments({ status: 'Absent' });

        // Overall Attendance Percentage Calculation (Formula from Prompt)
        // Percentage = (Total Present / Total Conducted) * 100
        const overallPercentage = totalAttendance > 0
            ? ((totalPresent / totalAttendance) * 100).toFixed(2)
            : '0.00';

        // Unique conducted dates
        const distinctDates = await Attendance.distinct('date');

        res.status(200).json({
            success: true,
            data: {
                totalStudents,
                totalAttendance,
                totalActivities,
                totalPresent,
                totalAbsent,
                totalClassesConducted: distinctDates.length,
                overallPercentage: `${overallPercentage}%`
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error generating dashboard data', error: error.message });
    }
});

// @route   GET /api/reports/student-summary
// @desc    Get student-wise attendance summary report with calculated percentages
router.get('/student-summary', async (req, res) => {
    try {
        const students = await Student.find().sort({ rollNo: 1 });
        const attendanceRecords = await Attendance.find();

        // Calculate summary student-wise
        const report = students.map(student => {
            const studentRecords = attendanceRecords.filter(
                rec => rec.student.toString() === student._id.toString()
            );

            const presentCount = studentRecords.filter(r => r.status === 'Present').length;
            const absentCount = studentRecords.filter(r => r.status === 'Absent').length;
            const totalConducted = presentCount + absentCount;

            const percentage = totalConducted > 0
                ? ((presentCount / totalConducted) * 100).toFixed(2)
                : '0.00';

            return {
                studentId: student._id,
                name: student.name,
                rollNo: student.rollNo,
                classSection: student.classSection,
                totalConducted,
                presentCount,
                absentCount,
                percentage: parseFloat(percentage),
                status: parseFloat(percentage) >= 75 ? 'Satisfactory' : 'Low (<75%)'
            };
        });

        res.status(200).json({ success: true, count: report.length, data: report });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error generating student reports', error: error.message });
    }
});

module.exports = router;
