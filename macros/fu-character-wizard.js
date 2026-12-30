/**
 * FU Character Creation Wizard
 * Version: 1.0.0
 *
 * Multi-step dialog wizard for creating new FU characters.
 * Draws Trademarks from the `fu-trademarks` compendium and
 * Flaws from the `fu-flaws` compendium. Drive and Advantages
 * are written by the player.
 *
 * Steps:
 *   1. Name + Stats (9-point budget: Grit + Spirit + Cred, each 1–5)
 *   2. First Trademark (pick from compendium or write your own)
 *   3. First Trademark Edges (pick from established or write custom)
 *   4. Second Trademark? (optional, costs 1 Drama Point)
 *   5. Second Trademark Edges (if chosen)
 *   6. Flaw (pick from compendium or write your own)
 *   7. Drive (write your own)
 *   8. Advantages (write your own, comma-separated)
 *   9. Review + Create
 */

// ─── Shared styles ────────────────────────────────────────────────────────────
const WIZARD_CSS = `
<style>
  .fu-wiz { font-family: var(--font-primary, serif); }
  .fu-wiz h2 { margin: 0 0 12px; font-size: 1.1em; color: #5a3a0a; border-bottom: 1px solid #c8a85a; padding-bottom: 6px; }
  .fu-wiz h3 { margin: 10px 0 4px; font-size: 0.95em; color: #3a2a0a; }
  .fu-wiz .step-label { font-size: 0.75em; color: #888; margin-bottom: 10px; }

  /* Stat budget row */
  .fu-wiz .stat-row { display: flex; gap: 16px; align-items: flex-end; margin-bottom: 10px; }
  .fu-wiz .stat-group { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .fu-wiz .stat-group label { font-size: 0.75em; font-weight: bold; color: #5a3a0a; text-transform: uppercase; letter-spacing: 0.05em; }
  .fu-wiz .stat-group input[type=number] { width: 54px; text-align: center; font-size: 1.2em; padding: 4px; border: 1px solid #c8a85a; border-radius: 3px; background: #fdf8ef; }
  .fu-wiz .budget-display { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 6px; background: #fdf8ef; border: 1px solid #c8a85a; border-radius: 3px; }
  .fu-wiz .budget-display .budget-num { font-size: 1.8em; font-weight: bold; color: #5a3a0a; line-height: 1; }
  .fu-wiz .budget-display .budget-label { font-size: 0.7em; color: #888; }
  .fu-wiz .budget-display.ok .budget-num { color: #2a7a2a; }
  .fu-wiz .budget-display.over .budget-num { color: #9a0000; }

  /* Trademark picker */
  .fu-wiz .tm-list { max-height: 200px; overflow-y: auto; border: 1px solid #c8a85a; border-radius: 3px; background: #fdf8ef; margin-bottom: 8px; }
  .fu-wiz .tm-item { padding: 6px 10px; cursor: pointer; border-bottom: 1px solid rgba(200,168,90,0.2); font-size: 0.9em; }
  .fu-wiz .tm-item:last-child { border-bottom: none; }
  .fu-wiz .tm-item:hover { background: rgba(200,168,90,0.15); }
  .fu-wiz .tm-item.selected { background: rgba(200,168,90,0.35); font-weight: bold; }
  .fu-wiz .tm-item .tm-edges { font-size: 0.75em; color: #666; margin-top: 2px; }

  /* Edge picker */
  .fu-wiz .edge-list { max-height: 160px; overflow-y: auto; border: 1px solid #c8a85a; border-radius: 3px; background: #fdf8ef; margin-bottom: 8px; }
  .fu-wiz .edge-item { display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-bottom: 1px solid rgba(200,168,90,0.2); font-size: 0.88em; }
  .fu-wiz .edge-item:last-child { border-bottom: none; }
  .fu-wiz .edge-item input[type=checkbox] { flex-shrink: 0; }

  /* Text inputs */
  .fu-wiz input[type=text], .fu-wiz textarea {
    width: 100%; box-sizing: border-box; padding: 6px 8px;
    border: 1px solid #c8a85a; border-radius: 3px; background: #fdf8ef;
    font-family: inherit; font-size: 0.9em;
  }
  .fu-wiz textarea { resize: vertical; min-height: 60px; }
  .fu-wiz .field-label { font-size: 0.8em; font-weight: bold; color: #5a3a0a; margin-bottom: 4px; }
  .fu-wiz .field-hint { font-size: 0.75em; color: #888; margin-bottom: 6px; }

  /* Toggle between pick / write */
  .fu-wiz .source-toggle { display: flex; gap: 0; margin-bottom: 10px; }
  .fu-wiz .source-toggle button {
    flex: 1; padding: 5px 8px; border: 1px solid #c8a85a; background: #fdf8ef;
    cursor: pointer; font-size: 0.82em; color: #5a3a0a;
    transition: background 0.15s;
  }
  .fu-wiz .source-toggle button:first-child { border-radius: 3px 0 0 3px; border-right: none; }
  .fu-wiz .source-toggle button:last-child  { border-radius: 0 3px 3px 0; }
  .fu-wiz .source-toggle button.active { background: #8B6914; color: #f0e8c8; font-weight: bold; }

  /* Review */
  .fu-wiz .review-section { margin-bottom: 10px; padding: 8px 10px; background: #fdf8ef; border: 1px solid #c8a85a; border-radius: 3px; }
  .fu-wiz .review-section .rv-label { font-size: 0.72em; font-weight: bold; color: #5a3a0a; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 3px; }
  .fu-wiz .review-section .rv-value { font-size: 0.9em; }
  .fu-wiz .review-section .rv-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
  .fu-wiz .review-section .rv-tag { padding: 2px 7px; background: rgba(139,105,20,0.12); border: 1px solid #8B6914; border-radius: 10px; font-size: 0.78em; color: #5a3a0a; }

  /* Warning */
  .fu-wiz .warn { color: #9a0000; font-size: 0.82em; margin-top: 6px; }
  .fu-wiz .info { color: #666; font-size: 0.82em; margin-top: 6px; font-style: italic; }

  /* Nav buttons handled by Dialog itself; just adjust dialog footer */
</style>
`;

// ─── Utility helpers ───────────────────────────────────────────────────────────

/** Load all items from a compendium pack by name. Returns [] on failure. */
async function fuWizLoadPack(packName) {
  const pack = game.packs.get(packName);
  if (!pack) {
    ui.notifications.warn(`FU Wizard: compendium "${packName}" not found.`);
    return [];
  }
  const index = await pack.getIndex({ fields: ["name", "system"] });
  const docs = [];
  for (const entry of index) {
    const doc = await pack.getDocument(entry._id);
    if (doc) docs.push(doc);
  }
  return docs;
}

/** Pull the "Suggested Advantages" list out of a Trademark's memo HTML. */
function fuWizSuggestedAdvantages(tm) {
  if (!tm?.memo) return [];
  const doc = new DOMParser().parseFromString(tm.memo, "text/html");
  const label = [...doc.querySelectorAll("p, h1, h2, h3, h4, h5, h6")]
    .find(p => /advantages/i.test(p.textContent) && p.nextElementSibling?.tagName === "UL");
  const ul = label?.nextElementSibling;
  if (!ul) return [];
  const note = /\(([^)]*)\)/.exec(label.textContent)?.[1] ?? "";
  return [...ul.querySelectorAll(":scope > li")].map(li => {
    const strong = li.querySelector("strong");
    const name = (strong?.textContent ?? li.textContent).trim();
    let desc = li.textContent.trim().slice(name.length).replace(/^\s*[—–-]\s*/, "").trim();
    return { name, desc, from: tm.name, note };
  }).filter(a => a.name);
}

/** Pull "Starting Gear" / "Suggested Assets" lists out of Trademark memo HTML.
 *  Plain names become basic gear (permission only). Entries written with bracketed
 *  tags, like <strong>Rope</strong> <em>[Long]</em>, become special Assets with those tags. */
function fuWizSuggestedGear(...tms) {
  const out = [];
  for (const tm of tms) {
    if (!tm?.memo) continue;
    const doc = new DOMParser().parseFromString(tm.memo, "text/html");
    for (const label of doc.querySelectorAll("p, h1, h2, h3, h4, h5, h6")) {
      if (!/^\s*(starting\s+(gear|assets)|suggested\s+(gear|assets))\b/i.test(label.textContent)) continue;
      const ul = label.nextElementSibling;
      if (ul?.tagName !== "UL") continue;
      for (const li of ul.querySelectorAll(":scope > li")) {
        const em = li.querySelector("em");
        const tags = (em ? em.textContent.trim().replace(/^\[|\]$/g, "") : "")
          .split(",").map(t => t.trim()).filter(Boolean);
        const strong = li.querySelector("strong");
        let name;
        if (strong) name = strong.textContent.trim();
        else {
          const c = li.cloneNode(true);
          c.querySelector("em")?.remove();
          name = c.textContent.trim();
        }
        if (!name || out.some(g => g.name.toLowerCase() === name.toLowerCase())) continue;
        out.push({ name, tags, basic: tags.length === 0, from: tm.name });
      }
    }
  }
  return out;
}

/** Simple promise-based Dialog wrapper. Returns null if cancelled. */
function fuWizDialog({ title, content, buttons, default: defaultBtn = "next", width = 480 }) {
  return new Promise((resolve) => {
    const resolvedButtons = {};
    for (const [key, cfg] of Object.entries(buttons)) {
      resolvedButtons[key] = {
        label: cfg.label,
        callback: (html) => resolve(cfg.callback ? cfg.callback(html) : key),
      };
    }
    new Dialog({
      title,
      content,
      buttons: resolvedButtons,
      default: defaultBtn,
      close: () => resolve(null),
    }, { width, resizable: true, classes: ["fu-resizable-dialog"] }).render(true);
  });
}

// ─── Step 1: Name + Stats ──────────────────────────────────────────────────────

async function fuWizStepNameStats(state) {
  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>Create Your Character</h2>
      <div class="step-label">Step 1 of 8 — Name &amp; Stats</div>

      <div class="field-label">Character Name</div>
      <input type="text" id="fw-name" placeholder="Enter a name…" value="${state.name ?? ""}" style="margin-bottom:12px;">

      <h3>Stats — 9-Point Budget</h3>
      <div class="field-hint">Grit + Spirit + Cred must equal exactly 9. Each starts at 3; range is 1–5 at creation.</div>
      <div class="stat-row">
        <div class="stat-group">
          <label>Grit</label>
          <input type="number" id="fw-grit" min="1" max="5" value="${state.grit ?? 3}">
        </div>
        <div class="stat-group">
          <label>Spirit</label>
          <input type="number" id="fw-spirit" min="1" max="5" value="${state.spirit ?? 3}">
        </div>
        <div class="stat-group">
          <label>Cred</label>
          <input type="number" id="fw-cred" min="1" max="5" value="${state.cred ?? 3}">
        </div>
        <div class="budget-display ok" id="fw-budget-display">
          <div class="budget-num" id="fw-budget-num">9</div>
          <div class="budget-label">of 9 spent</div>
        </div>
      </div>
      <div class="warn" id="fw-stat-warn" style="display:none;"></div>
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      cancel: { label: "✕ Cancel", callback: () => null },
      next:   { label: "Next →",   callback: (html) => {
        const name   = html.find("#fw-name").val().trim();
        const grit   = parseInt(html.find("#fw-grit").val()) || 3;
        const spirit = parseInt(html.find("#fw-spirit").val()) || 3;
        const cred   = parseInt(html.find("#fw-cred").val()) || 3;
        return { name, grit, spirit, cred };
      }},
    },
    default: "next",
  });

  if (!result) return null;

  // Validate
  const { name, grit, spirit, cred } = result;
  if (!name) { ui.notifications.warn("Please enter a character name."); return fuWizStepNameStats(state); }
  const total = grit + spirit + cred;
  if (total !== 9) {
    ui.notifications.warn(`Stats total ${total} — must equal exactly 9. Adjust and try again.`);
    return fuWizStepNameStats({ ...state, ...result });
  }
  if ([grit, spirit, cred].some(v => v < 1 || v > 5)) {
    ui.notifications.warn("Each stat must be between 1 and 5.");
    return fuWizStepNameStats({ ...state, ...result });
  }

  return { ...state, ...result };
}

// ─── Step 2: First Trademark ───────────────────────────────────────────────────

async function fuWizStepTrademark(state, trademarks, stepNum, tmKey, label) {
  const existing = state[tmKey];
  let mode = existing?.custom ? "write" : "pick";

  const renderList = (selected) => trademarks.map(tm => {
    const edges = (tm.system?.edges ?? []).join(", ");
    const sel = selected === tm.id ? " selected" : "";
    return `<div class="tm-item${sel}" data-id="${tm.id}">
      <strong>${tm.name}</strong>
      ${edges ? `<div class="tm-edges">Edges: ${edges}</div>` : ""}
    </div>`;
  }).join("");

  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>${label}</h2>
      <div class="step-label">Step ${stepNum} of 8</div>

      <div class="source-toggle">
        <button type="button" id="fw-pick-btn" class="${mode === "pick" ? "active" : ""}">📖 Choose from Compendium</button>
        <button type="button" id="fw-write-btn" class="${mode === "write" ? "active" : ""}">✏️ Write Your Own</button>
      </div>

      <div id="fw-pick-panel" style="display:${mode === "pick" ? "block" : "none"};">
        <div class="field-hint">Click a trademark to select it.</div>
        <div class="tm-list" id="fw-tm-list">
          ${renderList(existing?.id)}
        </div>
      </div>

      <div id="fw-write-panel" style="display:${mode === "write" ? "block" : "none"};">
        <div class="field-label">Trademark Name</div>
        <input type="text" id="fw-custom-name" placeholder="e.g. Wandering Swordmaster" value="${existing?.custom ? existing.name : ""}" style="margin-bottom:8px;">
        <div class="field-label">Edges (comma-separated)</div>
        <input type="text" id="fw-custom-edges" placeholder="e.g. Blade Mastery, Quick Draw, Read Opponents" value="${existing?.custom ? (existing.edges ?? []).join(", ") : ""}">
      </div>

      ${stepNum >= 4 ? '<div class="info">Choosing a second trademark costs 1 Drama Point at game start.</div>' : ""}
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back:   { label: "← Back",   callback: () => "back" },
      skip:   stepNum >= 4 ? { label: "Skip",    callback: () => "skip" } : undefined,
      next:   { label: "Next →",   callback: (html) => {
        const isWrite = html.find("#fw-write-btn").hasClass("active");
        if (isWrite) {
          const name  = html.find("#fw-custom-name").val().trim();
          const edges = html.find("#fw-custom-edges").val()
            .split(",").map(e => e.trim()).filter(Boolean);
          return { custom: true, name, edges };
        } else {
          const selEl = html.find(".tm-item.selected");
          if (!selEl.length) return "NONE_SELECTED";
          const selId = selEl.data("id");
          const tm = trademarks.find(t => t.id === selId);
          return { custom: false, id: tm.id, name: tm.name, edges: tm.system?.edges ?? [], memo: tm.system?.memo ?? "" };
        }
      }},
    },
    default: "next",
  });

  if (!result) return null;
  if (result === "back") return "back";
  if (result === "skip") return { ...state, [tmKey]: null };
  if (result === "NONE_SELECTED") {
    ui.notifications.warn("Please select a trademark or switch to Write Your Own.");
    return fuWizStepTrademark(state, trademarks, stepNum, tmKey, label);
  }
  if (result?.custom && !result.name) {
    ui.notifications.warn("Please enter a name for your trademark.");
    return fuWizStepTrademark({ ...state, [tmKey]: result }, trademarks, stepNum, tmKey, label);
  }

  return { ...state, [tmKey]: result };
}

// ─── Step 3/5: Edges for a Trademark ──────────────────────────────────────────

async function fuWizStepEdges(state, stepNum, tmKey, edgesKey, label) {
  const tm = state[tmKey];
  if (!tm) return { ...state, [edgesKey]: [] };

  const established = tm.edges ?? [];
  const existingEdges = state[edgesKey] ?? [];
  const existingCustom = existingEdges.filter(e => !established.includes(e));

  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>${label}</h2>
      <div class="step-label">Step ${stepNum} of 8 — Edges for <em>${tm.name}</em></div>
      <div class="field-hint">Select the edges that define this trademark for your character. You may also add custom edges below.</div>

      ${established.length ? `
        <div class="field-label">Established Edges</div>
        <div class="edge-list">
          ${established.map(e => {
            const checked = existingEdges.includes(e) ? "checked" : "";
            return `<div class="edge-item"><input type="checkbox" class="fw-edge-check" value="${e}" ${checked}><span>${e}</span></div>`;
          }).join("")}
        </div>
      ` : `<div class="info">This trademark has no pre-defined edges (custom trademark). Add your own below.</div>`}

      <div class="field-label">Custom Edges</div>
      <div class="field-hint">Comma-separated. Leave blank if not needed.</div>
      <input type="text" id="fw-custom-edges" placeholder="e.g. Rope Craft, Improvised Weapon" value="${existingCustom.join(", ")}">
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back: { label: "← Back", callback: () => "back" },
      next: { label: "Next →", callback: (html) => {
        const checked = html.find(".fw-edge-check:checked").map((_, el) => el.value).get();
        const custom  = html.find("#fw-custom-edges").val()
          .split(",").map(e => e.trim()).filter(Boolean);
        return [...checked, ...custom];
      }},
    },
    default: "next",
  });

  if (!result) return null;
  if (result === "back") return "back";

  return { ...state, [edgesKey]: result };
}

// ─── Step 6: Flaw ─────────────────────────────────────────────────────────────

async function fuWizStepFlaw(state, flaws) {
  const existing = state.flaw;
  let mode = existing?.custom ? "write" : "pick";

  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>Your Flaw</h2>
      <div class="step-label">Step 5 of 8</div>
      <div class="field-hint">Every character has one flaw — a weakness, vice, or blind spot that makes them human.</div>

      <div class="source-toggle">
        <button type="button" id="fw-pick-btn" class="${mode === "pick" ? "active" : ""}">📖 Choose from Compendium</button>
        <button type="button" id="fw-write-btn" class="${mode === "write" ? "active" : ""}">✏️ Write Your Own</button>
      </div>

      <div id="fw-pick-panel" style="display:${mode === "pick" ? "block" : "none"};">
        <div class="tm-list" id="fw-flaw-list">
          ${flaws.map(f => {
            const sel = (existing && !existing.custom && existing.id === f.id) ? " selected" : "";
            return `<div class="tm-item${sel}" data-id="${f.id}">
              <strong>${f.name}</strong>
              ${f.system?.description ? `<div class="tm-edges">${f.system.description.replace(/<[^>]+>/g,"").substring(0,80)}…</div>` : ""}
            </div>`;
          }).join("")}
        </div>
      </div>

      <div id="fw-write-panel" style="display:${mode === "write" ? "block" : "none"};">
        <div class="field-label">Flaw Name</div>
        <input type="text" id="fw-custom-name" placeholder="e.g. Reckless to a Fault" value="${existing?.custom ? existing.name : ""}">
      </div>
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back: { label: "← Back", callback: () => "back" },
      next: { label: "Next →", callback: (html) => {
        const isWrite = html.find("#fw-write-btn").hasClass("active");
        if (isWrite) {
          const name = html.find("#fw-custom-name").val().trim();
          return { custom: true, name };
        } else {
          const selEl = html.find(".tm-item.selected");
          if (!selEl.length) return "NONE_SELECTED";
          const selId = selEl.data("id");
          const f = flaws.find(x => x.id === selId);
          return { custom: false, id: f.id, name: f.name };
        }
      }},
    },
    default: "next",
  });

  if (!result) return null;
  if (result === "back") return "back";
  if (result === "NONE_SELECTED") {
    ui.notifications.warn("Please select a flaw or switch to Write Your Own.");
    return fuWizStepFlaw(state, flaws);
  }
  if (result?.custom && !result.name) {
    ui.notifications.warn("Please enter a name for your flaw.");
    return fuWizStepFlaw({ ...state, flaw: result }, flaws);
  }

  return { ...state, flaw: result };
}

// ─── Step 7: Drive ────────────────────────────────────────────────────────────

async function fuWizStepDrive(state) {
  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>Your Drive</h2>
      <div class="step-label">Step 6 of 8</div>
      <div class="field-hint">What compels your character forward? A Drive is a short phrase capturing your character's core motivation — what they fight for, seek, or protect.</div>
      <div class="field-label">Drive</div>
      <input type="text" id="fw-drive" placeholder="e.g. Protect the Innocent, Prove My Worth, Find My Lost Sister" value="${state.drive ?? ""}">
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back: { label: "← Back", callback: () => "back" },
      next: { label: "Next →", callback: (html) => html.find("#fw-drive").val().trim() },
    },
    default: "next",
  });

  if (!result && result !== "") return null;
  if (result === "back") return "back";

  if (!result) {
    ui.notifications.warn("Please enter a drive for your character.");
    return fuWizStepDrive(state);
  }

  return { ...state, drive: result };
}

// ─── Step 8: Advantages ───────────────────────────────────────────────────────

async function fuWizStepAdvantages(state) {
  const existing = (state.advantages ?? []).join(", ");
  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>Advantages</h2>
      <div class="step-label">Step 7 of 8</div>
      <div class="field-hint">Advantages are specific techniques, contacts, assets, or trained abilities that complement your Trademarks. Enter them comma-separated. You can skip this if you prefer to add them later.</div>
      <div class="field-label">Advantages (comma-separated)</div>
      <input type="text" id="fw-advantages" placeholder="e.g. Underworld Contacts, Safecracker, Calming Presence" value="${existing}">
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back: { label: "← Back", callback: () => "back" },
      next: { label: "Review →", callback: (html) => {
        return html.find("#fw-advantages").val()
          .split(",").map(a => a.trim()).filter(Boolean);
      }},
    },
    default: "next",
  });

  if (!result) return null;
  if (result === "back") return "back";

  return { ...state, advantages: result };
}

// ─── Step 9: Review + Create ──────────────────────────────────────────────────

function fuWizReviewTag(text) {
  return `<span class="rv-tag">${text}</span>`;
}

async function fuWizStepReview(state) {
  const tm1 = state.tm1;
  const tm2 = state.tm2;

  const tmBlock = (tm, edges) => tm ? `
    <div class="review-section">
      <div class="rv-label">Trademark${tm2 ? " 1" : ""}: ${tm.name}${tm.custom ? " (custom)" : ""}</div>
      ${edges?.length ? `<div class="rv-tags">${edges.map(fuWizReviewTag).join("")}</div>` : '<div class="rv-value" style="color:#888;font-style:italic">No edges selected</div>'}
    </div>
  ` : "";

  const content = `
    ${WIZARD_CSS}
    <div class="fu-wiz">
      <h2>Review Your Character</h2>
      <div class="field-hint">Check everything over. Click Create to build the character actor.</div>

      <div class="review-section">
        <div class="rv-label">Name</div>
        <div class="rv-value" style="font-size:1.1em;font-weight:bold;">${state.name}</div>
      </div>

      <div class="review-section">
        <div class="rv-label">Stats</div>
        <div class="rv-tags">
          ${fuWizReviewTag("Grit " + state.grit)}
          ${fuWizReviewTag("Spirit " + state.spirit)}
          ${fuWizReviewTag("Cred " + state.cred)}
        </div>
        <div class="rv-value" style="font-size:0.8em;color:#888;margin-top:4px;">Hits: ${state.grit} &nbsp;|&nbsp; Drama Points: ${state.spirit}</div>
      </div>

      ${tmBlock(tm1, state.edges1)}
      ${tm2 ? tmBlock(tm2, state.edges2) : ""}
      ${tm2 ? '<div class="info">⚡ Second trademark costs 1 Drama Point at game start.</div>' : ""}

      <div class="review-section">
        <div class="rv-label">Flaw</div>
        <div class="rv-value">${state.flaw?.name ?? "—"}</div>
      </div>

      <div class="review-section">
        <div class="rv-label">Drive</div>
        <div class="rv-value">${state.drive ?? "—"}</div>
      </div>

      ${state.advantages?.length ? `
      <div class="review-section">
        <div class="rv-label">Advantages</div>
        <div class="rv-tags">${state.advantages.map(fuWizReviewTag).join("")}</div>
      </div>` : ""}
    </div>
  `;

  const result = await fuWizDialog({
    title: "FU Character Wizard",
    content,
    buttons: {
      back:   { label: "← Back",   callback: () => "back" },
      create: { label: "✦ Create Character", callback: () => "create" },
    },
    default: "create",
    width: 500,
  });

  return result;
}

// ─── Character Creation ────────────────────────────────────────────────────────

async function fuWizCreateCharacter(state) {
  // Build actor
  const actorData = {
    name: state.name,
    type: "character",
    system: {
      grit:   state.grit,
      spirit: state.spirit,
      cred:   { value: state.cred, max: state.cred },
    },
  };

  // { _isBlank: true } is required: the preCreateActor hook otherwise cancels the
  // creation and reopens the New Character dialog (see fu-pc-import.js).
  const actor = await Actor.create(actorData, { _isBlank: true });
  if (!actor) {
    ui.notifications.error("Failed to create actor.");
    return null;
  }

  const itemsToCreate = [];

  // Trademark 1
  if (state.tm1) {
    itemsToCreate.push({
      name: state.tm1.name,
      type: "trademark",
      system: { edges: state.edges1 ?? [], memo: "" },
    });
  }

  // Trademark 2
  if (state.tm2) {
    itemsToCreate.push({
      name: state.tm2.name,
      type: "trademark",
      system: { edges: state.edges2 ?? [], memo: "" },
    });
  }

  // Flaw
  if (state.flaw) {
    itemsToCreate.push({
      name: state.flaw.name,
      type: "flaw",
      system: { description: "" },
    });
  }

  // Drive
  if (state.drive) {
    itemsToCreate.push({
      name: state.drive,
      type: "drive",
      system: { description: "" },
    });
  }

  // Advantages
  for (const adv of (state.advantages ?? [])) {
    itemsToCreate.push({
      name: adv,
      type: "advantage",
      system: { description: state.advDescs?.[adv] ?? "" },
    });
  }

  // Starting gear: plain names are basic gear (permission only, hidden from the roller);
  // entries with Tags are special Assets that can add Action or Danger Dice.
  for (const g of (state.gear ?? [])) {
    itemsToCreate.push({
      name: g.name,
      type: "gear",
      system: {
        description: "",
        cost: 0,
        basic: !!g.basic,
        tags: (g.tags ?? []).map(t => ({ id: foundry.utils.randomID(), name: t })),
      },
    });
  }

  if (itemsToCreate.length) {
    await actor.createEmbeddedDocuments("Item", itemsToCreate);
  }

  // If second trademark, note the Drama Point cost in a chat message
  if (state.tm2) {
    const spent = Math.max(0, state.spirit - 1);
    await actor.update({ "system.dramaPoints.value": spent });
  }

  return actor;
}

// ─── Main Wizard Orchestrator ──────────────────────────────────────────────────

async function fuRunCharacterWizard() {
  // Load compendium data upfront
  ui.notifications.info("FU Wizard: Loading compendiums…");
  const [trademarks, flaws] = await Promise.all([
    fuWizLoadPack("freeform-universal.fu-trademarks"),
    fuWizLoadPack("freeform-universal.fu-flaws"),
  ]);

  if (!trademarks.length) {
    ui.notifications.warn("FU Wizard: No trademarks found in compendium. You can still use Write Your Own.");
  }
  if (!flaws.length) {
    ui.notifications.warn("FU Wizard: No flaws found in compendium. You can still use Write Your Own.");
  }

  // Wire up toggle behaviour via MutationObserver approach — simpler: use jQuery delegated events.
  // We handle this inside fuWizDialog using a render callback trick:
  // Since standard Dialog doesn't offer renderCallback, we monkey-patch via CSS transitions.
  // The toggles work via click handlers wired after Dialog render by hooking into the Promise chain
  // using a setTimeout post-render trick in the callback. Actually: Dialog runs callback on button
  // click only. For live interaction (toggle/select) we need a different approach.
  //
  // SOLUTION: Use Dialog.prompt pattern where we render once and return on button click.
  // The toggle and list-select interactions are wired using a MutationObserver on the app element.
  // Since Foundry renders into the DOM synchronously on .render(true), we can wire after a tick.

  // Patch fuWizDialog to also wire up interactive elements after render
  const origFuWizDialog = fuWizDialog;

  // We override via a wrapper that fires interactions
  const fuWizInteractiveDialog = (opts) => {
    return new Promise((resolve) => {
      const resolvedButtons = {};
      for (const [key, cfg] of Object.entries(opts.buttons)) {
        if (!cfg) continue;
        resolvedButtons[key] = {
          label: cfg.label,
          callback: (html) => resolve(cfg.callback ? cfg.callback(html) : key),
        };
      }
      const dlg = new Dialog({
        title: opts.title,
        content: opts.content,
        buttons: resolvedButtons,
        default: opts.default ?? "next",
        close: () => resolve(null),
        render: (html) => {
          // Wire toggle buttons
          html.find("#fw-pick-btn").on("click", () => {
            html.find("#fw-pick-btn").addClass("active");
            html.find("#fw-write-btn").removeClass("active");
            html.find("#fw-pick-panel").show();
            html.find("#fw-write-panel").hide();
          });
          html.find("#fw-write-btn").on("click", () => {
            html.find("#fw-write-btn").addClass("active");
            html.find("#fw-pick-btn").removeClass("active");
            html.find("#fw-write-panel").show();
            html.find("#fw-pick-panel").hide();
          });
          // Search boxes filter the list that follows them
          html.find(".fw-search").on("input", function() {
            const q = String(this.value).trim().toLowerCase();
            $(this).next(".tm-list").find(".tm-item").each(function() {
              $(this).toggle(!q || $(this).text().toLowerCase().includes(q));
            });
          });
          // Wire list item selection (trademarks, flaws)
          html.find(".tm-list").on("click", ".tm-item", function() {
            html.find(".tm-item").removeClass("selected");
            $(this).addClass("selected");
          });
          // Wire stat budget live update
          const updateBudget = () => {
            const g = parseInt(html.find("#fw-grit").val()) || 0;
            const s = parseInt(html.find("#fw-spirit").val()) || 0;
            const c = parseInt(html.find("#fw-cred").val()) || 0;
            const total = g + s + c;
            const display = html.find("#fw-budget-display");
            html.find("#fw-budget-num").text(total);
            display.removeClass("ok over").addClass(total === 9 ? "ok" : "over");
          };
          html.find("#fw-grit, #fw-spirit, #fw-cred").on("input", updateBudget);
          updateBudget();
        },
      }, { width: opts.width ?? 480, resizable: true, classes: ["fu-resizable-dialog"] });
      dlg.render(true);
    });
  };

  // ─── Wizard state machine ────────────────────────────────────────────────────
  let state = { name: "", grit: 3, spirit: 3, cred: 3 };
  let step = 1;

  const history = []; // stack of states for Back navigation

  while (true) {
    let result;

    switch (step) {
      case 1: { // Name + Stats
        const r = await (async () => {
          const content = `
            ${WIZARD_CSS}
            <div class="fu-wiz">
              <h2>Create Your Character</h2>
              <div class="step-label">Step 1 of 8 — Name &amp; Stats</div>
              <div class="field-label">Character Name</div>
              <input type="text" id="fw-name" placeholder="Enter a name…" value="${state.name ?? ""}" style="margin-bottom:12px;">
              <h3>Stats — 9-Point Budget</h3>
              <div class="field-hint">Grit + Spirit + Cred must equal exactly 9. Each starts at 3; range is 1–5.</div>
              <div class="stat-row">
                <div class="stat-group"><label>Grit</label><input type="number" id="fw-grit" min="1" max="5" value="${state.grit ?? 3}"></div>
                <div class="stat-group"><label>Spirit</label><input type="number" id="fw-spirit" min="1" max="5" value="${state.spirit ?? 3}"></div>
                <div class="stat-group"><label>Cred</label><input type="number" id="fw-cred" min="1" max="5" value="${state.cred ?? 3}"></div>
                <div class="budget-display ok" id="fw-budget-display">
                  <div class="budget-num" id="fw-budget-num">9</div>
                  <div class="budget-label">of 9 spent</div>
                </div>
              </div>
            </div>`;
          return fuWizInteractiveDialog({
            title: "FU Character Wizard",
            content,
            buttons: {
              cancel: { label: "✕ Cancel", callback: () => null },
              next:   { label: "Next →",   callback: (html) => ({
                name:   html.find("#fw-name").val().trim(),
                grit:   parseInt(html.find("#fw-grit").val()) || 3,
                spirit: parseInt(html.find("#fw-spirit").val()) || 3,
                cred:   parseInt(html.find("#fw-cred").val()) || 3,
              })},
            },
          });
        })();
        if (!r) return; // cancelled
        const { name, grit, spirit, cred } = r;
        if (!name) { ui.notifications.warn("Please enter a character name."); continue; }
        if (grit + spirit + cred !== 9) { ui.notifications.warn(`Stats total ${grit+spirit+cred} — must equal 9.`); state = { ...state, ...r }; continue; }
        if ([grit, spirit, cred].some(v => v < 1 || v > 5)) { ui.notifications.warn("Each stat must be between 1 and 5."); state = { ...state, ...r }; continue; }
        history.push({ ...state }); state = { ...state, ...r }; step = 2; break;
      }

      case 2: { // Trademark 1
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>First Trademark</h2>
            <div class="step-label">Step 2 of 8 — Your defining identity</div>
            <div class="source-toggle">
              <button type="button" id="fw-pick-btn" class="${state.tm1?.custom ? "" : "active"}">📖 Choose from Compendium</button>
              <button type="button" id="fw-write-btn" class="${state.tm1?.custom ? "active" : ""}">✏️ Write Your Own</button>
            </div>
            <div id="fw-pick-panel" style="display:${state.tm1?.custom ? "none" : "block"};">
              <div class="field-hint">Click to select.</div>
              <input type="search" class="fw-search" placeholder="🔍 Search trademarks…" style="margin-bottom:6px;">
              <div class="tm-list">
                ${trademarks.map(tm => `<div class="tm-item${state.tm1?.id === tm.id ? " selected" : ""}" data-id="${tm.id}">
                  <strong>${tm.name}</strong>
                  ${(tm.system?.edges ?? []).length ? `<div class="tm-edges">Edges: ${(tm.system.edges).join(", ")}</div>` : ""}
                </div>`).join("")}
              </div>
            </div>
            <div id="fw-write-panel" style="display:${state.tm1?.custom ? "block" : "none"};">
              <div class="field-label">Trademark Name</div>
              <input type="text" id="fw-custom-name" placeholder="e.g. Wandering Swordmaster" value="${state.tm1?.custom ? state.tm1.name : ""}" style="margin-bottom:8px;">
              <div class="field-label">Starting Edges (comma-separated, can adjust next step)</div>
              <input type="text" id="fw-custom-edges" placeholder="e.g. Blade Mastery, Quick Draw" value="${state.tm1?.custom ? (state.tm1.edges ?? []).join(", ") : ""}">
            </div>
          </div>`,
          buttons: {
            back:   { label: "← Back", callback: () => "back" },
            next:   { label: "Next →", callback: (html) => {
              const isWrite = html.find("#fw-write-btn").hasClass("active");
              if (isWrite) {
                return { custom: true, name: html.find("#fw-custom-name").val().trim(),
                  edges: html.find("#fw-custom-edges").val().split(",").map(e=>e.trim()).filter(Boolean) };
              }
              const sel = html.find(".tm-item.selected");
              if (!sel.length) return "NONE";
              const tm = trademarks.find(t => t.id === sel.data("id"));
              return { custom: false, id: tm.id, name: tm.name, edges: tm.system?.edges ?? [], memo: tm.system?.memo ?? "" };
            }},
          },
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = 1; break; }
        if (r === "NONE") { ui.notifications.warn("Please select a trademark or write your own."); break; }
        if (r.custom && !r.name) { ui.notifications.warn("Enter a name for your trademark."); break; }
        history.push({ ...state }); state = { ...state, tm1: r, edges1: r.edges }; step = 3; break;
      }

      case 3: { // Edges 1
        const tm = state.tm1;
        const established = tm.edges ?? [];
        const existingCustomEdges = (state.edges1 ?? []).filter(e => !established.includes(e));
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Trademark Edges</h2>
            <div class="step-label">Step 3 of 8 — Edges for <em>${tm.name}</em></div>
            <div class="field-hint">Select the edges that define this trademark for your character.</div>
            ${established.length ? `
              <div class="field-label">Established Edges</div>
              <div class="edge-list">
                ${established.map(e => `<div class="edge-item">
                  <input type="checkbox" class="fw-edge-check" value="${e}" ${(state.edges1 ?? []).includes(e) ? "checked" : ""}>
                  <span>${e}</span>
                </div>`).join("")}
              </div>` : `<div class="info">Custom trademark — add your edges below.</div>`}
            <div class="field-label" style="margin-top:8px;">Additional Custom Edges</div>
            <div class="field-hint">Comma-separated. Leave blank if not needed.</div>
            <input type="text" id="fw-custom-edges" placeholder="e.g. Rope Craft, Improvised Weapon" value="${existingCustomEdges.join(", ")}">
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Next →", callback: (html) => {
              const checked = html.find(".fw-edge-check:checked").map((_, el) => el.value).get();
              const custom  = html.find("#fw-custom-edges").val().split(",").map(e=>e.trim()).filter(Boolean);
              return [...checked, ...custom];
            }},
          },
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = 2; break; }
        history.push({ ...state }); state = { ...state, edges1: r }; step = 4; break;
      }

      case 4: { // Second Trademark (optional)
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Second Trademark</h2>
            <div class="step-label">Step 4 of 8 — Optional</div>
            <div class="field-hint">Most characters have one trademark. A second trademark costs 1 Drama Point at game start and is reserved for richly multi-faceted characters.</div>
            <div class="info">Your first trademark: <strong>${state.tm1.name}</strong></div>
            <div class="source-toggle" style="margin-top:12px;">
              <button type="button" id="fw-pick-btn" class="${state.tm2?.custom ? "" : "active"}">📖 Choose from Compendium</button>
              <button type="button" id="fw-write-btn" class="${state.tm2?.custom ? "active" : ""}">✏️ Write Your Own</button>
            </div>
            <div id="fw-pick-panel" style="display:${state.tm2?.custom ? "none" : "block"};">
              <div class="field-hint">Click to select, or click Skip to proceed with one trademark.</div>
              <input type="search" class="fw-search" placeholder="🔍 Search trademarks…" style="margin-bottom:6px;">
              <div class="tm-list">
                ${trademarks.filter(t => t.id !== state.tm1?.id).map(tm => `<div class="tm-item${state.tm2?.id === tm.id ? " selected" : ""}" data-id="${tm.id}">
                  <strong>${tm.name}</strong>
                  ${(tm.system?.edges ?? []).length ? `<div class="tm-edges">Edges: ${tm.system.edges.join(", ")}</div>` : ""}
                </div>`).join("")}
              </div>
            </div>
            <div id="fw-write-panel" style="display:${state.tm2?.custom ? "block" : "none"};">
              <div class="field-label">Trademark Name</div>
              <input type="text" id="fw-custom-name" placeholder="e.g. Knight of the Realm" value="${state.tm2?.custom ? state.tm2.name : ""}" style="margin-bottom:8px;">
              <div class="field-label">Starting Edges (comma-separated)</div>
              <input type="text" id="fw-custom-edges" value="${state.tm2?.custom ? (state.tm2.edges ?? []).join(", ") : ""}">
            </div>
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            skip: { label: "Skip →",  callback: () => "skip" },
            next: { label: "Next →",  callback: (html) => {
              const isWrite = html.find("#fw-write-btn").hasClass("active");
              if (isWrite) {
                const name = html.find("#fw-custom-name").val().trim();
                if (!name) return "NONE";
                return { custom: true, name,
                  edges: html.find("#fw-custom-edges").val().split(",").map(e=>e.trim()).filter(Boolean) };
              }
              const sel = html.find(".tm-item.selected");
              if (!sel.length) return "NONE";
              const tm = trademarks.find(t => t.id === sel.data("id"));
              return { custom: false, id: tm.id, name: tm.name, edges: tm.system?.edges ?? [], memo: tm.system?.memo ?? "" };
            }},
          },
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = 3; break; }
        if (r === "skip") { history.push({ ...state }); state = { ...state, tm2: null, edges2: [] }; step = 5; break; }
        if (r === "NONE") { history.push({ ...state }); state = { ...state, tm2: null, edges2: [] }; step = 5; break; }
        history.push({ ...state }); state = { ...state, tm2: r, edges2: r.edges }; step = 45; break;
      }

      case 45: { // Edges 2 (only if tm2 chosen)
        const tm = state.tm2;
        const established = tm.edges ?? [];
        const existingCustomEdges = (state.edges2 ?? []).filter(e => !established.includes(e));
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Second Trademark Edges</h2>
            <div class="step-label">Step 4b of 8 — Edges for <em>${tm.name}</em></div>
            ${established.length ? `
              <div class="field-label">Established Edges</div>
              <div class="edge-list">
                ${established.map(e => `<div class="edge-item">
                  <input type="checkbox" class="fw-edge-check" value="${e}" ${(state.edges2 ?? []).includes(e) ? "checked" : ""}>
                  <span>${e}</span>
                </div>`).join("")}
              </div>` : `<div class="info">Custom trademark — add your edges below.</div>`}
            <div class="field-label" style="margin-top:8px;">Additional Custom Edges</div>
            <input type="text" id="fw-custom-edges" value="${existingCustomEdges.join(", ")}">
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Next →", callback: (html) => {
              const checked = html.find(".fw-edge-check:checked").map((_, el) => el.value).get();
              const custom  = html.find("#fw-custom-edges").val().split(",").map(e=>e.trim()).filter(Boolean);
              return [...checked, ...custom];
            }},
          },
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = 4; break; }
        history.push({ ...state }); state = { ...state, edges2: r }; step = 5; break;
      }

      case 5: { // Flaw
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Your Flaw</h2>
            <div class="step-label">Step 5 of 8</div>
            <div class="field-hint">Every character has one flaw — a weakness, vice, or blind spot that makes them human.</div>
            <div class="source-toggle">
              <button type="button" id="fw-pick-btn" class="${state.flaw?.custom ? "" : "active"}">📖 Choose from Compendium</button>
              <button type="button" id="fw-write-btn" class="${state.flaw?.custom ? "active" : ""}">✏️ Write Your Own</button>
            </div>
            <div id="fw-pick-panel" style="display:${state.flaw?.custom ? "none" : "block"};">
              <div class="tm-list">
                ${flaws.map(f => `<div class="tm-item${state.flaw?.id === f.id ? " selected" : ""}" data-id="${f.id}">
                  <strong>${f.name}</strong>
                  ${f.system?.description ? `<div class="tm-edges">${f.system.description.replace(/<[^>]+>/g,"").substring(0,80)}</div>` : ""}
                </div>`).join("")}
              </div>
            </div>
            <div id="fw-write-panel" style="display:${state.flaw?.custom ? "block" : "none"};">
              <div class="field-label">Flaw Name</div>
              <input type="text" id="fw-custom-name" placeholder="e.g. Reckless to a Fault" value="${state.flaw?.custom ? state.flaw.name : ""}">
            </div>
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Next →", callback: (html) => {
              const isWrite = html.find("#fw-write-btn").hasClass("active");
              if (isWrite) return { custom: true, name: html.find("#fw-custom-name").val().trim() };
              const sel = html.find(".tm-item.selected");
              if (!sel.length) return "NONE";
              const f = flaws.find(x => x.id === sel.data("id"));
              return { custom: false, id: f.id, name: f.name };
            }},
          },
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = state.tm2 ? 45 : 4; break; }
        if (r === "NONE") { ui.notifications.warn("Please select a flaw or write your own."); break; }
        if (r.custom && !r.name) { ui.notifications.warn("Enter a name for your flaw."); break; }
        history.push({ ...state }); state = { ...state, flaw: r }; step = 6; break;
      }

      case 6: { // Drive
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Your Drive</h2>
            <div class="step-label">Step 6 of 8</div>
            <div class="field-hint">What compels your character forward? A Drive is a short phrase capturing your character's core motivation.</div>
            <div class="field-label">Drive</div>
            <input type="text" id="fw-drive" placeholder="e.g. Protect the Innocent, Prove My Worth, Find My Lost Sister" value="${state.drive ?? ""}">
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Next →", callback: (html) => html.find("#fw-drive").val().trim() },
          },
        });
        if (r === null || r === undefined) return;
        if (r === "back") { state = history.pop() ?? state; step = 5; break; }
        if (!r) { ui.notifications.warn("Please enter a drive."); break; }
        history.push({ ...state }); state = { ...state, drive: r }; step = 7; break;
      }

      case 7: { // Advantages
        const esc = t => String(t ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
        const sugg = [...fuWizSuggestedAdvantages(state.tm1), ...fuWizSuggestedAdvantages(state.tm2)];
        const have = state.advantages ?? [];
        const extra = have.filter(n => !sugg.some(a => a.name === n));
        const suggHtml = sugg.length ? `
            <div class="field-label">Suggested by your Trademarks</div>
            <div class="tm-list" style="max-height:230px;overflow:auto;">
              ${sugg.map((a, i) => `<label class="tm-item" style="display:block;cursor:pointer;">
                <input type="checkbox" class="fw-adv-pick" data-i="${i}" ${have.includes(a.name) ? "checked" : ""}>
                <strong>${esc(a.name)}</strong> <span style="font-size:0.75em;color:#666;">(${esc(a.from)}${a.note ? ": " + esc(a.note) : ""})</span>
                ${a.desc ? `<div class="tm-edges">${esc(a.desc)}</div>` : ""}
              </label>`).join("")}
            </div>` : "";
        let picked = {};
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Advantages</h2>
            <div class="step-label">Step 7 of 8</div>
            <div class="field-hint">Tick any you like, and/or write your own below (comma-separated). Skip if preferred.</div>
            ${suggHtml}
            <div class="field-label">${sugg.length ? "Or write your own" : "Advantages"}</div>
            <input type="text" id="fw-advantages" placeholder="e.g. Underworld Contacts, Safecracker" value="${esc(extra.join(", "))}">
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Next →", callback: (html) => {
              const names = [];
              html.find(".fw-adv-pick:checked").each(function () {
                const a = sugg[Number($(this).data("i"))];
                names.push(a.name);
                picked[a.name] = a.desc;
              });
              for (const n of html.find("#fw-advantages").val().split(",").map(a=>a.trim()).filter(Boolean))
                if (!names.includes(n)) names.push(n);
              return names;
            } },
          },
        });
        if (r === null || r === undefined) return;
        if (r === "back") { state = history.pop() ?? state; step = 6; break; }
        history.push({ ...state }); state = { ...state, advantages: r, advDescs: picked }; step = 8; break;
      }

      case 8: { // Starting gear
        const esc = t => String(t ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
        const sugg = fuWizSuggestedGear(state.tm1, state.tm2);
        const have = state.gear ? state.gear.map(g => g.name) : null;   // null = first visit
        const extra = (have ?? []).filter(n => !sugg.some(g => g.name === n));
        const suggHtml = sugg.length ? `
            <div class="field-label">Starting gear from your Trademarks</div>
            <div class="tm-list" style="max-height:230px;overflow:auto;">
              ${sugg.map((g, i) => `<label class="tm-item" style="display:block;cursor:pointer;">
                <input type="checkbox" class="fw-gear-pick" data-i="${i}" ${(have === null || have.includes(g.name)) ? "checked" : ""}>
                <strong>${esc(g.name)}</strong> <span style="font-size:0.75em;color:#666;">(${esc(g.from)})</span>
                ${g.tags.length ? `<div class="tm-edges">Asset &mdash; Tags: ${esc(g.tags.join(", "))}</div>` : ""}
              </label>`).join("")}
            </div>` : "";
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Starting Gear</h2>
            <div class="step-label">Step 8 of 8</div>
            <div class="field-hint">Ordinary gear just grants permission (rope lets you climb). Anything with Tags becomes a special Asset. Untick what you don't want, or skip.</div>
            ${suggHtml}
            <div class="field-label">${sugg.length ? "Or add your own" : "Gear"} (comma-separated)</div>
            <input type="text" id="fw-gear" placeholder="e.g. Rope, Lantern, Lockpicks" value="${esc(extra.join(", "))}">
          </div>`,
          buttons: {
            back: { label: "← Back", callback: () => "back" },
            next: { label: "Review →", callback: (html) => {
              const items = [];
              html.find(".fw-gear-pick:checked").each(function () {
                const g = sugg[Number($(this).data("i"))];
                items.push({ name: g.name, tags: g.tags, basic: g.basic });
              });
              for (const n of html.find("#fw-gear").val().split(",").map(a=>a.trim()).filter(Boolean))
                if (!items.some(g => g.name.toLowerCase() === n.toLowerCase())) items.push({ name: n, tags: [], basic: true });
              return items;
            } },
          },
        });
        if (r === null || r === undefined) return;
        if (r === "back") { state = history.pop() ?? state; step = 7; break; }
        history.push({ ...state }); state = { ...state, gear: r }; step = 9; break;
      }

      case 9: { // Review
        const tm2note = state.tm2 ? `<div class="info" style="margin-top:4px;">⚡ Second trademark costs 1 Drama Point at game start.</div>` : "";
        const r = await fuWizInteractiveDialog({
          title: "FU Character Wizard — Review",
          content: `${WIZARD_CSS}<div class="fu-wiz">
            <h2>Review Your Character</h2>
            <div class="field-hint">Everything look right? Click Create to build the character.</div>
            <div class="review-section">
              <div class="rv-label">Name</div>
              <div class="rv-value" style="font-size:1.1em;font-weight:bold;">${state.name}</div>
            </div>
            <div class="review-section">
              <div class="rv-label">Stats</div>
              <div class="rv-tags">
                <span class="rv-tag">Grit ${state.grit}</span>
                <span class="rv-tag">Spirit ${state.spirit}</span>
                <span class="rv-tag">Cred ${state.cred}</span>
              </div>
              <div style="font-size:0.8em;color:#888;margin-top:4px;">Hits: ${state.grit} &nbsp;|&nbsp; Drama Points: ${state.spirit}</div>
            </div>
            <div class="review-section">
              <div class="rv-label">Trademark 1: ${state.tm1?.name ?? "—"}</div>
              ${state.edges1?.length ? `<div class="rv-tags">${state.edges1.map(e=>`<span class="rv-tag">${e}</span>`).join("")}</div>` : '<div style="color:#888;font-style:italic;font-size:0.85em;">No edges</div>'}
            </div>
            ${state.tm2 ? `<div class="review-section">
              <div class="rv-label">Trademark 2: ${state.tm2.name}</div>
              ${state.edges2?.length ? `<div class="rv-tags">${state.edges2.map(e=>`<span class="rv-tag">${e}</span>`).join("")}</div>` : '<div style="color:#888;font-style:italic;font-size:0.85em;">No edges</div>'}
            </div>${tm2note}` : ""}
            <div class="review-section">
              <div class="rv-label">Flaw</div>
              <div class="rv-value">${state.flaw?.name ?? "—"}</div>
            </div>
            <div class="review-section">
              <div class="rv-label">Drive</div>
              <div class="rv-value">${state.drive ?? "—"}</div>
            </div>
            ${state.advantages?.length ? `<div class="review-section">
              <div class="rv-label">Advantages</div>
              <div class="rv-tags">${state.advantages.map(a=>`<span class="rv-tag">${a}</span>`).join("")}</div>
            </div>` : ""}
            ${state.gear?.length ? `<div class="review-section">
              <div class="rv-label">Gear</div>
              <div class="rv-tags">${state.gear.map(g=>`<span class="rv-tag">${g.name}${g.tags?.length ? " ✦" : ""}</span>`).join("")}</div>
            </div>` : ""}
          </div>`,
          buttons: {
            back:   { label: "← Back",   callback: () => "back" },
            create: { label: "✦ Create Character", callback: () => "create" },
          },
          default: "create",
          width: 500,
        });
        if (!r) return;
        if (r === "back") { state = history.pop() ?? state; step = 8; break; }
        if (r === "create") {
          // Create!
          const actor = await fuWizCreateCharacter(state);
          if (actor) {
            ui.notifications.info(`✦ ${state.name} has entered the world.`);
            actor.sheet.render(true);
            // Post summary to chat
            const edges1str = state.edges1?.length ? state.edges1.join(", ") : "none";
            const edges2str = state.edges2?.length ? state.edges2.join(", ") : "none";
            const advStr = state.advantages?.length ? state.advantages.join(", ") : "none";
            await ChatMessage.create({
              content: `<div style="font-family:var(--font-primary,serif);padding:8px;">
                <strong>⚔ ${state.name}</strong> enters the story.<br>
                <em style="font-size:0.85em;color:#555;">Grit ${state.grit} · Spirit ${state.spirit} · Cred ${state.cred}</em><br><br>
                <strong>Trademark:</strong> ${state.tm1?.name}${state.tm2 ? ` / ${state.tm2.name}` : ""}<br>
                <strong>Flaw:</strong> ${state.flaw?.name ?? "—"}<br>
                <strong>Drive:</strong> ${state.drive ?? "—"}
                ${state.advantages?.length ? `<br><strong>Advantages:</strong> ${advStr}` : ""}
                ${state.gear?.length ? `<br><strong>Gear:</strong> ${state.gear.map(g => g.name).join(", ")}` : ""}
              </div>`,
              speaker: { alias: "FU Character Wizard" },
            });
          }
          return;
        }
        break;
      }

      default:
        return;
    }
  }
}

// ─── Run ───────────────────────────────────────────────────────────────────────
fuRunCharacterWizard();
