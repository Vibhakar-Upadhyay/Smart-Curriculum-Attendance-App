// routes/studentRoutes.js
// Syllabus Unit II: Express Routing (express.Router, GET, POST, PUT, DELETE, Status codes)
// Syllabus Unit IV: Mongoose CRUD operations (find, save, findByIdAndUpdate, findByIdAndDelete)

const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { getOrCreateSettings, ensureStudentLogin } = require('../utils/auth');
const { requireAdminRole } = require('../middleware/authMiddleware');

function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

// @route   GET /api/students
// @desc    Get all students (with optional search, classSection, and status filters)
router.get('/', async (req, res) => {
    try {
        const { search, classSection, status } = req.query;
        const query = {};

        if (search) {
            const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            query.$or = [
                { name: { $regex: escaped, $options: 'i' } },
                { rollNo: { $regex: escaped, $options: 'i' } },
                { classSection: { $regex: escaped, $options: 'i' } }
            ];
        }

        if (classSection && classSection !== 'All') {
            query.classSection = classSection;
        }

        if (status && ['Active', 'Inactive'].includes(status)) {
            query.status = status;
        }

        const [students, classes] = await Promise.all([
            Student.find(query).sort({ classSection: 1, rollNo: 1 }),
            Student.distinct('classSection')
        ]);

        res.status(200).json({
            success: true,
            count: students.length,
            classes: classes.sort(),
            data: students
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error fetching students', error: error.message });
    }
});

// @route   POST /api/students/bulk
// @desc    Bulk import multiple students (Admin only; auto-provisions Student portal logins)
router.post('/bulk', requireAdminRole, async (req, res) => {
    try {
        const { students } = req.body;
        if (!Array.isArray(students) || students.length === 0) {
            return res.status(400).json({ success: false, message: 'Provide a non-empty list of students to import' });
        }

        const existingDocs = await Student.find().select('rollNo').lean();
        const existingRolls = new Set(existingDocs.map(s => s.rollNo.toUpperCase()));

        const toInsert = [];
        const skipped = [];

        for (const item of students) {
            const name = (item.name || '').trim();
            const rollNo = (item.rollNo || '').trim().toUpperCase();
            const classSection = (item.classSection || '').trim();

            if (!name || !rollNo || !classSection) {
                skipped.push({ rollNo: rollNo || '(empty)', reason: 'Missing required fields' });
                continue;
            }

            if (existingRolls.has(rollNo)) {
                skipped.push({ rollNo, reason: 'Duplicate roll number' });
                continue;
            }

            existingRolls.add(rollNo);
            toInsert.push({
                name,
                rollNo,
                classSection,
                email: (item.email || '').trim().toLowerCase(),
                phone: (item.phone || '').trim(),
                guardianPhone: (item.guardianPhone || '').trim(),
                status: item.status === 'Inactive' ? 'Inactive' : 'Active'
            });
        }

        let insertedCount = 0;
        if (toInsert.length > 0) {
            const inserted = await Student.insertMany(toInsert);
            insertedCount = inserted.length;
            await Promise.all(inserted.map(st => ensureStudentLogin(st)));
        }

        res.status(201).json({
            success: true,
            message: `Imported ${insertedCount} students (${skipped.length} skipped)`,
            data: {
                insertedCount,
                skippedCount: skipped.length,
                skipped
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Bulk student import failed', error: error.message });
    }
});

// @route   GET /api/students/:id/profile
// @desc    Get detailed student profile along with complete attendance statistics & history
router.get('/:id/profile', async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid student ID format' });
        }

        const [student, records, settings] = await Promise.all([
            Student.findById(req.params.id),
            Attendance.find({ student: req.params.id }).sort({ date: -1 }),
            getOrCreateSettings()
        ]);

        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        const presentCount = records.filter(r => r.status === 'Present').length;
        const absentCount = records.filter(r => r.status === 'Absent').length;
        const totalConducted = presentCount + absentCount;
        const percentage = totalConducted > 0
            ? parseFloat(((presentCount / totalConducted) * 100).toFixed(2))
            : 0;
        const threshold = settings.attendanceThreshold || 75;

        res.status(200).json({
            success: true,
            data: {
                student,
                stats: {
                    totalConducted,
                    presentCount,
                    absentCount,
                    percentage,
                    threshold,
                    eligible: totalConducted === 0 || percentage >= threshold
                },
                history: records
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load student profile', error: error.message });
    }
});

// @route   GET /api/students/:id
// @desc    Get single student by ID
router.get('/:id', async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid student ID format' });
        }
        const student = await Student.findById(req.params.id);
        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }
        res.status(200).json({ success: true, data: student });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

// @route   POST /api/students
// @desc    Add a new student
router.post('/', async (req, res) => {
    try {
        const { name, rollNo, classSection, email, phone, guardianPhone, status, portalPassword } = req.body;

        if (!name || !rollNo || !classSection) {
            return res.status(400).json({ success: false, message: 'Please provide Name, Roll Number, and Class/Section' });
        }

        const normalizedRoll = rollNo.trim().toUpperCase();
        const existingStudent = await Student.findOne({ rollNo: normalizedRoll });
        if (existingStudent) {
            return res.status(400).json({ success: false, message: `Student with Roll Number '${normalizedRoll}' already exists` });
        }

        const newStudent = new Student({
            name: name.trim(),
            rollNo: normalizedRoll,
            classSection: classSection.trim(),
            email: email ? email.trim().toLowerCase() : '',
            phone: phone ? phone.trim() : '',
            guardianPhone: guardianPhone ? guardianPhone.trim() : '',
            status: status === 'Inactive' ? 'Inactive' : 'Active'
        });

        await newStudent.save();
        await ensureStudentLogin(newStudent, portalPassword);
        res.status(201).json({ success: true, message: 'Student registered & portal login provisioned successfully', data: newStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to create student', error: error.message });
    }
});

// @route   PUT /api/students/:id
// @desc    Update student details
router.put('/:id', async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid student ID format' });
        }

        const { name, rollNo, classSection, email, phone, guardianPhone, status, portalPassword } = req.body;

        if (!name || !rollNo || !classSection) {
            return res.status(400).json({ success: false, message: 'Please provide Name, Roll Number, and Class/Section' });
        }

        const normalizedRoll = rollNo.trim().toUpperCase();
        const conflict = await Student.findOne({
            rollNo: normalizedRoll,
            _id: { $ne: req.params.id }
        });

        if (conflict) {
            return res.status(400).json({ success: false, message: `Roll number '${normalizedRoll}' is already taken by another student` });
        }

        const updatePayload = {
            name: name.trim(),
            rollNo: normalizedRoll,
            classSection: classSection.trim()
        };
        if (email !== undefined) updatePayload.email = email.trim().toLowerCase();
        if (phone !== undefined) updatePayload.phone = phone.trim();
        if (guardianPhone !== undefined) updatePayload.guardianPhone = guardianPhone.trim();
        if (status && ['Active', 'Inactive'].includes(status)) updatePayload.status = status;

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            updatePayload,
            { new: true, runValidators: true }
        );

        if (!updatedStudent) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        await ensureStudentLogin(updatedStudent, portalPassword);

        res.status(200).json({ success: true, message: 'Student updated successfully', data: updatedStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update student', error: error.message });
    }
});

// @route   DELETE /api/students/:id
// @desc    Delete student, attendance records, and linked student login (Admin only)
router.delete('/:id', requireAdminRole, async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid student ID format' });
        }

        const student = await Student.findByIdAndDelete(req.params.id);
        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        await Promise.all([
            Attendance.deleteMany({ student: req.params.id }),
            User.deleteMany({ studentRef: req.params.id })
        ]);

        res.status(200).json({ success: true, message: 'Student, attendance records, and portal login deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete student', error: error.message });
    }
});

module.exports = router;
