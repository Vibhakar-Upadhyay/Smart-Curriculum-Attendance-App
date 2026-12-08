// routes/reportRoutes.js
// Syllabus Unit II: Express Routing
// Syllabus Unit IV: MongoDB aggregation & statistics calculation

const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Activity = require('../models/Activity');
const { getOrCreateSettings } = require('../utils/auth');

/**
 * Helper to compute per-student summary rows from students & attendance arrays.
 */
function buildStudentSummary(students, attendanceRecords, threshold) {
    const byStudent = new Map();
    for (const rec of attendanceRecords) {
        const key = rec.student.toString();
        if (!byStudent.has(key)) {
            byStudent.set(key, { present: 0, absent: 0 });
        }
        const entry = byStudent.get(key);
        if (rec.status === 'Present') entry.present++;
        else if (rec.status === 'Absent') entry.absent++;
    }

    return students.map(student => {
        const counts = byStudent.get(student._id.toString()) || { present: 0, absent: 0 };
        const presentCount = counts.present;
        const absentCount = counts.absent;
        const totalConducted = presentCount + absentCount;
        const percentage = totalConducted > 0
            ? parseFloat(((presentCount / totalConducted) * 100).toFixed(2))
            : 0;

        const isSatisfactory = totalConducted === 0 || percentage >= threshold;

        return {
            studentId: student._id,
            name: student.name,
            rollNo: student.rollNo,
            classSection: student.classSection,
            email: student.email || '',
            phone: student.phone || '',
            guardianPhone: student.guardianPhone || '',
            studentStatus: student.status || 'Active',
            totalConducted,
            presentCount,
            absentCount,
            percentage,
            threshold,
            status: totalConducted === 0
                ? 'No Records'
                : (isSatisfactory ? 'Satisfactory' : `Low (<${threshold}%)`)
        };
    });
}

// @route   GET /api/reports/dashboard
// @desc    Get live dashboard metrics, daily trends, class breakdown, and at-risk watchlist
router.get('/dashboard', async (req, res) => {
    try {
        const [students, attendanceRecords, totalActivities, settings] = await Promise.all([
            Student.find().sort({ rollNo: 1 }).lean(),
            Attendance.find().lean(),
            Activity.countDocuments(),
            getOrCreateSettings()
        ]);

        const threshold = settings.attendanceThreshold || 75;
        const totalStudents = students.length;
        const totalAttendance = attendanceRecords.length;

        let totalPresent = 0;
        let totalAbsent = 0;
        const dateMap = new Map();

        for (const rec of attendanceRecords) {
            if (rec.status === 'Present') totalPresent++;
            else if (rec.status === 'Absent') totalAbsent++;

            if (!dateMap.has(rec.date)) {
                dateMap.set(rec.date, { date: rec.date, present: 0, absent: 0 });
            }
            const dEntry = dateMap.get(rec.date);
            if (rec.status === 'Present') dEntry.present++;
            else dEntry.absent++;
        }

        const overallPercentage = totalAttendance > 0
            ? ((totalPresent / totalAttendance) * 100).toFixed(2)
            : '0.00';

        // Daily trend (last 14 conducted dates sorted chronologically)
        const dailyTrend = Array.from(dateMap.values())
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-14)
            .map(d => {
                const total = d.present + d.absent;
                return {
                    date: d.date,
                    present: d.present,
                    absent: d.absent,
                    total,
                    percentage: total > 0 ? parseFloat(((d.present / total) * 100).toFixed(1)) : 0
                };
            });

        // Student summary & defaulter watchlist
        const summary = buildStudentSummary(students, attendanceRecords, threshold);
        const defaulters = summary
            .filter(s => s.totalConducted > 0 && s.percentage < threshold && s.studentStatus === 'Active')
            .sort((a, b) => a.percentage - b.percentage);

        // Class-wise breakdown
        const classMap = new Map();
        for (const row of summary) {
            const cls = row.classSection || 'Unassigned';
            if (!classMap.has(cls)) {
                classMap.set(cls, { classSection: cls, studentCount: 0, present: 0, absent: 0, total: 0 });
            }
            const c = classMap.get(cls);
            c.studentCount++;
            c.present += row.presentCount;
            c.absent += row.absentCount;
            c.total += row.totalConducted;
        }
        const classBreakdown = Array.from(classMap.values())
            .map(c => ({
                ...c,
                percentage: c.total > 0 ? parseFloat(((c.present / c.total) * 100).toFixed(1)) : 0
            }))
            .sort((a, b) => a.classSection.localeCompare(b.classSection));

        res.status(200).json({
            success: true,
            data: {
                totalStudents,
                totalAttendance,
                totalActivities,
                totalPresent,
                totalAbsent,
                totalClassesConducted: dateMap.size,
                overallPercentage: `${overallPercentage}%`,
                overallPercentageNum: parseFloat(overallPercentage),
                threshold,
                defaulterCount: defaulters.length,
                defaulters: defaulters.slice(0, 8),
                dailyTrend,
                classBreakdown
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error generating dashboard data', error: error.message });
    }
});

// @route   GET /api/reports/student-summary
// @desc    Get student-wise attendance summary report (supports classSection & eligibility filters)
router.get('/student-summary', async (req, res) => {
    try {
        const { classSection, eligibility } = req.query;
        const studentQuery = {};
        if (classSection && classSection !== 'All') {
            studentQuery.classSection = classSection;
        }

        const [students, attendanceRecords, settings] = await Promise.all([
            Student.find(studentQuery).sort({ classSection: 1, rollNo: 1 }).lean(),
            Attendance.find().lean(),
            getOrCreateSettings()
        ]);

        const threshold = settings.attendanceThreshold || 75;
        let report = buildStudentSummary(students, attendanceRecords, threshold);

        if (eligibility === 'satisfactory') {
            report = report.filter(r => r.totalConducted > 0 && r.percentage >= threshold);
        } else if (eligibility === 'low') {
            report = report.filter(r => r.totalConducted > 0 && r.percentage < threshold);
        }

        res.status(200).json({
            success: true,
            threshold,
            count: report.length,
            data: report
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error generating student reports', error: error.message });
    }
});

module.exports = router;
