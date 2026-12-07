/**
 * Storage Service
 * Handles reading, writing, and resetting complaints data from local JSON database
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'complaints.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Preset photo assets (SVG / Base64 realistic visual mockups)
const PRESET_IMAGES = {
  pothole_before: '/assets/presets/pothole_before.svg',
  pothole_after: '/assets/presets/pothole_after.svg',
  garbage_before: '/assets/presets/garbage_before.svg',
  garbage_after: '/assets/presets/garbage_after.svg',
  light_before: '/assets/presets/light_before.svg',
  light_after: '/assets/presets/light_after.svg',
  water_before: '/assets/presets/water_before.svg',
  water_after: '/assets/presets/water_after.svg'
};

const SEED_COMPLAINTS = [
  {
    id: 'CMP-1048',
    description: 'There is a huge pothole outside the college gate. Several bikes have fallen here.',
    category: 'Road/Pothole',
    severity: 'HIGH',
    priority_score: 87,
    department: 'Roads Department',
    status: 'Assigned',
    confidence: 0.94,
    latitude: 28.6139,
    longitude: 77.2090,
    address: 'Gate 3, North Campus University Road, New Delhi',
    citizen_name: 'Aarav Sharma',
    citizen_phone: '+91 98765 43210',
    citizen_email: 'aarav.sharma@example.com',
    image_url: PRESET_IMAGES.pothole_before,
    reasoning: 'Severe road surface crater located near high-pedestrian educational institution with reported accidents/falls.',
    risk_factors: [
      'Critical safety hazard keyword detected ("fallen")',
      'High public impact factor detected ("huge")',
      'High-density public institution proximity (College Gate)',
      'Verified photographic evidence provided'
    ],
    duplicates_count: 2,
    linked_complaints: ['CMP-1045'],
    created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 1.5 * 3600 * 1000).toISOString(),
    assigned_officer: 'Inspector R. K. Verma (Roads Div 4)',
    timeline: [
      {
        status: 'Submitted',
        title: 'Complaint Submitted',
        description: 'Citizen submitted grievance via Mobile Web Portal.',
        timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString()
      },
      {
        status: 'AI Verified',
        title: 'AI Analysis Completed',
        description: 'Classified as Road/Pothole (Severity: HIGH, Score: 87/100, Confidence: 94%). Duplicate pattern detected with CMP-1045.',
        timestamp: new Date(Date.now() - 2.9 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Routed to Roads Department',
        description: 'Ticket dispatched to Inspector R. K. Verma for immediate repair allocation.',
        timestamp: new Date(Date.now() - 1.5 * 3600 * 1000).toISOString()
      }
    ]
  },
  {
    id: 'CMP-1045',
    description: 'Large pothole near college gate damaging two wheelers and causing bad traffic jams.',
    category: 'Road/Pothole',
    severity: 'HIGH',
    priority_score: 82,
    department: 'Roads Department',
    status: 'Assigned',
    confidence: 0.92,
    latitude: 28.6142,
    longitude: 77.2093,
    address: 'Near University College Gate, Road 14',
    citizen_name: 'Priya Patel',
    citizen_phone: '+91 98123 45678',
    image_url: PRESET_IMAGES.pothole_before,
    reasoning: 'Road crater near educational zone impacting vehicular safety.',
    risk_factors: ['High public impact factor', 'College vicinity'],
    duplicates_count: 0,
    parent_complaint_id: 'CMP-1048',
    created_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    timeline: [
      {
        status: 'Submitted',
        title: 'Complaint Submitted',
        description: 'Citizen submitted report.',
        timestamp: new Date(Date.now() - 6 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Grouped with CMP-1048',
        description: 'Grouped under primary cluster CMP-1048 for unified field resolution.',
        timestamp: new Date(Date.now() - 4 * 3600 * 1000).toISOString()
      }
    ]
  },
  {
    id: 'CMP-1042',
    description: '3 consecutive street lights broken and dark street near Sector 4 market, causing public safety concerns at night.',
    category: 'Street Light',
    severity: 'HIGH',
    priority_score: 78,
    department: 'Electrical Department',
    status: 'In Progress',
    confidence: 0.95,
    latitude: 28.6250,
    longitude: 77.2150,
    address: 'Sector 4 Commercial Corridor, Connaught Ring',
    citizen_name: 'Devendra Joshi',
    citizen_phone: '+91 97654 32109',
    image_url: PRESET_IMAGES.light_before,
    reasoning: 'Commercial district blackout creates high pedestrian crime & navigation risk.',
    risk_factors: ['Multiple lighting fixtures offline', 'High night-time footfall corridor'],
    duplicates_count: 0,
    created_at: new Date(Date.now() - 14 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    assigned_officer: 'Eng. S. Mehra (Electrical East)',
    timeline: [
      {
        status: 'Submitted',
        title: 'Report Received',
        description: 'Citizen reported fixture malfunction.',
        timestamp: new Date(Date.now() - 14 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Assigned to Electrical Dept',
        description: 'Work order #EL-409 generated.',
        timestamp: new Date(Date.now() - 10 * 3600 * 1000).toISOString()
      },
      {
        status: 'In Progress',
        title: 'Repair Team Dispatched',
        description: 'Bucket truck and line technicians on-site replacing LED ballast.',
        timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
      }
    ]
  },
  {
    id: 'CMP-1039',
    description: 'Uncollected garbage dump overflowing onto main road for 4 days, causing severe stench and stray animals.',
    category: 'Waste Management',
    severity: 'MEDIUM',
    priority_score: 68,
    department: 'Sanitation/Waste Management',
    status: 'In Progress',
    confidence: 0.96,
    latitude: 28.6300,
    longitude: 77.2200,
    address: 'Block B Central Market, Ring Road Outer',
    citizen_name: 'Sunita Rao',
    citizen_phone: '+91 99887 76655',
    image_url: PRESET_IMAGES.garbage_before,
    reasoning: 'Bio-waste spill encroaching on traffic lanes with sanitation hazard.',
    risk_factors: ['Persistent dump > 4 days', 'Stench & hygiene hazard'],
    duplicates_count: 1,
    created_at: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    assigned_officer: 'Sanitation Supv. Anita Das',
    timeline: [
      {
        status: 'Submitted',
        title: 'Complaint Logged',
        description: 'Waste accumulation reported.',
        timestamp: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Assigned to Sanitation Division',
        description: 'Compactor truck allocated.',
        timestamp: new Date(Date.now() - 18 * 3600 * 1000).toISOString()
      },
      {
        status: 'In Progress',
        title: 'Sanitation Crew Active',
        description: 'Clearance truck deployed to clear secondary waste container.',
        timestamp: new Date(Date.now() - 5 * 3600 * 1000).toISOString()
      }
    ]
  },
  {
    id: 'CMP-1031',
    description: 'Main drinking water pipeline ruptured, high pressure water flooding the pavement and entering shops.',
    category: 'Water Supply',
    severity: 'CRITICAL',
    priority_score: 94,
    department: 'Water Department',
    status: 'Assigned',
    confidence: 0.98,
    latitude: 28.6180,
    longitude: 77.2110,
    address: 'Shop 12-18, Barakhamba Marg, Connaught Place',
    citizen_name: 'Vikram Seth',
    citizen_phone: '+91 98765 01234',
    image_url: PRESET_IMAGES.water_before,
    reasoning: 'High-pressure distribution main break posing immediate commercial flood risk and potable water loss.',
    risk_factors: ['Critical pipeline rupture', 'Active flooding of commercial property', 'Potable water wastage'],
    duplicates_count: 0,
    created_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 0.5 * 3600 * 1000).toISOString(),
    assigned_officer: 'Emergency Response Lead M. Khan',
    timeline: [
      {
        status: 'Submitted',
        title: 'Emergency Report',
        description: 'Citizen reported high pressure water break.',
        timestamp: new Date(Date.now() - 1 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Critical Emergency Dispatched',
        description: 'Valving crew dispatched to isolate section pipe.',
        timestamp: new Date(Date.now() - 0.5 * 3600 * 1000).toISOString()
      }
    ]
  },
  {
    id: 'CMP-1020',
    description: 'Stormwater drain completely blocked with plastic debris, severe water logging during sudden rain.',
    category: 'Drainage',
    severity: 'MEDIUM',
    priority_score: 64,
    department: 'Drainage Department',
    status: 'Resolved',
    confidence: 0.93,
    latitude: 28.6090,
    longitude: 77.2020,
    address: 'Underpass Road, Lodhi Colony',
    citizen_name: 'Meera Chawla',
    citizen_phone: '+91 97112 33445',
    image_url: PRESET_IMAGES.water_before,
    after_image_url: PRESET_IMAGES.water_after,
    reasoning: 'Drainage blockage causing localized storm overflow.',
    risk_factors: ['Underpass vulnerable to waterlogging'],
    duplicates_count: 0,
    created_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    assigned_officer: 'Eng. K. Nambiar',
    resolution_details: {
      resolution_verified: true,
      confidence: 0.94,
      verified_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
      notes: 'AI Vision Analysis: Silt and debris suction completed. Stormwater culvert cleared to 100% flow capacity. Confidence: 94%.',
      officer_remarks: 'Suction vacuum truck deployed. Culvert fully cleared and jet washed.'
    },
    timeline: [
      {
        status: 'Submitted',
        title: 'Complaint Logged',
        description: 'Reported blocked culvert.',
        timestamp: new Date(Date.now() - 48 * 3600 * 1000).toISOString()
      },
      {
        status: 'Assigned',
        title: 'Assigned to Drainage Dept',
        description: 'Scheduled for jetting squad.',
        timestamp: new Date(Date.now() - 40 * 3600 * 1000).toISOString()
      },
      {
        status: 'In Progress',
        title: 'Desilting in Progress',
        description: 'Drainage crew clearing plastics.',
        timestamp: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
      },
      {
        status: 'Resolved',
        title: 'Resolved & AI Verified',
        description: 'Culvert cleared. AI verified resolution evidence (94% confidence).',
        timestamp: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
      }
    ]
  }
];

class StorageService {
  constructor() {
    this.ensureInitialized();
  }

  ensureInitialized() {
    if (!fs.existsSync(DATA_FILE)) {
      this.saveComplaints(SEED_COMPLAINTS);
    }
  }

  getComplaints() {
    try {
      if (!fs.existsSync(DATA_FILE)) {
        return [...SEED_COMPLAINTS];
      }
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(raw);
    } catch (err) {
      console.error('Error reading complaints JSON:', err);
      return [...SEED_COMPLAINTS];
    }
  }

  saveComplaints(complaints) {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(complaints, null, 2), 'utf-8');
      return true;
    } catch (err) {
      console.error('Error saving complaints JSON:', err);
      return false;
    }
  }

  resetSeed() {
    this.saveComplaints(SEED_COMPLAINTS);
    return [...SEED_COMPLAINTS];
  }
}

module.exports = new StorageService();
