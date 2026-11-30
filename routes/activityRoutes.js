// routes/activityRoutes.js
// Syllabus Unit II: Express Routing (express.Router)
// Syllabus Unit IV: Mongoose CRUD operations

const express = require('express');
const router = express.Router();
const Activity = require('../models/Activity');

// @route   GET /api/activities
// @desc    Get all curriculum activities
router.get('/', async (req, res) => {
    try {
        const activities = await Activity.find().sort({ date: -1, createdAt: -1 });
        res.status(200).json({ success: true, count: activities.length, data: activities });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error fetching activities', error: error.message });
    }
});

// @route   GET /api/activities/:id
// @desc    Get single activity by ID
router.get('/:id', async (req, res) => {
    try {
        const activity = await Activity.findById(req.params.id);
        if (!activity) {
            return res.status(404).json({ success: false, message: 'Activity not found' });
        }
        res.status(200).json({ success: true, data: activity });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

// @route   POST /api/activities
// @desc    Add a new curriculum activity
router.post('/', async (req, res) => {
    try {
        const { title, category, date, description } = req.body;

        // Input Validation (Unit II)
        if (!title || !date || !description) {
            return res.status(400).json({ success: false, message: 'Please provide Title, Date, and Description' });
        }

        const newActivity = new Activity({
            title: title.trim(),
            category: category || 'Lecture',
            date,
            description: description.trim()
        });

        await newActivity.save();
        res.status(201).json({ success: true, message: 'Curriculum activity added successfully', data: newActivity });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to add activity', error: error.message });
    }
});

// @route   PUT /api/activities/:id
// @desc    Update a curriculum activity
router.put('/:id', async (req, res) => {
    try {
        const { title, category, date, description } = req.body;

        if (!title || !date || !description) {
            return res.status(400).json({ success: false, message: 'Please provide Title, Date, and Description' });
        }

        const updatedActivity = await Activity.findByIdAndUpdate(
            req.params.id,
            {
                title: title.trim(),
                category: category || 'Lecture',
                date,
                description: description.trim()
            },
            { new: true, runValidators: true }
        );

        if (!updatedActivity) {
            return res.status(404).json({ success: false, message: 'Activity not found' });
        }

        res.status(200).json({ success: true, message: 'Activity updated successfully', data: updatedActivity });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update activity', error: error.message });
    }
});

// @route   DELETE /api/activities/:id
// @desc    Delete a curriculum activity
router.delete('/:id', async (req, res) => {
    try {
        const deleted = await Activity.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Activity not found' });
        }

        res.status(200).json({ success: true, message: 'Curriculum activity deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to delete activity', error: error.message });
    }
});

module.exports = router;
