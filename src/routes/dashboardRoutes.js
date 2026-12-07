/**
 * Dashboard & Demo API Routes
 * Endpoints:
 * - GET /api/dashboard/stats
 * - POST /api/demo/seed
 */

const express = require('express');
const router = express.Router();
const complaintService = require('../services/complaintService');

// GET /api/dashboard/stats
router.get('/stats', (req, res) => {
  try {
    const stats = complaintService.getDashboardStats();
    return res.json({
      success: true,
      ...stats
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/demo/seed - Resets database to default demo dataset
router.post('/seed', (req, res) => {
  try {
    const seeded = complaintService.resetSeed();
    return res.json({
      success: true,
      message: 'Database reset to default demo dataset.',
      count: seeded.length
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
