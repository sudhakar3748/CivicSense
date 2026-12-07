/**
 * Civic Complaint AI — Main App Coordinator & Role Authentication
 * Features:
 * 1. Personalized Citizen Login (Name + 10-Digit Mobile + Fast2SMS OTP verification)
 * 2. Municipal Officer Login (Officer ID + Password)
 * 3. Dynamic Name & Role Rendering across Portal
 * 4. Session Persistence & Clean Logout
 */

let currentUser = {
  role: 'citizen',
  name: 'Sudhakar Verma',
  phone: '+91 98765 43210',
  title: 'Verified Citizen'
};

let currentView = 'citizen';

document.addEventListener('DOMContentLoaded', () => {
  // Load saved session from localStorage
  const saved = localStorage.getItem('civic_user');
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
    } catch (e) {}
  }

  updateSessionUI();

  // Navigation tabs
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.getAttribute('data-view');
      switchView(view);
    });
  });

  // Switch account button
  const switchBtn = document.getElementById('btn-switch-role');
  if (switchBtn) {
    switchBtn.addEventListener('click', openLoginModal);
  }

  // Logout button
  const logoutBtn = document.getElementById('btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logoutUser);
  }

  // Header reset button
  const resetBtn = document.getElementById('header-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      if (confirm('Reset city complaints database to fresh demo dataset?')) {
        await resetAllDemoData();
      }
    });
  }

  // Quick Demo Toggle
  const demoToggleBtn = document.getElementById('header-demo-toggle');
  const demoBanner = document.getElementById('guided-demo-banner');
  if (demoToggleBtn && demoBanner) {
    demoToggleBtn.addEventListener('click', () => {
      const isVisible = demoBanner.style.display !== 'none';
      demoBanner.style.display = isVisible ? 'none' : 'block';
      demoToggleBtn.classList.toggle('active', !isVisible);
      if (!isVisible && typeof goToDemoStep === 'function') goToDemoStep(currentDemoStep);
    });
  }

  // Initialize modules
  initCitizenPortal();
  initOfficerDashboard();
  if (typeof initGuidedDemo === 'function') initGuidedDemo();

  console.log('🏛️ Civic Complaint AI System initialized. Active User:', currentUser.name, `(${currentUser.role})`);
});

function getCurrentUser() {
  return currentUser;
}

/**
 * Updates UI with current user profile, greeting banners, and tab visibility
 */
function updateSessionUI() {
  const userNameEl = document.getElementById('header-user-name');
  const userIconEl = document.getElementById('header-user-icon');
  const userBadgeEl = document.getElementById('header-user-badge');

  const citizenGreetingName = document.getElementById('citizen-display-name');
  const citizenGreetingPhone = document.getElementById('citizen-display-phone');

  const officerGreetingName = document.getElementById('officer-display-name');
  const officerGreetingDept = document.getElementById('officer-display-dept');
  const officerGreetingId = document.getElementById('officer-display-id');

  const citizenTabs = document.querySelectorAll('.citizen-nav-item');
  const officerTabs = document.querySelectorAll('.officer-nav-item');

  const isOfficer = currentUser.role === 'officer' || currentUser.role === 'admin';

  // 1. Header Profile Chip
  if (userNameEl) userNameEl.textContent = currentUser.name || (isOfficer ? 'Officer' : 'Citizen');
  if (userIconEl) userIconEl.textContent = isOfficer ? '🛡️' : '👤';
  if (userBadgeEl) {
    userBadgeEl.textContent = isOfficer ? 'ADMIN' : 'CITIZEN';
    userBadgeEl.className = isOfficer ? 'role-tag-officer' : 'role-tag-citizen';
  }

  // 2. Citizen Personalized Greeting & Auto-fills
  if (citizenGreetingName) citizenGreetingName.textContent = currentUser.name || 'Citizen';
  if (citizenGreetingPhone) citizenGreetingPhone.textContent = currentUser.phone || '+91 98765 43210';

  const formCitizenName = document.getElementById('citizen-name');
  const formCitizenPhone = document.getElementById('citizen-phone');
  if (!isOfficer) {
    if (formCitizenName && (!formCitizenName.value || formCitizenName.value === 'Aarav Sharma' || formCitizenName.value === 'Citizen')) {
      formCitizenName.value = currentUser.name || 'Citizen';
    }
    if (formCitizenPhone && (!formCitizenPhone.value || formCitizenPhone.value === '+91 98765 43210')) {
      formCitizenPhone.value = currentUser.phone || '+91 98765 43210';
    }
  }

  // 3. Officer Personalized Greeting
  if (officerGreetingName) officerGreetingName.textContent = currentUser.name || 'Inspector R. K. Verma';
  if (officerGreetingDept) officerGreetingDept.textContent = currentUser.department || 'Roads Department';
  if (officerGreetingId) officerGreetingId.textContent = currentUser.officer_id || 'OFF-7042';

  // 4. Role-based Nav Tabs
  if (isOfficer) {
    citizenTabs.forEach(el => el.style.display = 'none');
    officerTabs.forEach(el => el.style.display = 'inline-flex');
    switchView('officer');
  } else {
    citizenTabs.forEach(el => el.style.display = 'inline-flex');
    officerTabs.forEach(el => el.style.display = 'none');
    switchView('citizen');
  }
}

/**
 * Authentication Modal Tab Switcher
 */
function switchAuthTab(tab) {
  const citizenTabBtn = document.getElementById('auth-tab-citizen-btn');
  const officerTabBtn = document.getElementById('auth-tab-officer-btn');
  const citizenForm = document.getElementById('auth-form-citizen');
  const officerForm = document.getElementById('auth-form-officer');

  if (tab === 'officer') {
    citizenTabBtn.classList.remove('active');
    officerTabBtn.classList.add('active');
    citizenForm.style.display = 'none';
    officerForm.style.display = 'block';
  } else {
    citizenTabBtn.classList.add('active');
    officerTabBtn.classList.remove('active');
    citizenForm.style.display = 'block';
    officerForm.style.display = 'none';
  }
}

/**
 * Quick Fill Helpers
 */
function quickFillCitizen(name, phone) {
  const nameInput = document.getElementById('login-citizen-name');
  const phoneInput = document.getElementById('login-citizen-phone');
  if (nameInput) nameInput.value = name;
  if (phoneInput) phoneInput.value = phone;
  // Hide OTP section on fill
  const otpSection = document.getElementById('citizen-otp-section');
  if (otpSection) otpSection.style.display = 'none';
}

function quickFillOfficer(id, password, name, dept) {
  const idInput = document.getElementById('login-officer-id');
  const passInput = document.getElementById('login-officer-password');
  const nameInput = document.getElementById('login-officer-name');
  const deptInput = document.getElementById('login-officer-dept');

  if (idInput) idInput.value = id;
  if (passInput) passInput.value = password;
  if (nameInput) nameInput.value = name;
  if (deptInput) deptInput.value = dept;
}

/**
 * Citizen Login Step 1: Send OTP
 */
async function sendCitizenOTP() {
  const nameInput = document.getElementById('login-citizen-name');
  const phoneInput = document.getElementById('login-citizen-phone');
  const sendBtn = document.getElementById('btn-send-otp');
  const otpSection = document.getElementById('citizen-otp-section');
  const otpBanner = document.getElementById('citizen-otp-banner');
  const otpInput = document.getElementById('login-citizen-otp');

  const name = nameInput ? nameInput.value.trim() : '';
  const phone = phoneInput ? phoneInput.value.replace(/[^0-9]/g, '').slice(-10) : '';

  if (!name) {
    showToast('Please enter your full name', 'info');
    if (nameInput) nameInput.focus();
    return;
  }

  if (!phone || phone.length !== 10) {
    showToast('Please enter a valid 10-digit mobile number', 'info');
    if (phoneInput) phoneInput.focus();
    return;
  }

  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';
  }

  try {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone })
    });

    const data = await res.json();
    if (data.success) {
      if (otpSection) otpSection.style.display = 'block';
      if (otpBanner) {
        otpBanner.innerHTML = `
          <span>📲 OTP dispatched to <strong>+91 ${phone}</strong>!</span>
          <span style="display: block; margin-top: 0.25rem;">For instant demo: Enter <strong>${data.demo_otp}</strong> or use default <code>1234</code>.</span>
        `;
      }
      if (otpInput) {
        otpInput.value = data.demo_otp || '1234';
        otpInput.focus();
      }
      showToast(`OTP Sent! Demo Code: ${data.demo_otp}`, 'success');
    } else {
      showToast(data.error || 'Failed to send OTP', 'info');
    }
  } catch (err) {
    console.error('Error sending OTP:', err);
    showToast('Network error while requesting OTP', 'info');
  } finally {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = '📲 Send OTP';
    }
  }
}

/**
 * Citizen Login Step 2: Verify OTP
 */
async function verifyCitizenOTP() {
  const nameInput = document.getElementById('login-citizen-name');
  const phoneInput = document.getElementById('login-citizen-phone');
  const otpInput = document.getElementById('login-citizen-otp');
  const verifyBtn = document.getElementById('btn-verify-otp');

  const name = nameInput ? nameInput.value.trim() : '';
  const phone = phoneInput ? phoneInput.value.replace(/[^0-9]/g, '').slice(-10) : '';
  const otp = otpInput ? otpInput.value.trim() : '';

  if (!otp) {
    showToast('Please enter the 4-digit OTP', 'info');
    if (otpInput) otpInput.focus();
    return;
  }

  if (verifyBtn) {
    verifyBtn.disabled = true;
    verifyBtn.textContent = 'Verifying...';
  }

  try {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, otp })
    });

    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
      localStorage.setItem('civic_user', JSON.stringify(currentUser));
      updateSessionUI();
      closeLoginModal();
      showToast(`Welcome, ${currentUser.name}! Citizen Portal unlocked.`, 'success');

      if (typeof loadMyComplaints === 'function') loadMyComplaints();
    } else {
      showToast(data.error || 'Invalid OTP code', 'info');
      if (otpInput) otpInput.select();
    }
  } catch (err) {
    console.error('Error verifying OTP:', err);
    showToast('Network error while verifying OTP', 'info');
  } finally {
    if (verifyBtn) {
      verifyBtn.disabled = false;
      verifyBtn.textContent = '✅ Verify & Open Dashboard';
    }
  }
}

/**
 * Officer Credential Login (Officer ID + Password)
 */
async function officerPasswordLogin() {
  const idInput = document.getElementById('login-officer-id');
  const passInput = document.getElementById('login-officer-password');
  const nameInput = document.getElementById('login-officer-name');
  const deptInput = document.getElementById('login-officer-dept');
  const submitBtn = document.getElementById('btn-officer-login');

  const officer_id = idInput ? idInput.value.trim() : '';
  const password = passInput ? passInput.value.trim() : '';
  const name = nameInput ? nameInput.value.trim() : '';
  const department = deptInput ? deptInput.value : '';

  if (!officer_id) {
    showToast('Please enter your Officer ID', 'info');
    if (idInput) idInput.focus();
    return;
  }

  if (!password) {
    showToast('Please enter your password', 'info');
    if (passInput) passInput.focus();
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Authenticating...';
  }

  try {
    const res = await fetch('/api/auth/officer-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ officer_id, password, name, department })
    });

    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
      localStorage.setItem('civic_user', JSON.stringify(currentUser));
      updateSessionUI();
      closeLoginModal();
      showToast(`Welcome, ${currentUser.name}! Municipal Command unlocked.`, 'success');

      if (typeof refreshOfficerData === 'function') refreshOfficerData();
    } else {
      showToast(data.error || 'Invalid officer credentials', 'info');
    }
  } catch (err) {
    console.error('Error in officer login:', err);
    showToast('Network error while logging in', 'info');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '🛡️ Authorize Officer Access';
    }
  }
}

/**
 * Logout Current User
 */
function logoutUser() {
  localStorage.removeItem('civic_user');
  currentUser = {
    role: 'citizen',
    name: 'Guest Citizen',
    phone: '',
    title: 'Guest'
  };
  updateSessionUI();
  showToast('Logged out. Please sign in to access personal records.', 'info');
  openLoginModal();
}

/**
 * Modal Controls
 */
function openLoginModal() {
  const modal = document.getElementById('role-login-modal');
  if (modal) {
    modal.classList.add('active');
    // Default to active user's tab
    if (currentUser.role === 'officer' || currentUser.role === 'admin') {
      switchAuthTab('officer');
    } else {
      switchAuthTab('citizen');
      // Pre-fill citizen form
      const nameInput = document.getElementById('login-citizen-name');
      const phoneInput = document.getElementById('login-citizen-phone');
      if (nameInput && currentUser.name && currentUser.name !== 'Guest Citizen') {
        nameInput.value = currentUser.name;
      }
      if (phoneInput && currentUser.phone) {
        phoneInput.value = currentUser.phone.replace(/[^0-9]/g, '').slice(-10);
      }
    }
  }
}

function closeLoginModal() {
  const modal = document.getElementById('role-login-modal');
  if (modal) modal.classList.remove('active');
}

/**
 * View Switcher
 */
function switchView(viewName) {
  currentView = viewName;

  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    if (btn.getAttribute('data-view') === viewName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  document.querySelectorAll('.view-section').forEach(sec => {
    if (sec.id === `view-${viewName}`) {
      sec.classList.add('active');
    } else {
      sec.classList.remove('active');
    }
  });

  if (viewName === 'officer') {
    if (typeof refreshOfficerData === 'function') refreshOfficerData();
    if (typeof officerMap !== 'undefined' && officerMap) {
      setTimeout(() => officerMap.invalidateSize(), 200);
    }
  } else if (viewName === 'citizen' && typeof citizenMap !== 'undefined' && citizenMap) {
    setTimeout(() => citizenMap.invalidateSize(), 200);
  } else if (viewName === 'my-complaints') {
    if (typeof loadMyComplaints === 'function') loadMyComplaints();
  }
}

/**
 * Modern Toast Notifications
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'success' ? 'toast-success' : ''}`;
  const icon = type === 'success' ? '✅' : 'ℹ️';
  toast.innerHTML = `
    <span style="font-size: 1.1rem;">${icon}</span>
    <span style="font-size: 0.84rem; line-height: 1.35;">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(25px)';
    setTimeout(() => toast.remove(), 200);
  }, 3800);
}

/**
 * Quick Switch to Officer Dashboard
 */
function loginAsOfficerQuick() {
  currentUser = {
    id: 'usr_officer_verma',
    username: 'admin',
    officer_id: 'OFF-7042',
    name: 'Inspector R. K. Verma',
    role: 'officer',
    department: 'Roads Department',
    title: 'Senior Municipal Officer (Admin)'
  };
  localStorage.setItem('civic_user', JSON.stringify(currentUser));
  updateSessionUI();
  switchView('officer');
  if (typeof refreshOfficerData === 'function') refreshOfficerData();
  showToast('Switched to Officer Portal. Your submitted grievance is loaded in the queue.', 'info');
}

