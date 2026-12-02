/**
 * ============================================================================
 * Women Safety System — Emergency Contacts Management Module
 * ============================================================================
 */

import { SafetyAPI } from "./api.js";
import {
  requireAuth,
  showToast,
  showFormBanner,
  setFieldError,
  validatePhone,
  validateEmail,
  escapeHtml
} from "./auth.js";

let allContacts = [];
let editingId = null;
let pendingDeleteContact = null;

function ensureDeleteModal() {
  if (document.getElementById("deleteContactModal")) return;
  const markup = `
    <div id="deleteContactModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="deleteContactTitle">
      <div class="modal-card" style="max-width:440px;">
        <div style="text-align:center;">
          <span class="badge badge-red"><i class="fa-solid fa-trash"></i> REMOVE CONTACT</span>
          <h2 id="deleteContactTitle" style="margin-top:0.85rem; color:var(--navy-900); font-size:1.2rem;">Delete Emergency Contact?</h2>
          <p id="deleteContactMsg" style="color:var(--slate-600); font-size:0.92rem; margin:0.65rem 0 1.25rem;"></p>
        </div>
        <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
          <button type="button" id="confirmDeleteContactBtn" class="btn btn-danger">
            <i class="fa-solid fa-trash"></i> Delete Contact
          </button>
          <button type="button" id="cancelDeleteContactBtn" class="btn btn-outline">
            Cancel
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", markup);
}

function renderContactsList(searchQuery = "") {
  const container = document.getElementById("contactsGrid");
  const countBadge = document.getElementById("contactsCountBadge");
  if (!container) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = allContacts.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.relationship.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
  );

  if (countBadge) {
    countBadge.textContent = `${allContacts.length} Saved`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="card empty-state" style="grid-column: 1 / -1;">
        <i class="fa-solid fa-user-shield"></i>
        <h3 style="color:var(--navy-900); margin-bottom:0.35rem;">${
          allContacts.length === 0 ? "No Emergency Contacts Yet" : "No Matching Contacts"
        }</h3>
        <p>${
          allContacts.length === 0
            ? "Add trusted family members or friends so your account has emergency contacts ready."
            : "Try clearing your search query."
        }</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((c) => {
      const initials = c.name
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      const waDigits = String(c.phone || "").replace(/[^\d]/g, "");

      return `
        <article class="contact-card">
          <div class="contact-top">
            <div class="contact-identity">
              <div class="contact-avatar">${escapeHtml(initials || "C")}</div>
              <div>
                <div style="display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap;">
                  <h3 style="font-size:1.03rem; color:var(--navy-900);">${escapeHtml(c.name)}</h3>
                  ${c.isPrimary ? `<span class="badge badge-red">Primary</span>` : ""}
                </div>
                <span class="badge badge-navy" style="margin-top:0.2rem;">${escapeHtml(c.relationship)}</span>
              </div>
            </div>
          </div>

          <div class="contact-meta">
            <div><i class="fa-solid fa-phone"></i> ${escapeHtml(c.phone)}</div>
            ${c.email ? `<div><i class="fa-solid fa-envelope"></i> ${escapeHtml(c.email)}</div>` : ""}
            ${c.notes ? `<div><i class="fa-regular fa-note-sticky"></i> ${escapeHtml(c.notes)}</div>` : ""}
          </div>

          <div class="contact-actions">
            <a href="tel:${escapeHtml(c.phone)}" class="btn btn-sm btn-primary">
              <i class="fa-solid fa-phone"></i> Call
            </a>
            <a href="https://wa.me/${encodeURIComponent(waDigits)}" target="_blank" rel="noopener" class="btn btn-sm btn-soft-navy">
              <i class="fa-brands fa-whatsapp"></i> WhatsApp
            </a>
            <button type="button" class="btn btn-sm btn-outline edit-contact-btn" data-id="${escapeHtml(c.id)}">
              <i class="fa-solid fa-pen"></i> Edit
            </button>
            <button type="button" class="btn btn-sm btn-soft-danger delete-contact-btn" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}">
              <i class="fa-solid fa-trash"></i> Delete
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  container.querySelectorAll(".edit-contact-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const target = allContacts.find((item) => item.id === id);
      if (target) startEditingContact(target);
    });
  });

  container.querySelectorAll(".delete-contact-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const name = btn.getAttribute("data-name");
      pendingDeleteContact = { id, name };
      const msgEl = document.getElementById("deleteContactMsg");
      if (msgEl) {
        msgEl.textContent = `Are you sure you want to remove "${name}" from your trusted emergency contacts?`;
      }
      document.getElementById("deleteContactModal")?.classList.add("open");
    });
  });
}

function startEditingContact(contact) {
  editingId = contact.id;
  document.getElementById("contactFormTitle").innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Edit Contact`;
  document.getElementById("contactName").value = contact.name || "";
  document.getElementById("contactPhone").value = contact.phone || "";
  document.getElementById("contactRelation").value = contact.relationship || "";
  const emailEl = document.getElementById("contactEmail");
  const primaryEl = document.getElementById("contactPrimary");
  const notesEl = document.getElementById("contactNotes");
  if (emailEl) emailEl.value = contact.email || "";
  if (primaryEl) primaryEl.checked = Boolean(contact.isPrimary);
  if (notesEl) notesEl.value = contact.notes || "";

  document.getElementById("contactSubmitBtn").innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Update Contact`;
  document.getElementById("cancelEditBtn").classList.remove("hidden");
  document.getElementById("contactName").focus();
}

function resetContactForm() {
  editingId = null;
  document.getElementById("contactForm")?.reset();
  document.getElementById("contactFormTitle").innerHTML = `<i class="fa-solid fa-user-plus"></i> Add Emergency Contact`;
  document.getElementById("contactSubmitBtn").innerHTML = `<i class="fa-solid fa-plus"></i> Save Contact`;
  document.getElementById("cancelEditBtn").classList.add("hidden");
  showFormBanner(document.getElementById("contactBanner"), "");

  ["contactName", "contactPhone", "contactRelation", "contactEmail"].forEach((id) => {
    setFieldError(document.getElementById(id), document.getElementById(id + "Error"), "");
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  ensureDeleteModal();

  const form = document.getElementById("contactForm");
  const nameEl = document.getElementById("contactName");
  const phoneEl = document.getElementById("contactPhone");
  const emailEl = document.getElementById("contactEmail");
  const relEl = document.getElementById("contactRelation");
  const primaryEl = document.getElementById("contactPrimary");
  const notesEl = document.getElementById("contactNotes");
  const banner = document.getElementById("contactBanner");
  const submitBtn = document.getElementById("contactSubmitBtn");
  const searchEl = document.getElementById("contactSearchInput");

  const deleteModal = document.getElementById("deleteContactModal");
  const confirmDeleteBtn = document.getElementById("confirmDeleteContactBtn");
  const cancelDeleteBtn = document.getElementById("cancelDeleteContactBtn");

  allContacts = await SafetyAPI.getContacts();
  renderContactsList();

  searchEl?.addEventListener("input", () => {
    renderContactsList(searchEl.value);
  });

  document.getElementById("cancelEditBtn")?.addEventListener("click", resetContactForm);

  cancelDeleteBtn?.addEventListener("click", () => {
    pendingDeleteContact = null;
    deleteModal?.classList.remove("open");
  });

  confirmDeleteBtn?.addEventListener("click", async () => {
    if (!pendingDeleteContact) return;
    const { id, name } = pendingDeleteContact;
    confirmDeleteBtn.disabled = true;
    try {
      await SafetyAPI.deleteContact(id);
      allContacts = await SafetyAPI.getContacts();
      if (editingId === id) resetContactForm();
      renderContactsList(searchEl?.value || "");
      showToast(`${name} deleted from emergency contacts.`, "info");
    } catch (err) {
      showToast(err.message || "Failed to delete contact.", "error");
    } finally {
      pendingDeleteContact = null;
      confirmDeleteBtn.disabled = false;
      deleteModal?.classList.remove("open");
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    showFormBanner(banner, "");

    let valid = true;
    const name = nameEl.value.trim();
    const phone = phoneEl.value.trim();
    const email = emailEl?.value.trim() || "";
    const relationship = relEl.value.trim();
    const isPrimary = Boolean(primaryEl?.checked);
    const notes = notesEl?.value.trim() || "";

    if (name.length < 2) {
      setFieldError(nameEl, document.getElementById("contactNameError"), "Enter contact name (minimum 2 characters).");
      valid = false;
    } else {
      setFieldError(nameEl, document.getElementById("contactNameError"), "");
    }

    if (!validatePhone(phone)) {
      setFieldError(phoneEl, document.getElementById("contactPhoneError"), "Enter a valid mobile number (10 to 15 digits).");
      valid = false;
    } else {
      const normalized = phone.replace(/[^\d]/g, "");
      const dup = allContacts.find(
        (c) => c.id !== editingId && c.phone.replace(/[^\d]/g, "") === normalized
      );
      if (dup) {
        setFieldError(phoneEl, document.getElementById("contactPhoneError"), "This mobile number is already saved.");
        valid = false;
      } else {
        setFieldError(phoneEl, document.getElementById("contactPhoneError"), "");
      }
    }

    if (email && !validateEmail(email)) {
      setFieldError(emailEl, document.getElementById("contactEmailError"), "Enter a valid email address or leave blank.");
      valid = false;
    } else {
      setFieldError(emailEl, document.getElementById("contactEmailError"), "");
    }

    if (relationship.length < 2) {
      setFieldError(relEl, document.getElementById("contactRelationError"), "Enter relationship (e.g., Mother, Sister, Friend).");
      valid = false;
    } else {
      setFieldError(relEl, document.getElementById("contactRelationError"), "");
    }

    if (!valid) return;

    const wasEditing = Boolean(editingId);
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;

    try {
      const payload = { name, phone, email, relationship, isPrimary, notes };
      if (wasEditing) {
        await SafetyAPI.updateContact(editingId, payload);
        showToast("Emergency contact updated in database!", "success");
      } else {
        await SafetyAPI.addContact(payload);
        showToast("Emergency contact added to database!", "success");
      }

      allContacts = await SafetyAPI.getContacts();
      resetContactForm();
      renderContactsList(searchEl?.value || "");
    } catch (err) {
      showFormBanner(banner, err.message || "Failed to save contact.", "error");
      submitBtn.innerHTML = wasEditing
        ? `<i class="fa-solid fa-floppy-disk"></i> Update Contact`
        : `<i class="fa-solid fa-plus"></i> Save Contact`;
    } finally {
      submitBtn.disabled = false;
    }
  });
});
