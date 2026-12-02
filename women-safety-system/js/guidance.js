/**
 * ============================================================================
 * Women Safety System — Safety Guidance Module (7 Categories)
 * ============================================================================
 */

import { escapeHtml } from "./auth.js";

const GUIDANCE_CATEGORIES = [
  {
    id: "personal-safety",
    category: "Personal Safety Tips",
    icon: "fa-shield-heart",
    accent: "navy",
    description: "Everyday situational awareness habits to minimize vulnerability.",
    tips: [
      "Stay alert to your surroundings and avoid distractions like loud headphones in isolated areas.",
      "Keep your phone charged above 30% before leaving home and carry a compact power bank.",
      "Trust your instincts—if an area or person feels unsafe, move immediately toward a crowded, well-lit space."
    ]
  },
  {
    id: "traveling-alone",
    category: "Traveling Alone Safety",
    icon: "fa-person-walking-luggage",
    accent: "red",
    description: "Precautions for solo commutes, late walks, and unfamiliar destinations.",
    tips: [
      "Share your live GPS tracking link with a trusted contact before starting any late or solo journey.",
      "Prefer main, well-lit streets with open shops rather than unlit shortcuts or alleys.",
      "Keep your keys or personal safety whistle easily accessible in your hand, not buried inside a bag."
    ]
  },
  {
    id: "public-transportation",
    category: "Public Transportation Safety",
    icon: "fa-bus-simple",
    accent: "navy",
    description: "Smart protocols for buses, metro trains, autos, and ride-hailing cabs.",
    tips: [
      "Verify the cab or auto registration plate and driver details before boarding.",
      "Board women's compartments or coaches near the conductor/guard during late hours.",
      "Sit near the aisle or door in buses and wait at populated, well-lit transit stops."
    ]
  },
  {
    id: "emergency-situations",
    category: "Emergency Situations",
    icon: "fa-triangle-exclamation",
    accent: "red",
    description: "Immediate actions when facing active danger, stalking, or distress.",
    tips: [
      "Trigger the red SOS Emergency button on your Dashboard to record your GPS coordinates and alert trusted contacts.",
      "Use the Alarm & Alert module siren to draw immediate public attention and deter an attacker.",
      "Call 112 (National Emergency) or 1091 (Women Helpline) and state clear nearby landmarks."
    ]
  },
  {
    id: "online-safety",
    category: "Online Safety",
    icon: "fa-laptop-shield",
    accent: "navy",
    description: "Protecting digital privacy, location data, and social accounts.",
    tips: [
      "Avoid posting real-time location check-ins publicly on social media.",
      "Use strong unique passwords, enable two-factor authentication, and review app location permissions regularly.",
      "Report cyberstalking, blackmail, or online harassment immediately at 1930 or cybercrime.gov.in."
    ]
  },
  {
    id: "self-protection",
    category: "Self-Protection Awareness",
    icon: "fa-hand-fist",
    accent: "red",
    description: "De-escalation and defensive focus areas to break free and escape.",
    tips: [
      "Project a confident posture and use a loud, firm voice ('STAY BACK! HELP!') to alert bystanders.",
      "Focus strictly on creating distance to escape—strike vulnerable targets (eyes, nose, shin, instep) only to break a hold.",
      "Carry legal personal deterrents such as a loud safety whistle or bright pocket flashlight."
    ]
  },
  {
    id: "emergency-contact-instructions",
    category: "Emergency Contact Instructions",
    icon: "fa-address-book",
    accent: "navy",
    description: "How to prepare and coordinate with your saved emergency contacts.",
    tips: [
      "Keep at least 2–3 active emergency contacts saved (a parent/guardian plus a nearby friend or colleague).",
      "Inform your emergency contacts in advance about what your SOS Google Maps link means and how to respond.",
      "Test phone numbers periodically and keep your personal mobile number and medical notes updated."
    ]
  }
];

function renderGuidanceCards(selectedCategory = "All", searchQuery = "") {
  const grid = document.getElementById("guidanceGrid");
  if (!grid) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = GUIDANCE_CATEGORIES.filter((item) => {
    const matchCat = selectedCategory === "All" || item.category === selectedCategory;
    const matchSearch =
      !q ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.tips.some((t) => t.toLowerCase().includes(q));
    return matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="card empty-state" style="grid-column: 1 / -1;">
        <i class="fa-solid fa-magnifying-glass"></i>
        <p>No safety guidance cards match your filter.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="feature-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.85rem;">
          <div class="feature-icon ${item.accent === "red" ? "red" : ""}" style="margin-bottom:0;">
            <i class="fa-solid ${item.icon}"></i>
          </div>
          <span class="badge ${item.accent === "red" ? "badge-red" : "badge-navy"}">${escapeHtml(item.category)}</span>
        </div>
        <h3>${escapeHtml(item.category)}</h3>
        <p style="margin-bottom:0.85rem;">${escapeHtml(item.description)}</p>
        <ul style="padding-left:1.15rem; color:var(--slate-700); font-size:0.88rem; display:flex; flex-direction:column; gap:0.42rem;">
          ${item.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}
        </ul>
      </article>
    `
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  let activeCategory = "All";
  const searchInput = document.getElementById("guidanceSearchInput");
  const chips = document.querySelectorAll("#guidanceCategoryChips .chip");

  renderGuidanceCards(activeCategory, "");

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeCategory = chip.getAttribute("data-category") || "All";
      renderGuidanceCards(activeCategory, searchInput?.value || "");
    });
  });

  searchInput?.addEventListener("input", () => {
    renderGuidanceCards(activeCategory, searchInput.value);
  });
});
