(() => {
  "use strict";

  // Change this only if your existing API uses a different token key.
  const TOKEN_KEY = "token";
  const API_BASE = "/api/settings";
  const $ = (id) => document.getElementById(id);
  const token = () => localStorage.getItem(TOKEN_KEY);

  function showAlert(message, type = "success") {
    const el = $("pageAlert");
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.classList.remove("d-none");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token()) headers.Authorization = `Bearer ${token()}`;
    if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (response.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login.html";
      throw new Error("Your session has expired. Please log in again.");
    }
    if (!response.ok || data.success === false) throw new Error(data.message || "Request failed.");
    return data;
  }

  function initials(name) {
    return (name || "User").trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  }
  function formatDate(value) {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
  }
  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) { button.dataset.originalText = button.innerHTML; button.disabled = true; button.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${label}`; }
    else { button.disabled = false; button.innerHTML = button.dataset.originalText || label; }
  }

  async function loadSettings() {
    if (!token()) { window.location.href = "/login.html"; return; }
    try {
      const [account, security] = await Promise.all([api("/account"), api("/security")]);
      const user = account.user || account.account || {};
      $("fullName").value = user.full_name || user.fullName || "";
      $("email").value = user.email || "";
      $("sidebarName").textContent = user.full_name || user.fullName || "Your account";
      $("sidebarEmail").textContent = user.email || "";
      $("sidebarInitials").textContent = initials(user.full_name || user.fullName);
      const info = security.security || security;
      $("createdAt").textContent = formatDate(info.created_at || info.createdAt);
      $("lastLogin").textContent = formatDate(info.last_login || info.lastLogin);
    } catch (error) { showAlert(error.message, "danger"); }
  }

  $("profileForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("saveProfile");
    const fullName = $("fullName").value.trim();
    const email = $("email").value.trim();
    if (!fullName || !email) return showAlert("Please enter your full name and email address.", "warning");
    setBusy(button, true, "Saving...");
    try {
      const result = await api("/account", { method: "PUT", body: JSON.stringify({ fullName, email }) });
      showAlert(result.message || "Personal information updated successfully.");
      await loadSettings();
    } catch (error) { showAlert(error.message, "danger"); }
    finally { setBusy(button, false); }
  });

  $("passwordForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const currentPassword = $("currentPassword").value;
    const newPassword = $("newPassword").value;
    const confirmPassword = $("confirmPassword").value;
    if (newPassword.length < 8) return showAlert("Your new password must contain at least 8 characters.", "warning");
    if (newPassword !== confirmPassword) return showAlert("The new password and confirmation do not match.", "warning");
    const button = $("updatePassword");
    setBusy(button, true, "Updating...");
    try {
      const result = await api("/password", { method: "PUT", body: JSON.stringify({ currentPassword, newPassword }) });
      $("passwordForm").reset();
      showAlert(result.message || "Password updated successfully.");
    } catch (error) { showAlert(error.message, "danger"); }
    finally { setBusy(button, false); }
  });

  document.querySelectorAll(".password-toggle").forEach(button => {
    button.addEventListener("click", () => {
      const input = $(button.dataset.target);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.innerHTML = `<i class="bi bi-eye${show ? "-slash" : ""}"></i>`;
    });
  });

  $("logoutAll").addEventListener("click", async () => {
    if (!confirm("This will sign you out from all devices. Continue?")) return;
    const button = $("logoutAll");
    setBusy(button, true, "Signing out...");
    try {
      await api("/logout-all", { method: "POST" });
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login.html";
    } catch (error) { showAlert(error.message, "danger"); setBusy(button, false); }
  });

  $("sidebarLogout").addEventListener("click", () => {
    localStorage.removeItem(TOKEN_KEY);
    window.location.href = "/login.html";
  });

  $("downloadData").addEventListener("click", async () => {
    const button = $("downloadData");
    setBusy(button, true, "Preparing...");
    try {
      const result = await api("/export");
      const blob = new Blob([JSON.stringify(result.data || result, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "interviewprep-account-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showAlert("Your account data download has started.");
    } catch (error) { showAlert(error.message, "danger"); }
    finally { setBusy(button, false); }
  });

  const deleteModal = new bootstrap.Modal($("deleteModal"));
  $("openDelete").addEventListener("click", () => {
    $("deletePassword").value = "";
    $("deleteConfirm").checked = false;
    $("deleteError").textContent = "";
    deleteModal.show();
  });
  $("confirmDelete").addEventListener("click", async () => {
    const password = $("deletePassword").value;
    if (!password || !$("deleteConfirm").checked) {
      $("deleteError").textContent = "Enter your password and confirm that you understand the action.";
      return;
    }
    const button = $("confirmDelete");
    setBusy(button, true, "Deleting...");
    try {
      await api("/account", { method: "DELETE", body: JSON.stringify({ password }) });
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login.html";
    } catch (error) { $("deleteError").textContent = error.message; }
    finally { setBusy(button, false); }
  });

  $("menuToggle").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  document.addEventListener("click", (event) => {
    if (window.innerWidth <= 700 && $("sidebar").classList.contains("open") &&
        !$("sidebar").contains(event.target) && !$("menuToggle").contains(event.target)) {
      $("sidebar").classList.remove("open");
    }
  });

  loadSettings();
})();