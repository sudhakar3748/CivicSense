/**
 * Automated Test Suite for Civic Complaint AI
 * Uses Node.js built-in test runner (node:test) and assert (node:assert)
 */

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const app = require('../server');

let server;
let baseUrl;

test.before(async () => {
  return new Promise(resolve => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      console.log(`Test server running at ${baseUrl}`);
      resolve();
    });
  });
});

test.after(async () => {
  return new Promise(resolve => {
    server.close(resolve);
  });
});

async function apiRequest(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const fetchOpts = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  };
  if (options.body && typeof options.body === 'object') {
    fetchOpts.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, fetchOpts);
  const data = await res.json();
  return { status: res.status, data };
}

test('1. Reset demo seed data via POST /api/demo/seed', async () => {
  const res = await apiRequest('/api/demo/seed', { method: 'POST' });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.success, true);
  assert.ok(res.data.count >= 5);
});

test('2. Standalone AI Analysis via POST /api/ai/analyze', async () => {
  const payload = {
    description: 'There is a huge pothole outside the college gate. Several bikes have fallen here.',
    latitude: 28.6139,
    longitude: 77.2090
  };
  const res = await apiRequest('/api/ai/analyze', {
    method: 'POST',
    body: payload
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.category, 'Road/Pothole');
  assert.strictEqual(res.data.severity, 'HIGH');
  assert.ok(res.data.priority_score >= 80 && res.data.priority_score <= 95);
  assert.strictEqual(res.data.department, 'Roads Department');
  assert.ok(res.data.confidence >= 0.90);
});

test('3. Create Complaint via POST /api/complaints', async () => {
  const payload = {
    description: 'Garbage dump overflowing with plastic bags near Central Market',
    latitude: 28.6255,
    longitude: 77.2155,
    citizen_name: 'Rahul Gupta',
    citizen_phone: '+91 99999 11111'
  };
  const res = await apiRequest('/api/complaints', {
    method: 'POST',
    body: payload
  });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.data.success, true);
  assert.ok(res.data.complaint_id.startsWith('CMP-'));
  assert.strictEqual(res.data.complaint.category, 'Waste Management');
  assert.strictEqual(res.data.complaint.department, 'Sanitation/Waste Management');
});

test('4. Duplicate Detection links similar nearby complaints', async () => {
  // First complaint at specific spot
  const c1 = await apiRequest('/api/complaints', {
    method: 'POST',
    body: {
      description: 'Major water pipe burst near Metro Station Gate 2 flooding footpath',
      latitude: 28.6500,
      longitude: 77.2300,
      citizen_name: 'Citizen A'
    }
  });
  assert.strictEqual(c1.status, 201);

  // Second complaint nearby (< 200m) with same category and similar issue
  const c2 = await apiRequest('/api/complaints', {
    method: 'POST',
    body: {
      description: 'Water pipeline burst near Metro Station Gate 2 high water pressure',
      latitude: 28.6508,
      longitude: 77.2305,
      citizen_name: 'Citizen B'
    }
  });
  assert.strictEqual(c2.status, 201);
  assert.strictEqual(c2.data.duplicate_info.is_duplicate, true);
  assert.strictEqual(c2.data.duplicate_info.primary_complaint_id, c1.data.complaint_id);
});

test('5. Query Complaints with Filters via GET /api/complaints', async () => {
  const resAll = await apiRequest('/api/complaints');
  assert.strictEqual(resAll.status, 200);
  assert.ok(resAll.data.complaints.length > 0);

  const resRoad = await apiRequest('/api/complaints?category=road');
  assert.strictEqual(resRoad.status, 200);
  assert.ok(resRoad.data.complaints.every(c => c.category.includes('Road')));

  const resHigh = await apiRequest('/api/complaints?priority=high');
  assert.strictEqual(resHigh.status, 200);
  assert.ok(resHigh.data.complaints.every(c => c.severity === 'HIGH'));
});

test('6. Fetch Single Complaint via GET /api/complaints/:id', async () => {
  const res = await apiRequest('/api/complaints/CMP-1048');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.complaint.id, 'CMP-1048');
  assert.strictEqual(res.data.complaint.category, 'Road/Pothole');
  assert.ok(Array.isArray(res.data.complaint.timeline));
  assert.ok(res.data.complaint.timeline.length >= 3);
});

test('7. Update Complaint Status via PATCH /api/complaints/:id/status', async () => {
  const res = await apiRequest('/api/complaints/CMP-1048/status', {
    method: 'PATCH',
    body: {
      status: 'In Progress',
      remarks: 'Hot bitumen road repair squad mobilized with roller machine.',
      officer_name: 'Inspector R. K. Verma'
    }
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.complaint.status, 'In Progress');
});

test('8. Resolve Complaint with AI Verification via POST /api/complaints/:id/resolve', async () => {
  const res = await apiRequest('/api/complaints/CMP-1048/resolve', {
    method: 'POST',
    body: {
      remarks: 'Pothole completely filled with asphalt mixture and compressed. Road surface leveled.',
      after_image: '/assets/presets/pothole_after.svg',
      officer_name: 'Inspector R. K. Verma'
    }
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.complaint.status, 'Resolved');
  assert.strictEqual(res.data.verification.resolution_verified, true);
  assert.strictEqual(res.data.verification.confidence, 0.92);
  assert.ok(res.data.citizen_notification.message.includes('CMP-1048 Resolved'));
});

test('9. Dashboard Stats via GET /api/dashboard/stats', async () => {
  const res = await apiRequest('/api/dashboard/stats');
  assert.strictEqual(res.status, 200);
  assert.ok(typeof res.data.total_complaints === 'number');
  assert.ok(typeof res.data.resolved === 'number');
  assert.ok(typeof res.data.pending === 'number');
  assert.ok(res.data.resolution_rate >= 0);
  assert.ok(res.data.category_distribution['Road/Pothole'] >= 1);
});

test('10. Healthcheck via GET /health', async () => {
  const res = await apiRequest('/health');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.status, 'ok');
  assert.ok(typeof res.data.uptime === 'number');
});

test('11. Vision AI Image Risk Detection via POST /api/ai/analyze-image', async () => {
  const res = await apiRequest('/api/ai/analyze-image', {
    method: 'POST',
    body: {
      image_url: '/assets/presets/pothole_before.svg',
      category: 'Road/Pothole'
    }
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.success, true);
  assert.strictEqual(res.data.visual_severity, 'HIGH');
  assert.strictEqual(res.data.visual_risk_score, 88);
  assert.ok(Array.isArray(res.data.detected_hazards));
  assert.ok(res.data.detected_hazards.length >= 2);
  assert.ok(res.data.recommendation.length > 0);
});

test('12. Authentication for Citizen and Admin via POST /api/auth/login', async () => {
  // Citizen login
  const resCitizen = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { role: 'citizen', username: 'aarav' }
  });
  assert.strictEqual(resCitizen.status, 200);
  assert.strictEqual(resCitizen.data.user.role, 'citizen');
  assert.strictEqual(resCitizen.data.user.name, 'Aarav Sharma');

  // Admin Officer login
  const resAdmin = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { role: 'officer', username: 'admin', password: 'password123' }
  });
  assert.strictEqual(resAdmin.status, 200);
  assert.strictEqual(resAdmin.data.user.role, 'officer');
  assert.strictEqual(resAdmin.data.user.department, 'Roads Department');
});

test('13. Citizen Mobile OTP Login Flow via /api/auth/send-otp and /api/auth/verify-otp', async () => {
  // Step 1: Send OTP
  const resSend = await apiRequest('/api/auth/send-otp', {
    method: 'POST',
    body: { name: 'Sudhakar Verma', phone: '9876543210' }
  });
  assert.strictEqual(resSend.status, 200);
  assert.strictEqual(resSend.data.success, true);
  assert.ok(resSend.data.demo_otp);
  assert.strictEqual(resSend.data.phone, '9876543210');

  // Step 2: Verify OTP
  const resVerify = await apiRequest('/api/auth/verify-otp', {
    method: 'POST',
    body: { phone: '9876543210', otp: resSend.data.demo_otp, name: 'Sudhakar Verma' }
  });
  assert.strictEqual(resVerify.status, 200);
  assert.strictEqual(resVerify.data.success, true);
  assert.strictEqual(resVerify.data.user.name, 'Sudhakar Verma');
  assert.strictEqual(resVerify.data.user.phone, '+91 9876543210');
  assert.strictEqual(resVerify.data.user.role, 'citizen');
});

test('14. Municipal Officer Login via POST /api/auth/officer-login', async () => {
  const resOfficer = await apiRequest('/api/auth/officer-login', {
    method: 'POST',
    body: {
      officer_id: 'OFF-7042',
      password: 'admin123',
      name: 'Inspector R. K. Verma',
      department: 'Roads Department'
    }
  });
  assert.strictEqual(resOfficer.status, 200);
  assert.strictEqual(resOfficer.data.success, true);
  assert.strictEqual(resOfficer.data.user.role, 'officer');
  assert.strictEqual(resOfficer.data.user.name, 'Inspector R. K. Verma');
  assert.strictEqual(resOfficer.data.user.officer_id, 'OFF-7042');
  assert.strictEqual(resOfficer.data.user.department, 'Roads Department');
});

test('15. Manual Complaint Type Entry (Standard & Custom Categories)', async () => {
  // 15a: Explicitly select 'Street Light' even though text describes general dark corner
  const resManual = await apiRequest('/api/complaints', {
    method: 'POST',
    body: {
      description: 'The alley behind market is completely pitch black at night',
      category: 'Street Light',
      latitude: 28.6180,
      longitude: 77.2100,
      citizen_name: 'Anita Roy'
    }
  });
  assert.strictEqual(resManual.status, 201);
  assert.strictEqual(resManual.data.success, true);
  assert.strictEqual(resManual.data.complaint.category, 'Street Light');
  assert.strictEqual(resManual.data.complaint.department, 'Electrical Department');
  assert.strictEqual(resManual.data.complaint.manual_category, true);

  // 15b: Custom Grievance Type entered manually
  const resCustom = await apiRequest('/api/complaints', {
    method: 'POST',
    body: {
      description: 'A herd of aggressive stray bulls is blocking the colony gate',
      category: 'Stray Cattle Nuisance',
      latitude: 28.6200,
      longitude: 77.2150,
      citizen_name: 'Pooja Mishra'
    }
  });
  assert.strictEqual(resCustom.status, 201);
  assert.strictEqual(resCustom.data.success, true);
  assert.strictEqual(resCustom.data.complaint.category, 'Stray Cattle Nuisance');
  assert.strictEqual(resCustom.data.complaint.department, 'Municipal Grievance Cell');
  assert.strictEqual(resCustom.data.complaint.manual_category, true);
});



