/**
 * AI Processing API Routes
 * Endpoints:
 * - POST /api/ai/analyze
 * - POST /api/ai/verify-resolution
 */

const express = require('express');
const router = express.Router();
const aiService = require('../services/aiService');

// POST /api/ai/analyze
router.post('/analyze', async (req, res) => {
  try {
    const { description, image_url, latitude, longitude } = req.body;
    if (!description || description.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Description is required for AI analysis.' });
    }

    const analysis = await aiService.analyzeComplaintAsync(description, image_url, {
      latitude: latitude ? Number(latitude) : undefined,
      longitude: longitude ? Number(longitude) : undefined
    });

    return res.json({
      success: true,
      ...analysis
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/analyze-image
router.post('/analyze-image', async (req, res) => {
  try {
    const { image_url, category } = req.body;
    const visionAnalysis = await aiService.analyzeImageRiskAsync(image_url, category);
    return res.json({
      success: true,
      ...visionAnalysis
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/verify-resolution
router.post('/verify-resolution', async (req, res) => {
  try {
    const { category = 'Road/Pothole', remarks = '', after_image = null } = req.body;
    const mockComplaint = { category };
    const verification = await aiService.verifyResolutionAsync(mockComplaint, { remarks, after_image });

    return res.json({
      success: true,
      ...verification
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

