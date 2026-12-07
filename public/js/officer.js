/**
 * Officer Dashboard Controller
 * Handles:
 * - KPI Metrics retrieval & rendering
 * - Multi-criteria Filtering & Search
 * - Municipal Map pins synchronization
 * - Complaint Inspection Modal with AI Dossier
 * - Resolution Evidence submission & AI Verification
 */

let activeComplaints = [];
let selectedComplaintId = null;
let selectedResolutionImage = '/assets/presets/pothole_after.svg';

function initOfficerDashboard() {
  // Search & Filter listeners
  const searchInput = document.getElementById('officer-search');
  const deptSelect = document.getElementById('filter-department');
  const prioritySelect = document.getElementById('filter-priority');
  const statusTabs = document.querySelectorAll('.status-tab-btn');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(window.officerSearchTimer);
      window.officerSearchTimer = setTimeout(refreshOfficerData, 300);
    });
  }

  if (deptSelect) deptSelect.addEventListener('change', refreshOfficerData);
  if (prioritySelect) prioritySelect.addEventListener('change', refreshOfficerData);

  statusTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      statusTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      refreshOfficerData();
    });
  });

  // Modal close buttons
  document.querySelectorAll('.modal-close-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
    });
  });

  // Resolution image presets
  document.querySelectorAll('.resolution-preset-thumb').forEach(thumb => {
    thumb.addEventListener('click', () => {
      document.querySelectorAll('.resolution-preset-thumb').forEach(t => t.classList.remove('active'));
      thumb.classList.add('active');
      selectedResolutionImage = thumb.getAttribute('data-img');
      const preview = document.getElementById('resolution-preview-img');
      if (preview) preview.src = selectedResolutionImage;
    });
  });

  // Resolution submission button
  const resolveBtn = document.getElementById('btn-confirm-resolve');
  if (resolveBtn) {
    resolveBtn.addEventListener('click', handleResolutionSubmit);
  }

  // Auto-sync polling every 3.5 seconds for instant real-time updates
  if (!window.officerAutoSyncInterval) {
    window.officerAutoSyncInterval = setInterval(() => {
      if (typeof currentView !== 'undefined' && currentView === 'officer') {
        refreshOfficerData(true);
      }
    }, 3500);
  }

  // Initial load
  refreshOfficerData();
}

let lastKnownComplaintCount = 0;

async function refreshOfficerData(isSilent = false) {
  await fetchKpis(isSilent);
  await fetchComplaints(isSilent);
}

async function fetchKpis(isSilent = false) {
  try {
    const res = await fetch('/api/dashboard/stats');
    const data = await res.json();
    if (data.success) {
      const currentCount = data.total_complaints || 0;
      if (isSilent && lastKnownComplaintCount > 0 && currentCount > lastKnownComplaintCount) {
        showToast(`🔔 ${currentCount - lastKnownComplaintCount} new grievance(s) received from citizens!`, 'success');
      }
      lastKnownComplaintCount = currentCount;

      const totalEl = document.getElementById('kpi-total');
      const pendingEl = document.getElementById('kpi-pending');
      const progressEl = document.getElementById('kpi-progress');
      const resolvedEl = document.getElementById('kpi-resolved');
      const highRiskEl = document.getElementById('kpi-high-risk');
      const rateEl = document.getElementById('kpi-rate');

      if (totalEl) totalEl.textContent = data.total_complaints || 0;
      if (pendingEl) pendingEl.textContent = data.pending || 0;
      if (progressEl) progressEl.textContent = data.in_progress || 0;
      if (resolvedEl) resolvedEl.textContent = data.resolved || 0;
      if (highRiskEl) highRiskEl.textContent = data.high_priority || 0;
      if (rateEl) rateEl.textContent = `${data.resolution_rate || 0}%`;
    }
  } catch (err) {
    if (!isSilent) console.error('Error fetching dashboard KPIs:', err);
  }
}

async function fetchComplaints(isSilent = false) {
  const search = document.getElementById('officer-search')?.value.trim() || '';
  const dept = document.getElementById('filter-department')?.value || '';
  const prio = document.getElementById('filter-priority')?.value || '';
  const activeStatusTab = document.querySelector('.status-tab-btn.active');
  const status = activeStatusTab ? activeStatusTab.getAttribute('data-status') : '';

  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (dept) params.append('department', dept);
  if (prio) params.append('priority', prio);
  if (status && status !== 'all') params.append('status', status);

  try {
    const res = await fetch(`/api/complaints?${params.toString()}`);
    const data = await res.json();

    if (data.success) {
      activeComplaints = data.complaints || [];
      renderComplaintsGrid(activeComplaints);
      // Initialize or update Leaflet map
      if (!officerMap) {
        initOfficerOverviewMap('officer-city-map', activeComplaints, openComplaintModal);
      } else {
        renderOfficerMapPins(activeComplaints, openComplaintModal);
      }
    }
  } catch (err) {
    if (!isSilent) console.error('Error fetching complaints list:', err);
  }
}

function renderComplaintsGrid(complaints) {
  const grid = document.getElementById('officer-complaints-grid');
  if (!grid) return;

  if (complaints.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">📋</div>
        <h3>No complaints match the selected filter</h3>
        <p>Try adjusting your search criteria or filter options.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = complaints.map(c => {
    const isResolved = c.status === 'Resolved';
    const borderClass = c.severity === 'CRITICAL' ? 'critical-border' : c.severity === 'HIGH' ? 'high-border' : '';
    const badgePriority = c.severity === 'CRITICAL' ? 'badge-critical' : c.severity === 'HIGH' ? 'badge-high' : c.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low';
    const badgeStatus = isResolved ? 'badge-status-resolved' : c.status === 'In Progress' ? 'badge-status-progress' : 'badge-status-assigned';

    let duplicateTag = '';
    if (c.duplicates_count && c.duplicates_count > 0) {
      duplicateTag = `<div class="duplicate-cluster-tag">👥 +${c.duplicates_count} linked reports</div>`;
    } else if (c.parent_complaint_id) {
      duplicateTag = `<div class="duplicate-cluster-tag">🔗 Clustered with ${c.parent_complaint_id}</div>`;
    }

    const isRecentlyCreated = (Date.now() - new Date(c.created_at).getTime() < 15 * 60 * 1000) || (window.lastSubmittedTicketId && window.lastSubmittedTicketId === c.id);
    const newBadge = isRecentlyCreated ? `<span class="badge" style="background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-weight: 700;">✨ NEW</span>` : '';

    return `
      <div class="complaint-card-clean ${borderClass}" onclick="openComplaintModal('${c.id}')">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
            <strong style="color: var(--primary); font-family: var(--font-heading); font-size: 0.95rem;">${c.id}</strong>
            <div style="display: flex; gap: 0.35rem; align-items: center;">
              ${newBadge}
              <span class="badge ${badgePriority}">${c.severity} (${c.priority_score})</span>
              <span class="badge ${badgeStatus}">${c.status}</span>
            </div>
          </div>

          <h4 style="font-size: 0.92rem; font-weight: 700; color: #0f172a; margin-bottom: 0.3rem;">
            ${c.category}
          </h4>

          <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.4; margin-bottom: 0.6rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
            "${c.description}"
          </p>

          ${duplicateTag}
        </div>

        <div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.35rem; margin-bottom: 0.75rem; font-size: 0.72rem; color: var(--text-muted);">
            <div>📍 ${c.address.substring(0, 26)}...</div>
            <div>🏛️ ${c.department.replace(' Department', '')}</div>
            <div>👤 ${c.citizen_name || 'Citizen'}</div>
            <div>⏱️ ${new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>

          <button class="btn-sm" style="width: 100%; justify-content: center;" onclick="event.stopPropagation(); openComplaintModal('${c.id}')">
            🔍 Review Dossier & Resolve
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function openComplaintModal(id) {
  selectedComplaintId = id;
  const modal = document.getElementById('officer-detail-modal');
  if (!modal) return;

  try {
    const res = await fetch(`/api/complaints/${id}`);
    const data = await res.json();
    if (!data.success || !data.complaint) return;

    const c = data.complaint;
    const isResolved = c.status === 'Resolved';

    // Populate header
    document.getElementById('modal-ticket-id').textContent = c.id;
    document.getElementById('modal-status-badge').textContent = c.status;
    document.getElementById('modal-status-badge').className = `badge ${isResolved ? 'badge-status-resolved' : 'badge-status-progress'}`;

    // Populate Left column: Details
    document.getElementById('modal-desc').textContent = `"${c.description}"`;
    document.getElementById('modal-evidence-img').src = c.image_url;
    document.getElementById('modal-address').textContent = c.address;
    document.getElementById('modal-citizen').textContent = `${c.citizen_name} (${c.citizen_phone || 'N/A'})`;

    // Linked / Duplicate reports
    const dupBox = document.getElementById('modal-duplicates-list');
    if (dupBox) {
      if (c.related_records && c.related_records.length > 0) {
        dupBox.innerHTML = c.related_records.map(rel => `
          <div style="background: rgba(15, 23, 42, 0.5); padding: 0.5rem 0.75rem; border-radius: 6px; margin-bottom: 0.35rem; font-size: 0.78rem;">
            <strong>${rel.id}</strong>: "${rel.description.substring(0, 40)}..." (Citizen: ${rel.citizen_name})
          </div>
        `).join('');
      } else {
        dupBox.innerHTML = `<span style="font-size: 0.78rem; color: var(--text-muted);">No duplicates reported for this issue.</span>`;
      }
    }

    // Populate Right column: AI Dossier
    document.getElementById('modal-ai-cat').textContent = c.category;
    document.getElementById('modal-ai-dept').textContent = c.department;
    document.getElementById('modal-ai-confidence').textContent = `${Math.round(c.confidence * 100)}%`;
    document.getElementById('modal-ai-score').textContent = `${c.priority_score}/100`;
    document.getElementById('modal-ai-score-bar').style.width = `${c.priority_score}%`;
    document.getElementById('modal-ai-reasoning').textContent = c.reasoning;

    const riskBox = document.getElementById('modal-ai-risks');
    if (riskBox) {
      riskBox.innerHTML = (c.risk_factors || []).map(r => `<li>${r}</li>`).join('');
    }

    // Status action buttons
    const btnProgress = document.getElementById('btn-mark-progress');
    const resolutionSection = document.getElementById('resolution-workflow-section');
    const resolvedResultBox = document.getElementById('resolved-result-box');

    if (btnProgress) {
      btnProgress.style.display = isResolved || c.status === 'In Progress' ? 'none' : 'inline-flex';
      btnProgress.onclick = () => updateComplaintStatus(c.id, 'In Progress');
    }

    if (isResolved) {
      if (resolutionSection) resolutionSection.style.display = 'none';
      if (resolvedResultBox) {
        resolvedResultBox.style.display = 'block';
        document.getElementById('resolved-after-img').src = c.after_image_url || '/assets/presets/pothole_after.svg';
        document.getElementById('resolved-notes').textContent = c.resolution_details?.notes || 'Issue verified and resolved.';
        document.getElementById('resolved-confidence-val').textContent = `${Math.round((c.resolution_details?.confidence || 0.92) * 100)}%`;
      }
    } else {
      if (resolutionSection) resolutionSection.style.display = 'block';
      if (resolvedResultBox) resolvedResultBox.style.display = 'none';
      // Pick matching resolution preset based on category
      autoPickResolutionPreset(c.category);
    }

    modal.classList.add('active');
  } catch (err) {
    console.error('Error opening complaint modal:', err);
  }
}

function autoPickResolutionPreset(category) {
  let presetImg = '/assets/presets/pothole_after.svg';
  let remarksText = 'Pothole filled with fresh bitumen tarmac mixture. Surface compressed and leveled with road roller.';

  if (category.includes('Waste')) {
    presetImg = '/assets/presets/garbage_after.svg';
    remarksText = 'Compactor sanitation truck deployed. Overflowing dump cleared, disinfected and pavement washed.';
  } else if (category.includes('Light')) {
    presetImg = '/assets/presets/light_after.svg';
    remarksText = 'Technician replaced burned LED ballast and wiring. Street lamp verified operational with full illumination.';
  } else if (category.includes('Water')) {
    presetImg = '/assets/presets/water_after.svg';
    remarksText = 'Ruptured section isolated and repaired with high-pressure reinforced sleeve. Zero water leakage detected.';
  }

  selectedResolutionImage = presetImg;
  const preview = document.getElementById('resolution-preview-img');
  const remarksInput = document.getElementById('resolution-remarks');

  if (preview) preview.src = presetImg;
  if (remarksInput) remarksInput.value = remarksText;
}

async function updateComplaintStatus(id, newStatus) {
  try {
    const currentOfficer = (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
    const officerName = currentOfficer?.name || 'Inspector R. K. Verma';

    const res = await fetch(`/api/complaints/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        officer_name: officerName
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Status updated to ${newStatus} for ${id}`, 'success');
      openComplaintModal(id);
      refreshOfficerData();
    }
  } catch (err) {
    console.error('Error updating status:', err);
  }
}

async function handleResolutionSubmit() {
  if (!selectedComplaintId) return;

  const btn = document.getElementById('btn-confirm-resolve');
  const remarks = document.getElementById('resolution-remarks')?.value.trim();

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '🤖 Running AI Visual Verification...';
  }

  try {
    const currentOfficer = (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
    const officerName = currentOfficer?.name || 'Inspector R. K. Verma';

    const res = await fetch(`/api/complaints/${selectedComplaintId}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        remarks: remarks || 'Repaired and restored to safety standards.',
        after_image: selectedResolutionImage,
        officer_name: officerName
      })
    });
    const data = await res.json();

    if (data.success) {
      showToast(`✅ ${selectedComplaintId} Resolved! AI Verification Confidence: ${Math.round(data.verification.confidence * 100)}%`, 'success');
      // Show citizen notification simulation toast
      setTimeout(() => {
        showToast(`📲 Citizen Notified: "${data.citizen_notification.message}"`, 'success');
      }, 1200);

      // Re-render modal in resolved state
      openComplaintModal(selectedComplaintId);
      refreshOfficerData();

      // If citizen tracking view is showing this ticket, update it!
      if (typeof loadComplaintTracking === 'function') {
        loadComplaintTracking(selectedComplaintId);
      }
    } else {
      alert(`Resolution error: ${data.error}`);
    }
  } catch (err) {
    console.error('Resolution failed:', err);
    alert('Failed to resolve complaint.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '✅ Run AI Verification & Resolve Ticket';
    }
  }
}
