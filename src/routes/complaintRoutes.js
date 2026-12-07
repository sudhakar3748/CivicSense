/**
 * Complaint API Routes
 * Endpoints:
 * - POST /api/complaints
 * - GET /api/complaints
 * - GET /api/complaints/:id
 * - PATCH /api/complaints/:id/status
 * - POST /api/complaints/:id/resolve
 */

const express = require('express');
const router = express.Router();
const complaintService = require('../services/complaintService');

// POST /api/complaints
router.post('/', (req, res) => {
  try {
    const result = complaintService.createComplaint(req.body);
    return res.status(201).json({
      success: true,
      complaint_id: result.complaint.id,
      status: result.complaint.status,
      complaint: result.complaint,
      duplicate_info: result.duplicate_info
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/complaints
router.get('/', (req, res) => {
  try {
    const filters = {
      status: req.query.status,
      category: req.query.category,
      priority: req.query.priority,
      department: req.query.department,
      search: req.query.search
    };
    const complaints = complaintService.getAllComplaints(filters);
    return res.json({
      success: true,
      count: complaints.length,
      complaints
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/complaints/:id
router.get('/:id', (req, res) => {
  try {
    const complaint = complaintService.getComplaintById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, error: `Complaint ${req.params.id} not found.` });
    }
    return res.json({
      success: true,
      complaint
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/complaints/:id/status
router.patch('/:id/status', (req, res) => {
  try {
    const { status, remarks, officer_name } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, error: 'Status is required.' });
    }
    const updated = complaintService.updateStatus(req.params.id, status, remarks, officer_name);
    if (!updated) {
      return res.status(404).json({ success: false, error: `Complaint ${req.params.id} not found.` });
    }
    return res.json({
      success: true,
      complaint: updated
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/complaints/:id/resolve
router.post('/:id/resolve', (req, res) => {
  try {
    const result = complaintService.resolveComplaint(req.params.id, req.body);
    if (!result) {
      return res.status(404).json({ success: false, error: `Complaint ${req.params.id} not found.` });
    }
    return res.json({
      success: true,
      complaint: result.complaint,
      verification: result.verification,
      citizen_notification: result.citizen_notification
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;
