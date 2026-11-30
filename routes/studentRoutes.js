// routes/studentRoutes.js
// Syllabus Unit II: Express Routing (express.Router, GET, POST, PUT, DELETE, Status codes)
// Syllabus Unit IV: Mongoose CRUD operations (find, save, findByIdAndUpdate, findByIdAndDelete)

const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');

// @route   GET /api/students
// @desc    Get all students (with optional search query)
router.get('/', async (req, res) => {
    try {
        const { search } = req.query;
        let query = {};

        // Search by Name or Roll Number if search term is provided
        if (search) {
            query = {
                $or: [
                    { name: { $regex: search, $options: 'i' } },
                    { rollNo: { $regex: search, $options: 'i' } }
                ]
            };
        }

        const students = await Student.find(query).sort({ rollNo: 1 });
        res.status(200).json({ success: true, count: students.length, data: students });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error fetching students', error: error.message });
    }
});

// @route   GET /api/students/:id
// @desc    Get single student by ID
router.get('/:id', async (req, res) => {
    try {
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
        const { name, rollNo, classSection } = req.body;

        // Basic Input Validation (Unit II)
        if (!name || !rollNo || !classSection) {
            return res.status(400).json({ success: false, message: 'Please provide Name, Roll Number, and Class/Section' });
        }

        // Check if Roll Number already exists (Duplicate Prevention)
        const existingStudent = await Student.findOne({ rollNo: rollNo.trim().toUpperCase() });
        if (existingStudent) {
            return res.status(400).json({ success: false, message: `Student with Roll Number '${rollNo}' already exists` });
        }

        // Create new student document (Unit IV Mongoose CRUD)
        const newStudent = new Student({
            name: name.trim(),
            rollNo: rollNo.trim().toUpperCase(),
            classSection: classSection.trim()
        });

        await newStudent.save();
        res.status(201).json({ success: true, message: 'Student registered successfully', data: newStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to create student', error: error.message });
    }
});

// @route   PUT /api/students/:id
// @desc    Update student details
router.put('/:id', async (req, res) => {
    try {
        const { name, rollNo, classSection } = req.body;

        if (!name || !rollNo || !classSection) {
            return res.status(400).json({ success: false, message: 'Please provide Name, Roll Number, and Class/Section' });
        }

        // Check if updated roll number conflicts with another student
        const conflict = await Student.findOne({
            rollNo: rollNo.trim().toUpperCase(),
            _id: { $ne: req.params.id }
        });

        if (conflict) {
            return res.status(400).json({ success: false, message: `Roll number '${rollNo}' is already taken by another student` });
        }

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            {
                name: name.trim(),
                rollNo: rollNo.trim().toUpperCase(),
                classSection: classSection.trim()
            },
            { new: true, runValidators: true }
        );

        if (!updatedStudent) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        res.status(200).json({ success: true, message: 'Student updated successfully', data: updatedStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update student', error: error.message });
    }
});

// @route   DELETE /api/students/:id
// @desc    Delete student and their attendance records
router.delete('/:id', async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.id);
        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        // Also delete associated attendance records to maintain clean database
        await Attendance.deleteMany({ student: req.params.id });

        res.status(200).json({ success: true, message: 'Student and related attendance records deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete student', error: error.message });
    }
});

module.exports = router;
