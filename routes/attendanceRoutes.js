// routes/attendanceRoutes.js
// Syllabus Unit II: Express Routing (express.Router)
// Syllabus Unit IV: Mongoose CRUD, Referencing (.populate), Validation

const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

// @route   GET /api/attendance
// @desc    Get all attendance records (with optional date or student filter)
router.get('/', async (req, res) => {
    try {
        const { date, studentId } = req.query;
        let query = {};

        if (date) query.date = date;
        if (studentId) query.student = studentId;

        // .populate() loads student name and rollNo from Student collection (Unit IV)
        const records = await Attendance.find(query)
            .populate('student', 'name rollNo classSection')
            .sort({ date: -1, createdAt: -1 });

        res.status(200).json({ success: true, count: records.length, data: records });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error fetching attendance', error: error.message });
    }
});

// @route   POST /api/attendance
// @desc    Mark attendance for an individual student on a specific date
router.post('/', async (req, res) => {
    try {
        const { student, date, status, remarks } = req.body;

        // Input Validation (Unit II)
        if (!student || !date || !status) {
            return res.status(400).json({ success: false, message: 'Student, Date, and Status are required' });
        }

        if (!['Present', 'Absent'].includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be either 'Present' or 'Absent'" });
        }

        // Verify student actually exists in database
        const studentExists = await Student.findById(student);
        if (!studentExists) {
            return res.status(404).json({ success: false, message: 'Selected student does not exist' });
        }

        // DUPLICATE CHECK: Prevent marking attendance twice for the same student on the same date
        const existingAttendance = await Attendance.findOne({ student, date });
        if (existingAttendance) {
            return res.status(400).json({
                success: false,
                message: `Attendance has already been marked for ${studentExists.name} (${studentExists.rollNo}) on ${date}`
            });
        }

        const newAttendance = new Attendance({
            student,
            date,
            status,
            remarks: remarks ? remarks.trim() : ''
        });

        await newAttendance.save();

        const populatedRecord = await Attendance.findById(newAttendance._id).populate('student', 'name rollNo classSection');

        res.status(201).json({
            success: true,
            message: 'Attendance recorded successfully',
            data: populatedRecord
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Attendance has already been marked for this student on this date.'
            });
        }
        res.status(500).json({ success: false, message: 'Failed to record attendance', error: error.message });
    }
});

// @route   POST /api/attendance/bulk
// @desc    Bulk mark / update attendance for a class on a date (Sheet View)
router.post('/bulk', async (req, res) => {
    try {
        const { date, records } = req.body;

        if (!date || !records || !Array.isArray(records) || records.length === 0) {
            return res.status(400).json({ success: false, message: 'Date and valid records list are required' });
        }

        const operations = records.map(item => ({
            updateOne: {
                filter: { student: item.student, date: date },
                update: {
                    $set: {
                        student: item.student,
                        date: date,
                        status: item.status || 'Present',
                        remarks: item.remarks ? item.remarks.trim() : ''
                    }
                },
                upsert: true // Creates new if not present, updates if already exists
            }
        }));

        await Attendance.bulkWrite(operations);

        res.status(200).json({
            success: true,
            message: `Attendance sheet for ${date} saved successfully (${records.length} students processed)`
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to save bulk attendance', error: error.message });
    }
});

// @route   PUT /api/attendance/:id
// @desc    Update attendance status or remarks
router.put('/:id', async (req, res) => {
    try {
        const { status, remarks } = req.body;

        if (status && !['Present', 'Absent'].includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be either 'Present' or 'Absent'" });
        }

        const updateData = {};
        if (status) updateData.status = status;
        if (remarks !== undefined) updateData.remarks = remarks.trim();

        const updated = await Attendance.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        ).populate('student', 'name rollNo classSection');

        if (!updated) {
            return res.status(404).json({ success: false, message: 'Attendance record not found' });
        }

        res.status(200).json({ success: true, message: 'Attendance updated successfully', data: updated });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update attendance', error: error.message });
    }
});

// @route   DELETE /api/attendance/:id
// @desc    Delete an attendance record
router.delete('/:id', async (req, res) => {
    try {
        const deleted = await Attendance.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Attendance record not found' });
        }

        res.status(200).json({ success: true, message: 'Attendance record deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete attendance record', error: error.message });
    }
});

module.exports = router;
