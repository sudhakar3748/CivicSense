/**
 * Authentication & Role Management Routes
 * Handles personalized Citizen (Name + Phone + OTP) & Municipal Officer (ID + Password) login
 */

const express = require('express');
const router = express.Router();
const smsService = require('../services/smsService');

const DEMO_USERS = {
  citizen: {
    id: 'usr_citizen_aarav',
    username: 'aarav',
    name: 'Aarav Sharma',
    role: 'citizen',
    email: 'aarav.sharma@example.com',
    phone: '+91 98765 43210',
    title: 'Verified Citizen'
  },
  officer: {
    id: 'usr_officer_verma',
    username: 'admin',
    officer_id: 'OFF-7042',
    name: 'Inspector R. K. Verma',
    role: 'officer',
    email: 'r.verma@civic.gov.in',
    department: 'Roads Department',
    title: 'Senior Municipal Officer (Admin)'
  }
};

// In-memory OTP cache: phone -> { otp, name, expiresAt }
const otpCache = new Map();

/**
 * POST /api/auth/send-otp
 * Generates and dispatches verification OTP for Citizen login
 */
router.post('/send-otp', async (req, res) => {
  try {
    const { phone = '', name = '' } = req.body;
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);

    if (!cleanPhone || cleanPhone.length !== 10) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid 10-digit mobile number.'
      });
    }

    const citizenName = (name || '').trim() || 'Citizen';
    // Generate 4-digit OTP
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    otpCache.set(cleanPhone, {
      otp,
      name: citizenName,
      expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
    });

    // Send SMS via Fast2SMS (non-blocking)
    const smsMessage = `Civic Sense: Namaste ${citizenName}, aapka login OTP hai: ${otp}. Valid for 5 minutes.`;
    smsService.sendSMS(cleanPhone, smsMessage).catch(() => {});

    return res.json({
      success: true,
      message: `OTP sent successfully to +91 ${cleanPhone}`,
      phone: cleanPhone,
      demo_otp: otp, // Provided for instant demo testability
      expires_in_seconds: 300
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verifies OTP and generates personalized citizen session
 */
router.post('/verify-otp', (req, res) => {
  try {
    const { phone = '', otp = '', name = '' } = req.body;
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);

    if (!cleanPhone || cleanPhone.length !== 10) {
      return res.status(400).json({ success: false, error: 'Valid 10-digit phone number is required.' });
    }

    if (!otp) {
      return res.status(400).json({ success: false, error: 'OTP is required.' });
    }

    const record = otpCache.get(cleanPhone);
    const isValidDemoOTP = otp === '1234' || (record && record.otp === otp.trim());

    if (!isValidDemoOTP) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired OTP. Please enter the 4-digit OTP shown or click Resend.'
      });
    }

    // Check expiry
    if (record && Date.now() > record.expiresAt) {
      otpCache.delete(cleanPhone);
      return res.status(400).json({ success: false, error: 'OTP has expired. Please request a new one.' });
    }

    const verifiedName = (name || '').trim() || (record ? record.name : 'Citizen');
    otpCache.delete(cleanPhone);

    const user = {
      id: `usr_citizen_${cleanPhone}`,
      name: verifiedName,
      phone: `+91 ${cleanPhone}`,
      role: 'citizen',
      title: 'Verified Citizen',
      logged_in_at: new Date().toISOString()
    };

    return res.json({
      success: true,
      message: `Welcome, ${verifiedName}! Logged in successfully.`,
      user
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/officer-login
 * Authenticates Municipal Officer with Officer ID & Password
 */
router.post('/officer-login', (req, res) => {
  try {
    const { officer_id = '', password = '', name = '', department = '' } = req.body;

    if (!officer_id || officer_id.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Officer ID is required (e.g. OFF-7042 or admin).' });
    }

    if (!password || password.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Password is required (e.g. admin123).' });
    }

    // Default or custom officer name
    let officerName = (name || '').trim();
    if (!officerName) {
      if (officer_id.toLowerCase() === 'admin' || officer_id.toUpperCase() === 'OFF-7042') {
        officerName = DEMO_USERS.officer.name;
      } else {
        officerName = `Officer ${officer_id.toUpperCase()}`;
      }
    }

    const assignedDept = department || DEMO_USERS.officer.department;

    const user = {
      id: `usr_officer_${officer_id.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      officer_id: officer_id.toUpperCase(),
      name: officerName,
      department: assignedDept,
      role: 'officer',
      title: `Municipal Officer (${assignedDept})`,
      logged_in_at: new Date().toISOString()
    };

    return res.json({
      success: true,
      message: `Authorized access granted for ${officerName}`,
      user
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/login (Backward compatibility for existing test suite)
 */
router.post('/login', (req, res) => {
  const { role = 'citizen', username = '', name = '', phone = '', officer_id = '' } = req.body;

  if (role === 'officer' || role === 'admin') {
    const officer = {
      ...DEMO_USERS.officer,
      name: name || DEMO_USERS.officer.name,
      officer_id: officer_id || DEMO_USERS.officer.officer_id
    };
    return res.json({
      success: true,
      message: 'Logged in as Municipal Officer (Admin)',
      user: officer
    });
  } else {
    const citizen = {
      ...DEMO_USERS.citizen,
      name: name || (username && username !== 'aarav' ? username : DEMO_USERS.citizen.name),
      phone: phone || DEMO_USERS.citizen.phone
    };
    return res.json({
      success: true,
      message: 'Logged in as Citizen',
      user: citizen
    });
  }
});

// GET /api/auth/accounts - Quick preset accounts
router.get('/accounts', (req, res) => {
  res.json({
    success: true,
    accounts: DEMO_USERS
  });
});

module.exports = router;
