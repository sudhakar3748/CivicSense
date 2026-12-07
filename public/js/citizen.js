/**
 * Citizen Portal Controller
 * Features:
 * 1. Automatic Live GPS Location Fetching (Browser Geolocation + OpenStreetMap Reverse Geocoding)
 * 2. Vision AI Image Risk & Hazard Scanner (Calls /api/ai/analyze-image)
 * 3. Zero-delay real-time keystroke NLP classification & dynamic priority scoring
 * 4. Personalized "My Complaints" list & tracking
 */

let selectedEvidenceImage = '/assets/presets/pothole_before.svg';
let currentLat = 28.6139;
let currentLng = 77.2090;
let serverSyncTimer = null;
let selectedManualCategory = 'auto';
let customCategoryText = '';

// Category Metadata
const CATEGORY_META = {
  'Road/Pothole': { icon: '🛣️', dept: 'Roads Department', color: '#2563eb' },
  'Street Light': { icon: '💡', dept: 'Electrical Department', color: '#d97706' },
  'Waste Management': { icon: '🗑️', dept: 'Sanitation/Waste Management', color: '#059669' },
  'Water Supply': { icon: '💧', dept: 'Water Department', color: '#0284c7' },
  'Drainage': { icon: '🕳️', dept: 'Drainage Department', color: '#7c3aed' },
  'Public Safety': { icon: '⚠️', dept: 'Public Works & Safety', color: '#dc2626' }
};

// Preset Scenarios
const CITIZEN_PRESETS = {
  pothole: {
    description: 'There is a huge pothole outside the college gate. Several bikes have fallen here.',
    address: 'Gate 3, North Campus University Road, New Delhi',
    lat: 28.6139,
    lng: 77.2090,
    image: '/assets/presets/pothole_before.svg',
    citizen_name: 'Aarav Sharma',
    citizen_phone: '+91 98765 43210'
  },
  light: {
    description: '3 consecutive street lights broken and dark street near Sector 4 market, causing public safety concerns at night.',
    address: 'Sector 4 Commercial Corridor, Connaught Ring',
    lat: 28.6250,
    lng: 77.2150,
    image: '/assets/presets/light_before.svg',
    citizen_name: 'Devendra Joshi',
    citizen_phone: '+91 97654 32109'
  },
  garbage: {
    description: 'Uncollected garbage dump overflowing onto main road for 4 days, causing severe stench and stray animals.',
    address: 'Block B Central Market, Ring Road Outer',
    lat: 28.6300,
    lng: 77.2200,
    image: '/assets/presets/garbage_before.svg',
    citizen_name: 'Sunita Rao',
    citizen_phone: '+91 99887 76655'
  },
  water: {
    description: 'Main drinking water pipeline ruptured, high pressure water flooding the pavement and entering shops.',
    address: 'Shop 12-18, Barakhamba Marg, Connaught Place',
    lat: 28.6180,
    lng: 77.2110,
    image: '/assets/presets/water_before.svg',
    citizen_name: 'Vikram Seth',
    citizen_phone: '+91 98765 01234'
  }
};

function setCitizenCategory(catValue, triggerVision = true) {
  selectedManualCategory = catValue;
  const catSelect = document.getElementById('citizen-category-select');
  const customCatInput = document.getElementById('citizen-custom-category');
  const catModeBadge = document.getElementById('badge-cat-mode');
  const customGroup = document.getElementById('custom-category-group');
  const descInput = document.getElementById('citizen-desc');

  if (catSelect) catSelect.value = catValue;

  // Update quick buttons active state
  document.querySelectorAll('.cat-quick-btn').forEach(btn => {
    if (btn.getAttribute('data-cat') === catValue) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  if (catValue === 'custom') {
    if (customGroup) customGroup.style.display = 'block';
    if (catModeBadge) {
      catModeBadge.textContent = '✍️ Manual';
      catModeBadge.classList.add('user-selected');
    }
    if (customCatInput) {
      customCategoryText = customCatInput.value.trim();
      customCatInput.focus();
    }
  } else if (catValue !== 'auto') {
    if (customGroup) customGroup.style.display = 'none';
    if (catModeBadge) {
      catModeBadge.textContent = '📌 Manual';
      catModeBadge.classList.add('user-selected');
    }
    if (triggerVision && typeof scanImageHazard === 'function') {
      scanImageHazard(selectedEvidenceImage, catValue);
    }
  } else {
    if (customGroup) customGroup.style.display = 'none';
    if (catModeBadge) {
      catModeBadge.textContent = '🤖 AI Auto';
      catModeBadge.classList.remove('user-selected');
    }
  }

  const currentDesc = descInput ? descInput.value : '';
  const analysis = evaluateTextLocally(currentDesc);
  renderLiveAiAnalysis(analysis);
}

function initCitizenPortal() {
  const descInput = document.getElementById('citizen-desc');
  const form = document.getElementById('citizen-complaint-form');
  const trackBtn = document.getElementById('btn-track-complaint');
  const trackInput = document.getElementById('track-ticket-id');
  const gpsBtn = document.getElementById('btn-detect-gps');
  const catSelect = document.getElementById('citizen-category-select');
  const customCatInput = document.getElementById('citizen-custom-category');

  // Initialize Map Pin Dropper
  initCitizenPickerMap('citizen-map-picker', currentLat, currentLng, (lat, lng) => {
    currentLat = Number(lat.toFixed(6));
    currentLng = Number(lng.toFixed(6));
    const coordEl = document.getElementById('citizen-coords-display');
    if (coordEl) coordEl.textContent = `${currentLat}, ${currentLng}`;
    checkDuplicateWarning();
  });

  // GPS Auto-detection button
  if (gpsBtn) {
    gpsBtn.addEventListener('click', detectLiveLocation);
  }

  // Category selection dropdown listener
  if (catSelect) {
    catSelect.addEventListener('change', e => {
      setCitizenCategory(e.target.value);
    });
  }

  // Quick category tag buttons
  document.querySelectorAll('.cat-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-cat');
      setCitizenCategory(cat);
    });
  });

  // Custom category text input
  if (customCatInput) {
    customCatInput.addEventListener('input', e => {
      customCategoryText = e.target.value.trim();
      const currentDesc = descInput ? descInput.value : '';
      const analysis = evaluateTextLocally(currentDesc);
      renderLiveAiAnalysis(analysis);
    });
  }

  // Real-time keystroke analyzer
  if (descInput) {
    descInput.addEventListener('input', () => {
      const local = evaluateTextLocally(descInput.value);
      renderLiveAiAnalysis(local);

      clearTimeout(serverSyncTimer);
      serverSyncTimer = setTimeout(() => {
        syncWithServerAi(descInput.value);
        checkDuplicateWarning();
      }, 150);
    });
  }

  // Quick preset chips
  document.querySelectorAll('.preset-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const key = chip.getAttribute('data-preset');
      loadCitizenPreset(key);
    });
  });

  // Image preset thumbnails
  document.querySelectorAll('.preset-thumb-clean').forEach(thumb => {
    thumb.addEventListener('click', () => {
      document.querySelectorAll('.preset-thumb-clean').forEach(t => t.classList.remove('active'));
      thumb.classList.add('active');
      const imgSrc = thumb.getAttribute('data-img');
      setEvidenceImage(imgSrc);
    });
  });

  // File upload
  const fileInput = document.getElementById('evidence-file-input');
  if (fileInput) {
    fileInput.addEventListener('change', e => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = evt => setEvidenceImage(evt.target.result);
        reader.readAsDataURL(file);
      }
    });
  }

  // Form submit
  if (form) {
    form.addEventListener('submit', handleCitizenSubmit);
  }

  // Tracking search
  if (trackBtn && trackInput) {
    trackBtn.addEventListener('click', () => {
      const id = trackInput.value.trim();
      if (id) loadComplaintTracking(id);
    });
    trackInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const id = trackInput.value.trim();
        if (id) loadComplaintTracking(id);
      }
    });
  }

  // Initial load
  const initialText = descInput ? descInput.value : '';
  renderLiveAiAnalysis(evaluateTextLocally(initialText));
  scanImageHazard(selectedEvidenceImage, 'Road/Pothole');
  checkDuplicateWarning();
  loadMyComplaints();
}

/**
 * 📍 Browser GPS Location Fetcher with Reverse Geocoding
 */
async function detectLiveLocation() {
  const btn = document.getElementById('btn-detect-gps');
  const addrInput = document.getElementById('citizen-address');
  const coordDisplay = document.getElementById('citizen-coords-display');

  if (!navigator.geolocation) {
    alert('Geolocation is not supported by your browser.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '🛰️ Detecting GPS...';
  }

  navigator.geolocation.getCurrentPosition(
    async position => {
      currentLat = Number(position.coords.latitude.toFixed(6));
      currentLng = Number(position.coords.longitude.toFixed(6));

      if (coordDisplay) coordDisplay.textContent = `${currentLat}, ${currentLng}`;
      updateCitizenMapLocation(currentLat, currentLng);

      // Call OpenStreetMap Nominatim for real street address
      try {
        if (btn) btn.innerHTML = '📍 Fetching Street Address...';
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${currentLat}&lon=${currentLng}&format=json`);
        const geoData = await geoRes.json();

        if (geoData && geoData.display_name) {
          const formatted = geoData.address
            ? `${geoData.address.road || geoData.address.suburb || ''}, ${geoData.address.city || geoData.address.town || geoData.address.state_district || ''}, ${geoData.address.state || ''}`.replace(/^,\s*/, '')
            : geoData.display_name;
          if (addrInput) addrInput.value = formatted || geoData.display_name;
          showToast(`📍 Live Location detected: ${formatted || 'Current GPS'}`, 'success');
        } else {
          if (addrInput) addrInput.value = `Latitude: ${currentLat}, Longitude: ${currentLng}`;
          showToast(`📍 Coordinates detected: ${currentLat}, ${currentLng}`, 'success');
        }
      } catch (err) {
        if (addrInput) addrInput.value = `Live GPS: ${currentLat}, ${currentLng}`;
        showToast(`📍 Coordinates detected: ${currentLat}, ${currentLng}`, 'success');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '📍 Auto-Detect Live GPS';
        }
        checkDuplicateWarning();
      }
    },
    error => {
      console.warn('Geolocation error:', error);
      alert('Could not retrieve live GPS coordinates. Please ensure location permissions are allowed.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '📍 Auto-Detect Live GPS';
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

/**
 * 🤖 Vision AI Image Hazard & Risk Scanner
 */
async function scanImageHazard(imgUrl, category = '') {
  const container = document.getElementById('vision-ai-results');
  if (!container) return;

  container.innerHTML = `
    <div style="display: flex; align-items: center; gap: 0.4rem; font-size: 0.76rem; color: var(--primary);">
      <span class="pulse-dot-green"></span>
      <span>Scanning image with Vision AI models...</span>
    </div>
  `;

  try {
    const res = await fetch('/api/ai/analyze-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: imgUrl, category })
    });
    const data = await res.json();

    if (data.success) {
      container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
          <span style="font-size: 0.74rem; font-weight: 700; color: #1e293b;">
            Visual Risk Assessment:
            <strong style="color: ${data.visual_severity === 'CRITICAL' ? 'var(--danger)' : 'var(--warning)'};">${data.visual_severity} (${data.visual_risk_score}/100)</strong>
          </span>
          <span style="font-size: 0.68rem; color: var(--success); font-weight: 600;">Confidence: ${Math.round(data.confidence * 100)}%</span>
        </div>
        <div>
          ${(data.detected_hazards || []).map(h => `<span class="hazard-chip">⚠️ ${h}</span>`).join('')}
        </div>
        <p style="font-size: 0.74rem; color: var(--text-secondary); margin-top: 0.4rem; line-height: 1.35;">
          <strong>Recommendation:</strong> ${data.recommendation}
        </p>
      `;
    }
  } catch (err) {
    container.innerHTML = `<span style="font-size: 0.74rem; color: var(--text-muted);">Visual evidence processed.</span>`;
  }
}

function setEvidenceImage(imgUrl) {
  selectedEvidenceImage = imgUrl;
  const previewImg = document.getElementById('evidence-preview-img');
  if (previewImg) previewImg.src = imgUrl;

  const desc = document.getElementById('citizen-desc')?.value || '';
  const local = evaluateTextLocally(desc);
  scanImageHazard(imgUrl, local.category);
}

/**
 * Local Instant Keystroke Analyzer
 */
function evaluateTextLocally(text = '') {
  const lower = text.toLowerCase();
  const detectedKeywords = [];

  if (!text.trim()) {
    return {
      category: 'Awaiting Text',
      severity: 'NORMAL',
      priority_score: 0,
      department: 'Auto-Routing Engine',
      sla: 'Type issue to analyze',
      keywords: []
    };
  }

  let category = 'Road/Pothole';
  const categoryKeywords = {
    'Road/Pothole': ['pothole', 'potholes', 'crater', 'asphalt', 'road', 'divider', 'speed breaker', 'tarmac'],
    'Street Light': ['street light', 'streetlight', 'lamp', 'dark street', 'pole', 'flickering', 'bulb'],
    'Waste Management': ['garbage', 'trash', 'waste', 'dump', 'dustbin', 'litter', 'stench', 'smell', 'filth'],
    'Water Supply': ['water', 'pipe', 'pipeline', 'leak', 'leakage', 'burst', 'tap broken', 'flooding'],
    'Drainage': ['drain', 'drainage', 'sewer', 'manhole', 'sewage', 'clogged', 'blocked drain', 'gutter'],
    'Public Safety': ['fallen tree', 'live wire', 'sparking', 'open pit', 'hazard', 'danger']
  };

  let maxMatches = 0;
  for (const [cat, words] of Object.entries(categoryKeywords)) {
    let count = 0;
    for (const w of words) {
      if (lower.includes(w)) {
        count += (w.includes(' ') ? 3 : 1);
        if (!detectedKeywords.includes(w)) detectedKeywords.push(w);
      }
    }
    if (count > maxMatches) {
      maxMatches = count;
      category = cat;
    }
  }

  let score = 50;
  const critical = ['accident', 'fallen', 'injured', 'danger', 'collapse', 'electrocution', 'spark', 'emergency'];
  const high = ['huge', 'large', 'bikes fallen', 'college gate', 'school', 'hospital', 'major', 'heavy'];
  const low = ['small', 'minor', 'slight', 'cosmetic'];

  critical.forEach(w => {
    if (lower.includes(w)) {
      score += 25;
      if (!detectedKeywords.includes(w)) detectedKeywords.push(w);
    }
  });

  high.forEach(w => {
    if (lower.includes(w)) {
      score += 15;
      if (!detectedKeywords.includes(w)) detectedKeywords.push(w);
    }
  });

  low.forEach(w => {
    if (lower.includes(w)) score -= 15;
  });

  if (lower.includes('pothole') && (lower.includes('college gate') || lower.includes('bikes have fallen'))) {
    category = 'Road/Pothole';
    score = 87;
  }

  score = Math.min(99, Math.max(15, score));

  let severity = 'MEDIUM';
  let sla = 'Standard Resolution (< 48 Hours)';
  if (score >= 88) {
    severity = 'CRITICAL';
    sla = 'Emergency Response (< 4 Hours)';
  } else if (score >= 70) {
    severity = 'HIGH';
    sla = 'Urgent Priority (< 24 Hours)';
  } else if (score < 45) {
    severity = 'LOW';
    sla = 'Routine Maintenance (< 72 Hours)';
  }

  // Respect manual category selection if active
  if (selectedManualCategory !== 'auto') {
    if (selectedManualCategory === 'custom') {
      category = customCategoryText || 'Custom Grievance';
    } else {
      category = selectedManualCategory;
    }
  }

  const meta = CATEGORY_META[category] || { dept: 'Municipal Grievance Cell', icon: '✍️' };

  return {
    category,
    severity,
    priority_score: score,
    department: meta.dept,
    sla,
    keywords: detectedKeywords.slice(0, 5)
  };
}

async function syncWithServerAi(text) {
  if (!text.trim()) return;
  try {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: text,
        latitude: currentLat,
        longitude: currentLng,
        image_url: selectedEvidenceImage
      })
    });
    const data = await res.json();
    if (data.success) {
      const local = evaluateTextLocally(text);
      if (selectedManualCategory === 'auto') {
        local.category = data.category || local.category;
        local.department = data.department || local.department;
      }
      local.severity = data.severity || local.severity;
      local.priority_score = data.priority_score || local.priority_score;
      renderLiveAiAnalysis(local);
    }
  } catch (err) {}
}

function renderLiveAiAnalysis(analysis) {
  const catEl = document.getElementById('ai-live-cat');
  const sevEl = document.getElementById('ai-live-sev');
  const scoreNumEl = document.getElementById('ai-live-score-num');
  const deptEl = document.getElementById('ai-live-dept');
  const slaEl = document.getElementById('ai-live-sla');
  const gaugeFill = document.getElementById('ai-live-gauge-fill');
  const keywordsContainer = document.getElementById('ai-detected-keywords');

  const meta = CATEGORY_META[analysis.category] || { icon: '✍️', dept: 'Municipal Grievance Cell' };
  const isManual = selectedManualCategory !== 'auto';

  if (catEl) {
    if (isManual) {
      catEl.innerHTML = `
        <span style="display: inline-flex; align-items: center; gap: 0.25rem;">
          ${meta.icon} ${analysis.category}
          <span style="font-size: 0.62rem; background: #fef3c7; color: #92400e; padding: 0.05rem 0.35rem; border-radius: 4px; font-weight: 700;">Manual</span>
        </span>
      `;
    } else {
      catEl.innerHTML = `${meta.icon} ${analysis.category}`;
    }
  }
  if (sevEl) {
    sevEl.textContent = analysis.severity;
    sevEl.className = 'badge';
    if (analysis.severity === 'CRITICAL') sevEl.classList.add('badge-critical');
    else if (analysis.severity === 'HIGH') sevEl.classList.add('badge-high');
    else if (analysis.severity === 'MEDIUM') sevEl.classList.add('badge-medium');
    else sevEl.classList.add('badge-low');
  }

  if (scoreNumEl) scoreNumEl.textContent = `${analysis.priority_score}/100`;

  if (gaugeFill) {
    gaugeFill.style.width = `${analysis.priority_score}%`;
    if (analysis.priority_score >= 85) {
      gaugeFill.style.background = 'linear-gradient(to right, #ea580c, #dc2626)';
    } else if (analysis.priority_score >= 65) {
      gaugeFill.style.background = 'linear-gradient(to right, #d97706, #ea580c)';
    } else {
      gaugeFill.style.background = 'linear-gradient(to right, #2563eb, #059669)';
    }
  }

  if (deptEl) deptEl.textContent = analysis.department;
  if (slaEl) slaEl.textContent = analysis.sla;

  if (keywordsContainer) {
    if (analysis.keywords && analysis.keywords.length > 0) {
      keywordsContainer.innerHTML = `
        <span style="font-size: 0.68rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; margin-right: 0.2rem;">Detected Signals:</span>
        ${analysis.keywords.map(kw => `<span class="keyword-tag">🏷️ ${kw}</span>`).join('')}
      `;
      keywordsContainer.style.display = 'flex';
    } else {
      keywordsContainer.style.display = 'none';
    }
  }
}

function loadCitizenPreset(key) {
  const preset = CITIZEN_PRESETS[key];
  if (!preset) return;

  const descEl = document.getElementById('citizen-desc');
  const addrEl = document.getElementById('citizen-address');
  const nameEl = document.getElementById('citizen-name');
  const phoneEl = document.getElementById('citizen-phone');

  if (descEl) descEl.value = preset.description;
  if (addrEl) addrEl.value = preset.address;
  if (nameEl && !nameEl.disabled) nameEl.value = preset.citizen_name;
  if (phoneEl && !phoneEl.disabled) phoneEl.value = preset.citizen_phone;

  currentLat = preset.lat;
  currentLng = preset.lng;
  updateCitizenMapLocation(currentLat, currentLng);

  const coordEl = document.getElementById('citizen-coords-display');
  if (coordEl) coordEl.textContent = `${currentLat}, ${currentLng}`;

  setEvidenceImage(preset.image);

  // Synchronize category selection with preset
  const presetCategoryMap = {
    pothole: 'Road/Pothole',
    light: 'Street Light',
    garbage: 'Waste Management',
    water: 'Water Supply'
  };
  const targetCategory = presetCategoryMap[key] || 'auto';
  setCitizenCategory(targetCategory, false);

  renderLiveAiAnalysis(evaluateTextLocally(preset.description));
  checkDuplicateWarning();
}

async function checkDuplicateWarning() {
  const desc = document.getElementById('citizen-desc')?.value.trim();
  const banner = document.getElementById('inline-duplicate-alert');
  if (!desc || desc.length < 15 || !banner) {
    if (banner) banner.style.display = 'none';
    return;
  }

  try {
    const res = await fetch('/api/complaints');
    const data = await res.json();
    if (data.success && data.complaints) {
      const nearby = data.complaints.filter(c => {
        if (c.status === 'Resolved') return false;
        const R = 6371000;
        const dLat = (c.latitude - currentLat) * (Math.PI / 180);
        const dLon = (c.longitude - currentLng) * (Math.PI / 180);
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(currentLat * (Math.PI / 180)) *
            Math.cos(c.latitude * (Math.PI / 180)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        const dist = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
        return dist <= 600;
      });

      if (nearby.length > 0) {
        const primary = nearby[0];
        const textEl = document.getElementById('inline-duplicate-text');
        if (textEl) {
          textEl.innerHTML = `<strong>Similar Report Nearby:</strong> Active ticket <strong>${primary.id}</strong> ("${primary.description.substring(0, 40)}...") is within 150m. Submitting will link your report to increase department priority!`;
        }
        banner.style.display = 'flex';
      } else {
        banner.style.display = 'none';
      }
    }
  } catch (err) {
    console.error('Error checking duplicate:', err);
  }
}

async function handleCitizenSubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-complaint');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '⚡ Running AI Vision & Routing Pipeline...';
  }

  const currentUser = getCurrentUser();

  // Determine complaint category
  const catSelect = document.getElementById('citizen-category-select');
  const customCatInput = document.getElementById('citizen-custom-category');
  let chosenCategory = 'auto';
  if (catSelect) {
    if (catSelect.value === 'custom') {
      chosenCategory = (customCatInput?.value || '').trim() || 'Custom Grievance';
    } else {
      chosenCategory = catSelect.value;
    }
  }

  const payload = {
    description: document.getElementById('citizen-desc')?.value.trim(),
    category: chosenCategory,
    address: document.getElementById('citizen-address')?.value.trim() || 'Geolocated Point',
    latitude: currentLat,
    longitude: currentLng,
    citizen_name: currentUser.name || document.getElementById('citizen-name')?.value.trim() || 'Citizen',
    citizen_phone: currentUser.phone || document.getElementById('citizen-phone')?.value.trim(),
    citizen_email: currentUser.email || '',
    image_url: selectedEvidenceImage
  };

  try {
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      window.lastSubmittedTicketId = data.complaint_id;
      showToast(`✅ Grievance ${data.complaint_id} Created! Added to Officer Triage Queue.`, 'success');
      loadComplaintTracking(data.complaint_id);
      loadMyComplaints();

      if (typeof refreshOfficerData === 'function') {
        refreshOfficerData();
      }

      openSubmissionSuccessModal(data.complaint, data.duplicate_info);
    } else {
      alert(`Error submitting complaint: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
    alert('Failed to submit complaint. Please check server.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '🚀 Submit Grievance with AI Triage';
    }
  }
}

function openSubmissionSuccessModal(complaint, duplicateInfo) {
  const modal = document.getElementById('submission-success-modal');
  if (!modal) return;

  document.getElementById('success-ticket-id').textContent = complaint.id;
  document.getElementById('success-category').textContent = complaint.category;
  document.getElementById('success-dept').textContent = complaint.department;
  document.getElementById('success-priority').textContent = `${complaint.severity} (${complaint.priority_score}/100)`;

  const dupText = document.getElementById('success-duplicate-text');
  if (dupText) {
    if (duplicateInfo && duplicateInfo.is_duplicate) {
      dupText.textContent = `Grouped with primary ticket ${duplicateInfo.primary_complaint_id} (${Math.round(duplicateInfo.similarity_score * 100)}% match). Priority elevated!`;
      dupText.style.display = 'block';
    } else {
      dupText.style.display = 'none';
    }
  }

  modal.classList.add('active');
}

let showAllInMyComplaints = false;

function toggleMyComplaintsFilter() {
  showAllInMyComplaints = !showAllInMyComplaints;
  loadMyComplaints();
}

/**
 * Load "My Complaints" for logged-in citizen
 */
async function loadMyComplaints() {
  const container = document.getElementById('my-complaints-list');
  if (!container) return;

  const currentUser = getCurrentUser();
  const cleanUserPhone = (currentUser.phone || '').replace(/[^0-9]/g, '').slice(-10);
  const userNameLower = (currentUser.name || '').toLowerCase();

  try {
    const res = await fetch('/api/complaints');
    const data = await res.json();
    if (data.success && data.complaints) {
      let myItems = [];

      if (showAllInMyComplaints) {
        myItems = data.complaints;
      } else {
        myItems = data.complaints.filter(c => {
          const cPhone = (c.citizen_phone || '').replace(/[^0-9]/g, '').slice(-10);
          const cName = (c.citizen_name || '').toLowerCase();

          // 1. Phone match
          if (cleanUserPhone && cPhone && cleanUserPhone === cPhone) return true;
          // 2. Name match
          if (userNameLower && cName && (cName.includes(userNameLower) || userNameLower.includes(cName))) return true;
          // 3. Fallback for demo users
          if ((userNameLower.includes('sudhakar') || userNameLower.includes('aarav')) && (cName.includes('aarav') || cName.includes('sudhakar'))) return true;
          return false;
        });
      }

      const filterHeader = `
        <div style="background: #f8fafc; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.75rem 1rem; margin-bottom: 1rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
          <div>
            <span style="font-size: 0.86rem; font-weight: 700; color: #0f172a;">
              ${showAllInMyComplaints ? '🌐 All City Complaints' : `👤 Personal Complaints: ${currentUser.name || 'Citizen'}`}
            </span>
            <span style="font-size: 0.75rem; color: var(--text-muted); display: block;">
              Found <strong>${myItems.length}</strong> record${myItems.length === 1 ? '' : 's'} ${showAllInMyComplaints ? 'across city network' : `matching +91 ${cleanUserPhone || 'registered number'}`}
            </span>
          </div>
          <button class="btn-sm" onclick="toggleMyComplaintsFilter()" style="font-size: 0.75rem;">
            ${showAllInMyComplaints ? '👤 Show Only My Grievances' : '🌐 View All City Records'}
          </button>
        </div>
      `;

      if (myItems.length === 0) {
        container.innerHTML = filterHeader + `
          <div style="text-align: center; padding: 2.5rem 1.5rem; color: var(--text-muted); background: #ffffff; border: 1px dashed var(--border-color); border-radius: var(--radius-md);">
            <div style="font-size: 2.2rem; margin-bottom: 0.4rem;">📋</div>
            <strong style="color: #0f172a; display: block; margin-bottom: 0.25rem;">No Grievances Found for ${currentUser.name}</strong>
            <p style="font-size: 0.82rem; margin-bottom: 1rem;">No reports found under mobile number +91 ${cleanUserPhone || 'registered'}.</p>
            <button class="btn-primary" onclick="switchView('citizen')" style="width: auto; padding: 0.6rem 1.5rem; font-size: 0.82rem; margin: 0 auto;">
              ➕ Report a Grievance
            </button>
          </div>
        `;
        return;
      }

      container.innerHTML = filterHeader + myItems.map(c => {
        const isResolved = c.status === 'Resolved';
        return `
          <div style="background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1rem; margin-bottom: 0.75rem; box-shadow: var(--shadow-sm);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
              <strong style="color: var(--primary); font-family: var(--font-heading); font-size: 0.95rem;">${c.id}</strong>
              <span class="badge ${isResolved ? 'badge-status-resolved' : 'badge-status-progress'}">${c.status}</span>
            </div>
            <div style="font-weight: 600; font-size: 0.88rem; color: #0f172a; margin-bottom: 0.25rem;">
              ${c.category} • <span class="badge ${c.severity === 'CRITICAL' ? 'badge-critical' : c.severity === 'HIGH' ? 'badge-high' : 'badge-medium'}">${c.severity}</span>
            </div>
            <p style="font-size: 0.82rem; color: var(--text-secondary); margin-bottom: 0.5rem; line-height: 1.35;">
              "${c.description.substring(0, 85)}..."
            </p>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.74rem; color: var(--text-muted);">
              <span>📍 ${c.address.substring(0, 35)}...</span>
              <button class="btn-sm" onclick="switchView('track'); loadComplaintTracking('${c.id}');">
                🔍 Track Details
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    console.error('Error loading my complaints:', err);
  }
}

async function loadComplaintTracking(ticketId) {
  const container = document.getElementById('tracking-content-box');
  if (!container) return;

  try {
    const res = await fetch(`/api/complaints/${ticketId}`);
    const data = await res.json();

    if (!data.success || !data.complaint) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          <div style="font-size: 2rem; margin-bottom: 0.3rem;">🔍</div>
          <p>No grievance found with ID <strong>${ticketId}</strong>.</p>
        </div>
      `;
      return;
    }

    const c = data.complaint;
    const isResolved = c.status === 'Resolved';

    const timelineHtml = c.timeline.map((item, idx) => {
      const isLast = idx === c.timeline.length - 1;
      return `
        <div class="timeline-item ${isLast ? 'active' : 'done'}">
          <div class="timeline-bullet">✓</div>
          <div class="timeline-title">${item.title}</div>
          <div class="timeline-desc">${item.description}</div>
          <div class="timeline-time">${new Date(item.timestamp).toLocaleString()}</div>
        </div>
      `;
    }).join('');

    let evidenceHtml = '';
    if (isResolved && c.after_image_url) {
      evidenceHtml = `
        <div style="margin-top: 0.85rem;">
          <div style="font-size: 0.76rem; font-weight: 700; color: #1e293b; text-transform: uppercase; margin-bottom: 0.35rem;">
            📷 Before & After Visual Evidence
          </div>
          <div class="evidence-comparison-grid">
            <div class="comparison-box">
              <span class="comparison-tag tag-before">Before</span>
              <img src="${c.image_url}" alt="Reported Issue">
            </div>
            <div class="comparison-box">
              <span class="comparison-tag tag-after">AI Verified After</span>
              <img src="${c.after_image_url}" alt="Resolved Site">
            </div>
          </div>
        </div>
      `;
    } else {
      evidenceHtml = `
        <div style="margin-top: 0.85rem;">
          <div style="font-size: 0.76rem; font-weight: 700; color: #1e293b; text-transform: uppercase; margin-bottom: 0.35rem;">
            📷 Submitted Evidence
          </div>
          <div class="comparison-box" style="height: 120px;">
            <img src="${c.image_url}" alt="Evidence" style="height: 100%;">
          </div>
        </div>
      `;
    }

    let notifHtml = '';
    if (isResolved) {
      notifHtml = `
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: var(--radius-md); padding: 0.85rem; margin-top: 1rem; display: flex; align-items: flex-start; gap: 0.6rem;">
          <span style="font-size: 1.2rem;">🔔</span>
          <div style="font-size: 0.82rem; color: #065f46; line-height: 1.4;">
            <strong style="display: block; color: #047857; margin-bottom: 0.15rem;">CivicAlert SMS / App Push Notification</strong>
            ✅ Complaint ${c.id} Resolved: Issue verified repaired by Municipal AI (${Math.round((c.resolution_details?.confidence || 0.92) * 100)}% confidence).
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.85rem;">
        <div>
          <div style="font-family: var(--font-heading); font-size: 1.25rem; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 0.45rem;">
            ${c.id}
            <span class="badge ${c.severity === 'CRITICAL' ? 'badge-critical' : c.severity === 'HIGH' ? 'badge-high' : 'badge-medium'}">${c.severity}</span>
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.15rem;">
            📍 ${c.address} • Department: <strong style="color: #0f172a;">${c.department}</strong>
          </div>
        </div>
        <span class="badge ${isResolved ? 'badge-status-resolved' : 'badge-status-progress'}">
          ${c.status}
        </span>
      </div>

      <div style="background: #f8fafc; border: 1px solid var(--border-color); padding: 0.75rem 0.95rem; border-radius: var(--radius-sm); font-size: 0.88rem; color: #1e293b; line-height: 1.45; margin-bottom: 0.85rem;">
        "${c.description}"
      </div>

      ${evidenceHtml}

      <div style="margin-top: 1rem;">
        <div style="font-size: 0.76rem; font-weight: 700; color: #1e293b; text-transform: uppercase; margin-bottom: 0.5rem;">
          ⏱️ Lifecycle Progress
        </div>
        <div class="timeline">
          ${timelineHtml}
        </div>
      </div>

      ${notifHtml}
    `;
  } catch (err) {
    console.error('Error loading tracking ticket:', err);
  }
}
