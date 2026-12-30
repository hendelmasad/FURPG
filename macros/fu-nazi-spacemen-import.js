/**
 * FU — "Nazi Spacemen Must Die!" Trademark Importer  (v2: reads the Markdown doc)
 * Script macro for Foundry VTT v14, freeform-universal system.
 *
 * Instead of hard-coding the trademarks, this macro READS Nazi_Spacemen_Trademarks.md
 * (pick the file, or paste its text), so it stays in step with the doc. Run it again
 * after the doc changes and it updates the items.
 *
 * What it creates (world Items, so players can drag & drop them onto characters):
 *   - Trademarks  (edges in system.edges; category, description, suggested flaws,
 *                  starting gear and the Advantage options in system.memo)
 *   - Advantages  (flat Items, one per ```Advantage:``` block)
 *   - Assets      (one per ```Asset:``` block; type "gear" internally, with tags)
 *   - Flaws       (optional: each Suggested Flaw as a Flaw Item, name only)
 *
 * Folders:   Trademarks / Advantages / Gear / Flaws, each split into the doc's
 *            categories (Species, Bodies, Uploaded Minds, Backgrounds, Occupations,
 *            Powers) and sub-groups (Noir, Wasteland, Obscure species, ...).
 *
 * Re-running: existing items (same type + name, and for Advantages/Assets the same
 * Trademark) are UPDATED to the doc's text and moved into the right folder, unless you
 * untick "Update existing". GM Notes in the doc are never imported.
 * New items get Observer default ownership so players can see and drag them.
 */

// ─── Settings ────────────────────────────────────────────────────────────────
const FOLDER_NAMES = {
  trademark: "Trademarks",
  advantage: "Advantages",
  gear:      "Gear",        // Assets (internal type is still "gear")
  flaw:      "Flaws"
};
const DEFAULT_OWNERSHIP = 2; // CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER
const BATCH = 100;
const BONDED_NOTE =
  "This Trademark has four Advantages. You must take the first one (the Bond) at character creation; " +
  "the other three can be bought later with advances. A character only ever has one Bond. " +
  "The Bond isn't a beast, it's a chance: winning a great beast over is something you do in play. " +
  "A beast is a companion with its own opinions, and the rider makes the Checks for what it does using its Tags. " +
  "A young beast has Hits 3, Armour 1 and the Tags on its Asset.";

// ===== PARSER-START =====
const normName = (s) => String(s).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const stripMd  = (s) => String(s).replace(/`/g, "").trim();
const splitList = (s) => String(s).replace(/\.\s*$/, "").split(/,\s+/).map(x => x.trim()).filter(Boolean);

/** Turn one fenced block into [{key, value, list}] fields. */
function parseBlockFields(blockLines) {
  const fields = [];
  let cur = null;
  for (const raw of blockLines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const m = line.match(/^(Trademark|Memo|Suggested Flaws|Starting gear|Edges|Advantage|Description|Asset|Cost|Tags):\s*(.*)$/);
    if (m) { cur = { key: m[1], value: m[2].trim(), list: [] }; fields.push(cur); continue; }
    const b = line.match(/^\s*-\s+(.*)$/);
    if (b && cur) { cur.list.push(b[1].trim()); continue; }
    if (cur) cur.value += " " + line.trim();
  }
  return fields;
}

/** Parse the "Trademark Categories" table into rows with tokens (name + sub-group). */
function parseCategoryTable(lines) {
  const rows = [];
  let inTable = false;
  for (const line of lines) {
    if (!inTable) { if (/^\|\s*Category\s*\|/i.test(line)) inTable = true; continue; }
    if (!/^\|/.test(line)) break;
    if (/^\|\s*-/.test(line)) continue;
    const cells = line.split("|").map(c => c.trim());
    const cat = (cells[1] ?? "").replace(/\*/g, "").trim();
    if (!cat) continue;
    const row = { cat, covers: cells[2] ?? "", limit: cells[3] ?? "", tokens: [] };
    let group = null;
    for (const part of (cells[4] ?? "").split(/(\*[^*]+\*)/)) {
      if (/^\*[^*]+\*$/.test(part)) { group = part.slice(1, -1).replace(/:\s*$/, "").trim(); continue; }
      for (const tok of part.split(/\s*[,.]\s*/)) {
        const name = tok.trim();
        if (name) row.tokens.push({ group, name });
      }
    }
    rows.push(row);
  }
  return rows;
}

/** Parse the whole Markdown document. */
function parseDoc(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  const trademarks = [];
  const advantages = [];
  const assets = [];
  const warnings = [];
  const seen = new Set();

  let inFence = false, block = [], pendingNote = null, currentTm = null;

  const handleBlock = (blockLines) => {
    const f = parseBlockFields(blockLines);
    if (!f.length) return;
    const get = (k) => f.find(x => x.key === k);
    const first = f[0].key;

    if (first === "Trademark") {
      const name = f[0].value;
      if (seen.has(normName(name))) { warnings.push(`Duplicate Trademark block ignored: ${name}`); return; }
      seen.add(normName(name));
      trademarks.push({
        name,
        note: pendingNote,
        memo: get("Memo")?.value ?? "",
        flaws: splitList(get("Suggested Flaws")?.value ?? ""),
        gear: splitList(get("Starting gear")?.value ?? ""),
        edges: get("Edges")?.list ?? [],
        advantages: [],
        category: null, group: null, limit: ""
      });
      currentTm = name;
      pendingNote = null;
    } else if (first === "Advantage") {
      const adv = {
        name: f[0].value,
        trademark: get("Trademark")?.value ?? currentTm ?? "",
        description: get("Description")?.value ?? ""
      };
      advantages.push(adv);
      if (adv.trademark) currentTm = adv.trademark;
    } else if (first === "Asset") {
      assets.push({
        name: f[0].value,
        trademark: get("Trademark")?.value ?? currentTm ?? "",
        cost: parseInt(get("Cost")?.value ?? "0") || 0,
        description: get("Description")?.value ?? "",
        tags: get("Tags")?.list ?? []
      });
    }
  };

  for (const line of lines) {
    if (/^```/.test(line)) {
      if (!inFence) { inFence = true; block = []; }
      else { inFence = false; handleBlock(block); }
      continue;
    }
    if (inFence) { block.push(line); continue; }
    if (/^#{1,6}\s/.test(line)) {
      if (/GM Notes/i.test(line)) break;   // never import the GM-only section
      pendingNote = null;
      continue;
    }
    const m = line.match(/^\*(?!\*)(.+)\*\s*$/);
    if (m) pendingNote = stripMd(m[1]);
  }

  // Attach advantages to their trademark
  const byNorm = new Map(trademarks.map(t => [normName(t.name), t]));
  for (const a of advantages) {
    const t = byNorm.get(normName(a.trademark));
    if (t) t.advantages.push(a);
    else warnings.push(`Advantage "${a.name}" names an unknown Trademark: "${a.trademark}"`);
  }
  for (const a of assets) {
    if (!byNorm.has(normName(a.trademark))) warnings.push(`Asset "${a.name}" has no matching Trademark ("${a.trademark}")`);
  }

  // Categories
  const rows = parseCategoryTable(lines);
  for (const row of rows) {
    for (const { group, name } of row.tokens) {
      const t = byNorm.get(normName(name)) ?? byNorm.get(normName("Mind Mage: " + name));
      if (t) { t.category = row.cat; t.group = group; t.limit = row.limit; }
      else warnings.push(`Category table lists "${name}" (${row.cat}) but no Trademark block has that name`);
    }
  }
  for (const t of trademarks) {
    if (!t.category) warnings.push(`"${t.name}" isn't in the category table; filed under Uncategorized`);
  }

  return { trademarks, advantages, assets, warnings };
}
// ===== PARSER-END =====

// ─── Foundry side ────────────────────────────────────────────────────────────
const esc = (s) => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const ul = (arr) => `<ul>${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const unesc = (s) => String(s).replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const SCOPE = "freeform-universal";

function buildMemo(tm) {
  let html = "";
  if (tm.category) {
    html += `<p><strong>Category:</strong> ${esc(tm.category)}${tm.group ? ` &rsaquo; ${esc(tm.group)}` : ""}` +
            `${tm.limit ? ` (${esc(tm.limit)})` : ""}</p>`;
  }
  if (tm.group && /ask the gm/i.test(tm.group)) {
    html += `<p><strong>Ask the GM first.</strong> This one touches a big mystery in the setting.</p>`;
  }
  if (tm.note) html += `<p><em>${esc(tm.note)}</em></p>`;
  html += `<p>${esc(tm.memo)}</p>`;
  if (tm.flaws.length) html += `<h3>Suggested Flaws</h3>${ul(tm.flaws)}`;
  if (tm.gear.length)  html += `<h3>Starting Gear</h3>${ul(tm.gear)}`;
  if (tm.advantages.length) {
    const bonded = tm.advantages.length === 4;
    html += `<h3>${bonded ? "Advantages (the Bond is required)" : "Advantages (pick one)"}</h3><ul>` +
      tm.advantages.map(a => `<li><strong>${esc(a.name)}</strong> — ${esc(a.description)}</li>`).join("") + `</ul>`;
    if (bonded) html += `<p><em>${esc(BONDED_NOTE)}</em></p>`;
  }
  return html;
}

const folderCache = new Map();
async function getFolder(name, parentId) {
  const k = `${parentId ?? ""}|${name}`;
  if (folderCache.has(k)) return folderCache.get(k);
  let f = game.folders.find(x => x.type === "Item" && x.name === name && (x.folder?.id ?? null) === (parentId ?? null));
  if (!f) f = await Folder.create({ name, type: "Item", folder: parentId ?? null });
  folderCache.set(k, f);
  return f;
}
async function folderFor(rootName, path) {
  let f = await getFolder(rootName, null);
  for (const seg of path) f = await getFolder(seg, f.id);
  return f.id;
}

/** Index existing world items so we can update instead of duplicate. */
function indexExisting() {
  const idx = new Map();
  for (const it of game.items) {
    let tmName = "";
    if (it.type === "advantage" || it.type === "gear") {
      tmName = it.getFlag(SCOPE, "nsmTrademark") ??
        unesc((String(it.system?.description ?? "").match(/Trademark:\s*([^<]+)<\/em>/) ?? [])[1] ?? "");
    }
    const k = `${it.type}|${normName(it.name)}|${normName(tmName)}`;
    if (!idx.has(k)) idx.set(k, it);
  }
  return idx;
}
const keyOf = (type, name, tm = "") => `${type}|${normName(name)}|${normName(tm)}`;

async function run(text, opts) {
  const doc = parseDoc(text);
  const { trademarks, assets } = doc;
  if (!trademarks.length) {
    ui.notifications.error("Nazi Spacemen import: no Trademark blocks found. Is this the right file?");
    return;
  }

  const pathOf = (tm) => tm ? [tm.category ?? "Uncategorized", tm.group].filter(Boolean) : ["Uncategorized"];
  const tmByNorm = new Map(trademarks.map(t => [normName(t.name), t]));

  // Build the list of wanted items
  const wanted = [];   // { type, root, path, name, trademark, system, flags }
  for (const tm of trademarks) {
    wanted.push({
      type: "trademark", root: FOLDER_NAMES.trademark, path: pathOf(tm), name: tm.name, trademark: "",
      system: { edges: tm.edges, memo: buildMemo(tm) }
    });
    if (opts.advantages) {
      for (const a of tm.advantages) {
        wanted.push({
          type: "advantage", root: FOLDER_NAMES.advantage, path: pathOf(tm), name: a.name, trademark: tm.name,
          system: { description: `<p>${esc(a.description)}</p><p><em>Trademark: ${esc(tm.name)}</em></p>` }
        });
      }
    }
  }
  if (opts.advantages) {
    for (const a of doc.advantages) {   // advantages whose Trademark wasn't found
      if (tmByNorm.has(normName(a.trademark))) continue;
      wanted.push({
        type: "advantage", root: FOLDER_NAMES.advantage, path: ["Uncategorized"], name: a.name, trademark: a.trademark,
        system: { description: `<p>${esc(a.description)}</p><p><em>Trademark: ${esc(a.trademark)}</em></p>` }
      });
    }
  }
  if (opts.assets) {
    for (const a of assets) {
      const tm = tmByNorm.get(normName(a.trademark));
      wanted.push({
        type: "gear", root: FOLDER_NAMES.gear, path: pathOf(tm), name: a.name, trademark: a.trademark,
        system: {
          description: `<p>${esc(a.description)}</p><p><em>Trademark: ${esc(a.trademark)}</em></p>`,
          cost: a.cost,
          tags: a.tags.map(t => ({ id: foundry.utils.randomID(), name: t }))
        }
      });
    }
  }
  if (opts.flaws) {
    const flawMap = new Map();   // normName -> { name, tms[], path }
    for (const tm of trademarks) {
      for (const f of tm.flaws) {
        const k = normName(f);
        if (!flawMap.has(k)) flawMap.set(k, { name: f, tms: [], path: pathOf(tm) });
        flawMap.get(k).tms.push(tm.name);
      }
    }
    for (const f of flawMap.values()) {
      wanted.push({
        type: "flaw", root: FOLDER_NAMES.flaw, path: f.path, name: f.name, trademark: "",
        system: { description: `<p><em>Suggested for ${esc(f.tms.join(", "))}.</em></p>` }
      });
    }
  }

  const existing = indexExisting();
  const toCreate = [], toUpdate = [];
  let unchangedSkips = 0;

  const countsBy = (arr, t) => arr.filter(w => w.type === t).length;
  const plan = wanted.map(w => ({ w, ex: existing.get(keyOf(w.type, w.name, w.trademark)) }));
  const newCount = plan.filter(p => !p.ex).length;
  const oldCount = plan.length - newCount;

  if (opts.dryRun) {
    const msg = `DRY RUN — parsed ${trademarks.length} Trademarks, ${doc.advantages.length} Advantages, ${assets.length} Assets. ` +
      `Would create ${newCount} and ${opts.update ? "update" : "skip"} ${oldCount}. ${doc.warnings.length} warnings (see console, F12).`;
    ui.notifications.info(`Nazi Spacemen import: ${msg}`);
    console.log("Nazi Spacemen import (dry run):", msg, { warnings: doc.warnings, wanted, plan });
    return;
  }

  ui.notifications.info(`Nazi Spacemen import: working on ${wanted.length} items…`);

  for (const { w, ex } of plan) {
    const folder = await folderFor(w.root, w.path);
    const flags = { [SCOPE]: { nsm: true, nsmTrademark: w.trademark || null } };
    if (!ex) {
      toCreate.push({ name: w.name, type: w.type, folder, system: w.system, flags, ownership: { default: DEFAULT_OWNERSHIP } });
    } else if (opts.update) {
      const upd = { _id: ex.id, folder };
      for (const [k, v] of Object.entries(w.system)) upd[`system.${k}`] = v;
      upd[`flags.${SCOPE}.nsm`] = true;
      upd[`flags.${SCOPE}.nsmTrademark`] = w.trademark || null;
      toUpdate.push(upd);
    } else {
      unchangedSkips++;
    }
  }

  for (let i = 0; i < toCreate.length; i += BATCH) await Item.createDocuments(toCreate.slice(i, i + BATCH));
  for (let i = 0; i < toUpdate.length; i += BATCH) await Item.updateDocuments(toUpdate.slice(i, i + BATCH));

  const made = (t) => toCreate.filter(d => d.type === t).length;
  const summary =
    `Created ${made("trademark")} Trademarks, ${made("advantage")} Advantages, ${made("gear")} Assets, ${made("flaw")} Flaws. ` +
    `Updated ${toUpdate.length}.` + (unchangedSkips ? ` Skipped ${unchangedSkips} existing.` : "") +
    (doc.warnings.length ? ` ${doc.warnings.length} warnings in the console (F12).` : "");
  ui.notifications.info(`Nazi Spacemen import: ${summary}`);
  console.log("Nazi Spacemen import:", summary, { warnings: doc.warnings });
}

// ─── Prompt ──────────────────────────────────────────────────────────────────
if (!game.user.isGM) {
  ui.notifications.warn("Only a GM can run the Nazi Spacemen import.");
} else {
  const result = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Import: Nazi Spacemen Must Die! Trademarks", resizable: true },
    position: { width: 560 },
    content: `
      <p>Pick <strong>Nazi_Spacemen_Trademarks.md</strong> (or paste its text below). The GM Notes section is never imported.</p>
      <div class="form-group"><label>Markdown file</label><input type="file" name="file" accept=".md,.txt,text/markdown,text/plain"></div>
      <div class="form-group stacked"><label>…or paste the text</label><textarea name="text" rows="6" style="width:100%" placeholder="Paste the whole document here"></textarea></div>
      <hr>
      <div class="form-group"><label>Create Advantages</label><input type="checkbox" name="advantages" checked></div>
      <div class="form-group"><label>Create Assets</label><input type="checkbox" name="assets" checked></div>
      <div class="form-group"><label>Create suggested Flaws as Items (hundreds)</label><input type="checkbox" name="flaws"></div>
      <div class="form-group"><label>Update items that already exist</label><input type="checkbox" name="update" checked></div>
      <div class="form-group"><label>Dry run (parse and count only)</label><input type="checkbox" name="dryRun"></div>`,
    render: (event, dialog) => {
      const el = dialog.element;
      el.querySelector('input[name="file"]')?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (file) el.querySelector('textarea[name="text"]').value = await file.text();
      });
    },
    ok: {
      label: "Import",
      callback: (event, button) => {
        const f = button.form.elements;
        return {
          text: f.text.value,
          opts: {
            advantages: f.advantages.checked,
            assets: f.assets.checked,
            flaws: f.flaws.checked,
            update: f.update.checked,
            dryRun: f.dryRun.checked
          }
        };
      }
    },
    rejectClose: false
  });

  if (result) {
    if (!result.text.trim()) ui.notifications.warn("Nazi Spacemen import: choose the file or paste its text first.");
    else await run(result.text, result.opts);
  }
}
