/**
 * ============================================================================
 * Women Safety System — Authentication, Validation & Navigation Module
 * ============================================================================
 */

import { SafetyAPI } from "./api.js";

export function showToast(message, type = "info", duration = 4000) {
  let container = document.getElementById("toastContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const iconMap = {
    success: "fa-circle-check",
    error: "fa-circle-exclamation",
    info: "fa-shield-halved"
  };

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${iconMap[type] || iconMap.info}"></i><span></span>`;
  toast.querySelector("span").textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 0.25s ease";
    setTimeout(() => toast.remove(), 260);
  }, duration);
}

export function showFormBanner(bannerEl, message, type = "error") {
  if (!bannerEl) return;
  if (!message) {
    bannerEl.className = "alert-banner hidden";
    bannerEl.innerHTML = "";
    return;
  }
  const icon =
    type === "success"
      ? "fa-circle-check"
      : type === "info"
      ? "fa-circle-info"
      : "fa-triangle-exclamation";
  bannerEl.className = `alert-banner ${type}`;
  bannerEl.innerHTML = `<i class="fa-solid ${icon}"></i><span></span>`;
  bannerEl.querySelector("span").textContent = message;
}

export function setFieldError(inputEl, errorEl, message) {
  if (inputEl) {
    inputEl.classList.toggle("is-invalid", Boolean(message));
  }
  if (errorEl) {
    errorEl.textContent = message || "";
  }
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
}

export function validatePhone(phone) {
  const digits = String(phone).replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function triggerHaptic(pattern = 50) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

/* ============================================================================
   PWA Service Worker & Android App Install Support
   ============================================================================ */
let deferredInstallPrompt = null;

function initPwaSupport() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("installPwaBtn");
    if (btn) btn.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    const btn = document.getElementById("installPwaBtn");
    if (btn) btn.classList.add("hidden");
    showToast("SafePulse App installed on your device!", "success");
  });
}

function ensureInstallGuideModal() {
  if (document.getElementById("installGuideModal")) return;
  const markup = `
    <div id="installGuideModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="installGuideTitle">
      <div class="modal-card" style="max-width:480px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
          <span class="badge badge-red"><i class="fa-brands fa-android"></i> INSTALL MOBILE APP</span>
          <button type="button" id="closeInstallGuideBtn" class="btn btn-sm btn-outline">Close</button>
        </div>
        <h2 id="installGuideTitle" style="color:var(--navy-900); font-size:1.22rem; margin-bottom:0.5rem;">
          Install SafePulse Like a Real Android App
        </h2>
        <p style="color:var(--slate-600); font-size:0.9rem; margin-bottom:0.9rem;">
          SafePulse is a standalone Progressive Web App (PWA) with offline safety tools, bottom navigation, haptic vibration, and app icon.
        </p>
        <div style="background:var(--navy-50); border:1px solid var(--slate-200); border-radius:12px; padding:0.9rem; font-size:0.86rem; color:var(--slate-700); display:grid; gap:0.55rem; margin-bottom:1rem;">
          <div><strong>On Android Chrome:</strong> Tap the <strong>⋮ Menu</strong> (top-right) &rarr; <strong>Install app</strong> or <strong>Add to Home screen</strong>.</div>
          <div><strong>On Desktop Chrome / Edge:</strong> Click the <strong>Install icon</strong> in the address bar (top-right) to launch SafePulse in its own app window.</div>
          <div><strong>Demo on Laptop:</strong> Open the <a href="mobile-app.html" style="color:var(--red-600); font-weight:700; text-decoration:underline;">Android App Simulator</a> to preview the live mobile app frame.</div>
        </div>
        <div style="display:flex; gap:0.65rem; flex-wrap:wrap; justify-content:flex-end;">
          <a href="mobile-app.html" class="btn btn-primary">
            <i class="fa-solid fa-mobile-screen-button"></i> Open Android Phone View
          </a>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", markup);
  document.getElementById("closeInstallGuideBtn")?.addEventListener("click", () => {
    document.getElementById("installGuideModal")?.classList.remove("open");
  });
}

/* ============================================================================
   Route Protection & Auth Redirects
   ============================================================================ */
export async function requireAuth() {
  try {
    const user = await SafetyAPI.getCurrentUser();
    if (!user) {
      window.location.replace("login.html");
      return null;
    }
    return user;
  } catch {
    window.location.replace("login.html");
    return null;
  }
}

export async function redirectIfAuthenticated() {
  try {
    const user = await SafetyAPI.getCurrentUser();
    if (user) {
      window.location.replace("dashboard.html");
    }
  } catch {
    // Stay on login/register page
  }
}

/* ============================================================================
   Night Safety Mode & Mobile Bottom Bar
   ============================================================================ */
function initNightMode() {
  const isNight = localStorage.getItem("wss_night_mode") === "1";
  document.body.classList.toggle("night-mode", isNight);

  const toggleBtn = document.getElementById("navToggleBtn");
  const navInner = document.querySelector(".navbar-inner");
  if (!navInner || document.getElementById("themeToggleBtn")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "themeToggleBtn";
  btn.className = "theme-toggle-btn";
  btn.title = "Toggle Night Safety Mode";
  btn.setAttribute("aria-label", "Toggle Night Safety Mode");
  btn.innerHTML = isNight
    ? `<i class="fa-solid fa-sun"></i>`
    : `<i class="fa-solid fa-moon"></i>`;

  btn.addEventListener("click", () => {
    const enabled = document.body.classList.toggle("night-mode");
    localStorage.setItem("wss_night_mode", enabled ? "1" : "0");
    btn.innerHTML = enabled
      ? `<i class="fa-solid fa-sun"></i>`
      : `<i class="fa-solid fa-moon"></i>`;
    showToast(enabled ? "Night Safety Mode enabled." : "Daylight Mode enabled.", "info", 2200);
  });

  if (toggleBtn && toggleBtn.parentElement === navInner) {
    navInner.insertBefore(btn, toggleBtn);
  } else {
    navInner.appendChild(btn);
  }
}

function initMobileBottomBar() {
  const path = window.location.pathname.split("/").pop() || "index.html";
  const appPages = ["dashboard.html", "tracking.html", "contacts.html", "guidance.html", "alarm.html"];
  if (!appPages.includes(path) || document.getElementById("mobileBottomBar")) return;

  document.body.classList.add("has-bottom-bar");
  const bar = document.createElement("nav");
  bar.id = "mobileBottomBar";
  bar.className = "mobile-bottom-bar";
  bar.setAttribute("aria-label", "Mobile Quick Safety Navigation");
  bar.innerHTML = `
    <a href="dashboard.html" class="mobile-bar-item ${path === "dashboard.html" ? "active" : ""}">
      <i class="fa-solid fa-house"></i><span>Home</span>
    </a>
    <a href="tracking.html" class="mobile-bar-item ${path === "tracking.html" ? "active" : ""}">
      <i class="fa-solid fa-map-location-dot"></i><span>GPS</span>
    </a>
    <a href="dashboard.html?triggerSos=1" id="mobileBarSosLink" class="mobile-bar-item mobile-bar-sos">
      <i class="fa-solid fa-bell"></i><span>SOS</span>
    </a>
    <a href="contacts.html" class="mobile-bar-item ${path === "contacts.html" ? "active" : ""}">
      <i class="fa-solid fa-address-book"></i><span>Contacts</span>
    </a>
    <a href="alarm.html" class="mobile-bar-item ${path === "alarm.html" ? "active" : ""}">
      <i class="fa-solid fa-bullhorn"></i><span>Alarm</span>
    </a>
  `;
  document.body.appendChild(bar);

  const sosLink = document.getElementById("mobileBarSosLink");
  sosLink?.addEventListener("click", (e) => {
    triggerHaptic([60, 30, 60]);
    if (path === "dashboard.html") {
      const btn = document.getElementById("sosTriggerBtn");
      if (btn) {
        e.preventDefault();
        btn.click();
      }
    }
  });
}

/* ============================================================================
   Navbar & System Health Initialization
   ============================================================================ */
async function updateModeBanner() {
  const modeBadge = document.getElementById("modeStatusBadge");
  if (!modeBadge) return;

  try {
    const health = await SafetyAPI.getHealth();
    const smsText = health.smsGatewayConfigured
      ? "Twilio SMS Gateway Active"
      : "Live Guardian Link + Manual/WhatsApp SOS Ready";
    modeBadge.className = "mode-badge live";
    modeBadge.innerHTML = `<i class="fa-solid fa-database"></i> SQLite Backend Connected • ${escapeHtml(smsText)}`;
  } catch {
    modeBadge.className = "mode-badge";
    modeBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Backend API Offline — Start Express Server`;
  }
}

function renderNavAuth(user) {
  const authActionArea = document.getElementById("navAuthArea");
  if (!authActionArea) return;

  if (user) {
    const displayName = user.fullName || user.email?.split("@")[0] || "User";
    const initials = displayName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    authActionArea.innerHTML = `
      <a href="dashboard.html" class="user-pill" title="Open Dashboard">
        <span class="user-avatar">${escapeHtml(initials || "U")}</span>
        <span>${escapeHtml(displayName)}</span>
      </a>
      <button type="button" id="logoutBtn" class="btn btn-sm btn-outline-light">
        <i class="fa-solid fa-right-from-bracket"></i> Logout
      </button>
    `;

    const logoutBtn = document.getElementById("logoutBtn");
    logoutBtn?.addEventListener("click", async () => {
      await SafetyAPI.logoutUser();
      showToast("Logged out successfully.", "info");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 350);
    });
  } else {
    authActionArea.innerHTML = `
      <a href="login.html" class="btn btn-sm btn-outline-light">Login</a>
      <a href="register.html" class="btn btn-sm btn-danger">Register</a>
    `;
  }
}

export function initNavbar() {
  initPwaSupport();
  ensureInstallGuideModal();
  initNightMode();
  initMobileBottomBar();
  updateModeBanner();

  // Add compact "Install App" + "Phone View" controls to mode banner or navbar when not inside iframe/standalone
  const isFramedOrStandalone =
    window.self !== window.top ||
    window.matchMedia("(display-mode: standalone)").matches;
  const bannerInner = document.querySelector(".mode-banner-inner");
  if (bannerInner && !isFramedOrStandalone && !document.getElementById("installPwaBtn")) {
    const actionsWrap = document.createElement("div");
    actionsWrap.style.cssText = "display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;";
    actionsWrap.innerHTML = `
      <a href="mobile-app.html" class="install-app-btn" style="background:rgba(255,255,255,0.1); border-color:rgba(255,255,255,0.25); color:#e2e8f0;">
        <i class="fa-solid fa-mobile-screen-button"></i> Android App View
      </a>
      <button type="button" id="installPwaBtn" class="install-app-btn">
        <i class="fa-brands fa-android"></i> Install App
      </button>
    `;
    bannerInner.appendChild(actionsWrap);

    document.getElementById("installPwaBtn")?.addEventListener("click", async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
      } else {
        document.getElementById("installGuideModal")?.classList.add("open");
      }
    });
  }

  const toggleBtn = document.getElementById("navToggleBtn");
  const navCollapse = document.getElementById("navCollapse");
  if (toggleBtn && navCollapse) {
    toggleBtn.addEventListener("click", () => {
      const isOpen = navCollapse.classList.toggle("open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
    });
  }

  SafetyAPI.getCurrentUser()
    .then(renderNavAuth)
    .catch(() => renderNavAuth(null));

  window.addEventListener("wss-auth-change", (e) => {
    renderNavAuth(e.detail || null);
  });
}

/* ============================================================================
   Password Visibility & Strength Helpers
   ============================================================================ */
function setupPasswordToggles() {
  document.querySelectorAll(".toggle-password").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const input = document.getElementById(targetId);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.innerHTML = isHidden
        ? `<i class="fa-solid fa-eye-slash"></i>`
        : `<i class="fa-solid fa-eye"></i>`;
    });
  });
}

function updatePasswordStrength(password) {
  const bar = document.getElementById("passwordStrengthBar");
  const label = document.getElementById("passwordStrengthLabel");
  if (!bar || !label) return;

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const states = [
    { width: "0%", color: "#e2e8f0", text: "" },
    { width: "25%", color: "#dc2626", text: "Weak password" },
    { width: "50%", color: "#f59e0b", text: "Fair password" },
    { width: "75%", color: "#2563eb", text: "Good password" },
    { width: "100%", color: "#16a34a", text: "Strong password" }
  ];

  const idx = password.length === 0 ? 0 : Math.min(4, Math.max(1, score - 1));
  bar.style.width = states[idx].width;
  bar.style.backgroundColor = states[idx].color;
  label.textContent = states[idx].text;
  label.style.color = states[idx].color;
}

/* ============================================================================
   Login Page Controller
   ============================================================================ */
function initLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  redirectIfAuthenticated();

  const emailEl = document.getElementById("loginEmail");
  const passwordEl = document.getElementById("loginPassword");
  const emailErr = document.getElementById("loginEmailError");
  const passwordErr = document.getElementById("loginPasswordError");
  const banner = document.getElementById("loginBanner");
  const submitBtn = document.getElementById("loginSubmitBtn");
  const demoBox = document.getElementById("demoCredentialsBox");
  const fillDemoBtn = document.getElementById("fillDemoBtn");

  if (demoBox) {
    demoBox.classList.remove("hidden");
  }

  fillDemoBtn?.addEventListener("click", () => {
    emailEl.value = "demo@womensafety.edu";
    passwordEl.value = "Safety@123";
    setFieldError(emailEl, emailErr, "");
    setFieldError(passwordEl, passwordErr, "");
    showFormBanner(banner, "Demo account credentials filled. Click Sign In to continue.", "info");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showFormBanner(banner, "");

    let valid = true;
    const email = emailEl.value.trim();
    const password = passwordEl.value;

    if (!validateEmail(email)) {
      setFieldError(emailEl, emailErr, "Please enter a valid email address.");
      valid = false;
    } else {
      setFieldError(emailEl, emailErr, "");
    }

    if (password.length < 6) {
      setFieldError(passwordEl, passwordErr, "Password must be at least 6 characters.");
      valid = false;
    } else {
      setFieldError(passwordEl, passwordErr, "");
    }

    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Signing In...`;

    try {
      await SafetyAPI.loginUser(email, password);
      showFormBanner(banner, "Login successful! Redirecting to dashboard...", "success");
      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 350);
    } catch (err) {
      showFormBanner(banner, err.message || "Authentication failed.", "error");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
    }
  });
}

/* ============================================================================
   Register Page Controller
   ============================================================================ */
function initRegisterPage() {
  const form = document.getElementById("registerForm");
  if (!form) return;

  redirectIfAuthenticated();

  const nameEl = document.getElementById("regName");
  const emailEl = document.getElementById("regEmail");
  const mobileEl = document.getElementById("regMobile");
  const emergencyEl = document.getElementById("regEmergencyPhone");
  const passEl = document.getElementById("regPassword");
  const confirmEl = document.getElementById("regConfirmPassword");
  const termsEl = document.getElementById("regTerms");

  const nameErr = document.getElementById("regNameError");
  const emailErr = document.getElementById("regEmailError");
  const mobileErr = document.getElementById("regMobileError");
  const emergencyErr = document.getElementById("regEmergencyError");
  const passErr = document.getElementById("regPasswordError");
  const confirmErr = document.getElementById("regConfirmError");
  const termsErr = document.getElementById("regTermsError");

  const banner = document.getElementById("registerBanner");
  const submitBtn = document.getElementById("registerSubmitBtn");

  passEl?.addEventListener("input", () => updatePasswordStrength(passEl.value));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showFormBanner(banner, "");

    let valid = true;

    if (nameEl.value.trim().length < 2) {
      setFieldError(nameEl, nameErr, "Please enter your full name (minimum 2 characters).");
      valid = false;
    } else {
      setFieldError(nameEl, nameErr, "");
    }

    if (!validateEmail(emailEl.value)) {
      setFieldError(emailEl, emailErr, "Please enter a valid email address.");
      valid = false;
    } else {
      setFieldError(emailEl, emailErr, "");
    }

    if (!validatePhone(mobileEl.value)) {
      setFieldError(mobileEl, mobileErr, "Enter a valid mobile number (10 to 15 digits).");
      valid = false;
    } else {
      setFieldError(mobileEl, mobileErr, "");
    }

    if (!validatePhone(emergencyEl.value)) {
      setFieldError(
        emergencyEl,
        emergencyErr,
        "Enter a valid emergency contact number (10 to 15 digits)."
      );
      valid = false;
    } else if (
      mobileEl.value.replace(/[^\d]/g, "") === emergencyEl.value.replace(/[^\d]/g, "")
    ) {
      setFieldError(
        emergencyEl,
        emergencyErr,
        "Emergency contact number must be different from your own mobile number."
      );
      valid = false;
    } else {
      setFieldError(emergencyEl, emergencyErr, "");
    }

    if (passEl.value.length < 6) {
      setFieldError(passEl, passErr, "Password must be at least 6 characters.");
      valid = false;
    } else {
      setFieldError(passEl, passErr, "");
    }

    if (confirmEl.value !== passEl.value || !confirmEl.value) {
      setFieldError(confirmEl, confirmErr, "Passwords do not match.");
      valid = false;
    } else {
      setFieldError(confirmEl, confirmErr, "");
    }

    if (!termsEl.checked) {
      setFieldError(
        null,
        termsErr,
        "Please confirm consent to store your profile and emergency contact information."
      );
      valid = false;
    } else {
      setFieldError(null, termsErr, "");
    }

    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Creating Account...`;

    try {
      await SafetyAPI.registerUser({
        fullName: nameEl.value,
        email: emailEl.value,
        mobileNumber: mobileEl.value,
        emergencyContactNumber: emergencyEl.value,
        password: passEl.value
      });

      showFormBanner(
        banner,
        "Registration successful! Account and emergency contact saved in database. Redirecting...",
        "success"
      );
      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 450);
    } catch (err) {
      showFormBanner(banner, err.message || "Registration failed.", "error");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="fa-solid fa-user-plus"></i> Register Account`;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavbar();
  setupPasswordToggles();
  initLoginPage();
  initRegisterPage();
});
