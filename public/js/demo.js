/**
 * Guided Hackathon Demo Stepper
 * Orchestrates the exact 8-step workflow defined in Section 6:
 * 1. Citizen Submits (College Gate Pothole)
 * 2. AI Analyzes (Road/Pothole, High, 87 score)
 * 3. Department Routing (Roads Department)
 * 4. Ticket Generated (CMP-1048)
 * 5. Officer Dashboard View
 * 6. Officer Resolves (Uploads after-repair photo)
 * 7. AI Verifies (92% Confidence)
 * 8. Citizen Receives Update
 */

let currentDemoStep = 1;
let autoPlayTimer = null;

const DEMO_STEPS = [
  {
    step: 1,
    title: '1. Citizen Submits Grievance',
    description: 'Citizen reports: "There is a huge pothole outside the college gate. Several bikes have fallen here." with photo & location.',
    action: () => {
      switchView('citizen');
      loadCitizenPreset('pothole');
      const input = document.getElementById('citizen-desc');
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        highlightElement(input);
      }
    }
  },
  {
    step: 2,
    title: '2. Real-Time AI Analysis',
    description: 'Instant NLP & Visual classification: Category: Road/Pothole | Severity: HIGH | Priority Score: 87/100 | Risk signals detected.',
    action: () => {
      switchView('citizen');
      const panel = document.getElementById('realtime-ai-panel');
      if (panel) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        highlightElement(panel);
      }
    }
  },
  {
    step: 3,
    title: '3. Automated Department Routing',
    description: 'AI automatically routes the issue to the Roads Department with high-priority SLA response (< 24 Hours).',
    action: () => {
      switchView('citizen');
      const dept = document.getElementById('ai-live-dept');
      if (dept) highlightElement(dept.parentElement);
    }
  },
  {
    step: 4,
    title: '4. Ticket Clustered & Generated (CMP-1048)',
    description: 'System assigns Ticket CMP-1048 and groups it with duplicate report CMP-1045 to escalate field repair priority.',
    action: () => {
      switchView('track');
      loadComplaintTracking('CMP-1048');
      const trackCard = document.getElementById('tracking-content-box');
      if (trackCard) {
        trackCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        highlightElement(trackCard);
      }
    }
  },
  {
    step: 5,
    title: '5. Municipal Officer Inspection',
    description: 'Officer opens the ticket on GIS city map, inspects photographic evidence, location coordinates, and AI risk breakdown.',
    action: () => {
      switchView('officer');
      refreshOfficerData().then(() => {
        setTimeout(() => openComplaintModal('CMP-1048'), 350);
      });
    }
  },
  {
    step: 6,
    title: '6. Officer Submits Repair Evidence',
    description: 'Field crew repairs the crater. Officer selects after-repair photo and enters asphalt leveling remarks.',
    action: () => {
      switchView('officer');
      openComplaintModal('CMP-1048');
      setTimeout(() => {
        autoPickResolutionPreset('Road/Pothole');
        const resBox = document.getElementById('resolution-workflow-section');
        if (resBox) {
          resBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          highlightElement(resBox);
        }
      }, 400);
    }
  },
  {
    step: 7,
    title: '7. AI Resolution Verification',
    description: 'AI vision inspects repair quality, confirms bituminous leveling, and computes a 92% verification confidence score.',
    action: () => {
      switchView('officer');
      handleResolutionSubmit();
    }
  },
  {
    step: 8,
    title: '8. Citizen Receives Verified Update',
    description: 'Citizen receives automated CivicAlert: "✅ Complaint CMP-1048 Resolved. The reported pothole has been repaired." Closed loop complete!',
    action: () => {
      switchView('track');
      loadComplaintTracking('CMP-1048');
      showToast('📲 Citizen Notification: ✅ Complaint CMP-1048 Resolved. Pothole filled and surface leveled.', 'success');
      const trackCard = document.getElementById('tracking-content-box');
      if (trackCard) trackCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
];

function initGuidedDemo() {
  updateDemoDisplay();

  const prevBtn = document.getElementById('btn-demo-prev');
  const nextBtn = document.getElementById('btn-demo-next');
  const playBtn = document.getElementById('btn-demo-play');
  const resetBtn = document.getElementById('btn-demo-reset');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (currentDemoStep > 1) goToDemoStep(currentDemoStep - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (currentDemoStep < DEMO_STEPS.length) {
        goToDemoStep(currentDemoStep + 1);
      } else {
        goToDemoStep(1);
      }
    });
  }

  if (playBtn) playBtn.addEventListener('click', toggleAutoPlay);
  if (resetBtn) resetBtn.addEventListener('click', resetAllDemoData);
}

function updateDemoDisplay() {
  const current = DEMO_STEPS[currentDemoStep - 1];

  const titleEl = document.getElementById('demo-step-title');
  const descEl = document.getElementById('demo-step-desc');
  const badgeEl = document.getElementById('demo-step-indicator');

  if (titleEl) titleEl.textContent = current.title;
  if (descEl) descEl.textContent = current.description;
  if (badgeEl) badgeEl.textContent = `Step ${current.step} of 8`;

  // Update step dots
  const dotsContainer = document.getElementById('demo-step-dots');
  if (dotsContainer) {
    dotsContainer.innerHTML = DEMO_STEPS.map(s => `
      <span style="
        width: 8px;
        height: 8px;
        border-radius: 50%;
        display: inline-block;
        background: ${s.step === currentDemoStep ? '#818cf8' : s.step < currentDemoStep ? '#34d399' : 'rgba(255,255,255,0.2)'};
        transition: all 0.2s ease;
      "></span>
    `).join('');
  }

  current.action();
}

function goToDemoStep(stepNum) {
  currentDemoStep = stepNum;
  updateDemoDisplay();
}

function toggleAutoPlay() {
  const playBtn = document.getElementById('btn-demo-play');
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
    if (playBtn) playBtn.innerHTML = '▶️ Auto Play';
    showToast('Auto-play paused.', 'info');
  } else {
    if (playBtn) playBtn.innerHTML = '⏸️ Pause';
    showToast('▶️ Demo Auto-play running (4s per step)', 'info');
    autoPlayTimer = setInterval(() => {
      if (currentDemoStep < DEMO_STEPS.length) {
        goToDemoStep(currentDemoStep + 1);
      } else {
        clearInterval(autoPlayTimer);
        autoPlayTimer = null;
        if (playBtn) playBtn.innerHTML = '▶️ Auto Play';
      }
    }, 4200);
  }
}

async function resetAllDemoData() {
  try {
    const res = await fetch('/api/demo/seed', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast('🔄 Demo database reset to fresh default state!', 'success');
      currentDemoStep = 1;
      updateDemoDisplay();
      if (typeof refreshOfficerData === 'function') refreshOfficerData();
    }
  } catch (err) {
    console.error('Error resetting demo seed:', err);
  }
}

function highlightElement(el) {
  if (!el) return;
  el.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
  el.style.boxShadow = '0 0 20px rgba(99, 102, 241, 0.6)';
  el.style.borderColor = '#818cf8';
  setTimeout(() => {
    el.style.boxShadow = '';
    el.style.borderColor = '';
  }, 2000);
}
