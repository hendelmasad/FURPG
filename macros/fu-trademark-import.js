// Freeform Universal — Trademark Import Macro
// Create a Script Macro in Foundry and paste the contents of this file.
//
// Parses one or more Trademark entries and creates a Trademark Item for each.
// Edges are stored in system.edges[] (genuine nesting). All other rich content
// (thematic description, edge explanations, suggested advantages, suggested drives,
// suggested flaws, suggested assets/gear) is stored as formatted HTML in system.memo.
//
// Expected entry format:
//
//   Trademark: Silk Rope Magus
//
//   Description:
//   A practitioner of the arcane art of Strangling, binding foes with enchanted ropes...
//
//   Edges:
//   - Strangler's Calm
//     - You can act without emotional disruption in stressful situations.
//   - Spirit Sight
//     - You can perceive invisible or hidden spiritual presences.
//
//   Advantages:
//   - The Long Breath
//     - You can hold your breath for impossible lengths of time.
//
//   Suggested Drives:
//   - Prove the Rope Was Worth It
//   - Master the Final Knot
//
//   Suggested Flaws:
//   - Marked by the Rope
//   - Cold Hands, Colder Heart
//
//   Suggested Assets:
//   - Strangler's Silk
//     - Concealed
//     - One Use
//
// A single paste may contain multiple entries; each new "Trademark:" line starts a new one.

const FU_TM_SECTIONS = ["Trademark", "Description", "Edges", "Advantages", "Suggested Drives", "Suggested Flaws", "Suggested Assets"];

const FU_TM_SECTION_RE = /^(Trademark|Description|Edges|Advantages|Suggested Drives|Suggested Flaws|Suggested Assets)\s*:(.*)$/i;

function fuTmIndentOf(line) {
  const expanded = line.replace(/\t/g, "    ");
  return expanded.length - expanded.trimStart().length;
}

function fuTmCanonicalSection(raw) {
  const norm = raw.trim().toLowerCase();
  return FU_TM_SECTIONS.find(s => s.toLowerCase() === norm) || raw.trim();
}

/** Split raw paste into individual Trademark entry blocks, each beginning at "Trademark:" */
function fuTmSplitIntoEntries(rawText) {
  const lines = (rawText || "").replace(/\r\n/g, "\n").split("\n");
  const entries = [];
  let current = null;
  for (const line of lines) {
    const isTrademark = fuTmIndentOf(line) === 0 && /^Trademark\s*:/i.test(line.trim());
    if (isTrademark) {
      if (current !== null) entries.push(current.join("\n"));
      current = [line];
    } else if (current !== null) {
      current.push(line);
    }
  }
  if (current !== null) entries.push(current.join("\n"));
  return entries;
}

/** Split one entry into sections. Returns { sectionLabel: { rest, body } }. */
function fuTmSplitSections(entryText) {
  const lines = entryText.replace(/\r\n/g, "\n").split("\n");
  const sections = {};
  let current = null;
  for (const line of lines) {
    const m = (fuTmIndentOf(line) === 0) ? line.trim().match(FU_TM_SECTION_RE) : null;
    if (m) {
      const label = fuTmCanonicalSection(m[1]);
      current = { rest: m[2].trim(), body: [] };
      sections[label] = current;
    } else if (current) {
      current.body.push(line);
    }
  }
  return sections;
}

/**
 * Parse a nested dash-list where base-indent lines are parent items and
 * deeper lines are child descriptions/sub-items.
 * Returns [{ name, children: [string] }].
 */
function fuTmParseNestedList(bodyLines) {
  const items = [];
  let baseIndent = null;
  let current = null;
  for (const line of bodyLines) {
    if (!line.trim().length) continue;
    const indent = fuTmIndentOf(line);
    const trimmed = line.trim();
    const isDash = trimmed.startsWith("- ");
    if (baseIndent === null) {
      if (!isDash) continue;
      baseIndent = indent;
    }
    if (indent <= baseIndent && isDash) {
      current = { name: trimmed.slice(2).trim(), children: [] };
      if (current.name) items.push(current);
    } else if (current && indent > baseIndent && isDash) {
      const child = trimmed.slice(2).trim();
      if (child) current.children.push(child);
    }
  }
  return items;
}

/** Parse a flat dash-list of names. Returns [string]. */
function fuTmParseFlatList(bodyLines) {
  return bodyLines
    .map(l => l.trim())
    .filter(l => l.startsWith("- "))
    .map(l => l.slice(2).trim())
    .filter(Boolean);
}

/** Collect prose lines (rest + body) into a single trimmed string. */
function fuTmCollectProse(section) {
  if (!section) return "";
  const parts = [section.rest, ...(section.body || [])].filter(Boolean);
  return parts.join("\n").trim();
}

/** Wrap blank-line-delimited paragraphs in <p> tags. */
function fuTmWrapProse(raw) {
  const text = (raw || "").trim();
  if (!text) return "";
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p>${p.replace(/\n/g, " ")}</p>`)
    .join("");
}

/** True if the content is just a placeholder like *(none yet)*. */
function fuTmIsPlaceholder(text) {
  const t = (text || "").trim();
  if (!t) return true;
  return /^\*?\(/.test(t) && /\)\*?$/.test(t);
}

/**
 * Build the system.memo HTML from all the rich sections.
 * Edges go into system.edges[], so their explanations in memo are
 * purely the per-edge description text, listed under an "Edges" heading.
 */
function fuTmBuildMemo(sections, edgesParsed) {
  const parts = [];

  // Thematic description
  const desc = fuTmCollectProse(sections["Description"]);
  if (desc && !fuTmIsPlaceholder(desc)) {
    parts.push(fuTmWrapProse(desc));
  }

  // Edge explanations (each edge's child description lines)
  const edgesWithDesc = edgesParsed.filter(e => e.children.length > 0);
  if (edgesWithDesc.length) {
    parts.push(`<p><strong>Edges</strong></p><ul>${
      edgesWithDesc.map(e =>
        `<li><strong>${e.name}</strong> — ${e.children.join(" ")}</li>`
      ).join("")
    }</ul>`);
  }

  // Suggested Advantages
  const advParsed = fuTmParseNestedList(sections["Advantages"]?.body || []);
  const advRest = sections["Advantages"]?.rest || "";
  const advContent = ([advRest, ...(sections["Advantages"]?.body || [])].join("\n")).trim();
  if (advParsed.length && !fuTmIsPlaceholder(advContent)) {
    parts.push(`<p><strong>Suggested Advantages</strong></p><ul>${
      advParsed.map(a => {
        const desc = a.children.length ? ` — ${a.children.join(" ")}` : "";
        return `<li><strong>${a.name}</strong>${desc}</li>`;
      }).join("")
    }</ul>`);
  }

  // Suggested Drives
  const drives = fuTmParseFlatList(sections["Suggested Drives"]?.body || []);
  if (drives.length) {
    parts.push(`<p><strong>Suggested Drives</strong></p><ul>${
      drives.map(d => `<li>${d}</li>`).join("")
    }</ul>`);
  }

  // Suggested Flaws
  const flaws = fuTmParseFlatList(sections["Suggested Flaws"]?.body || []);
  if (flaws.length) {
    parts.push(`<p><strong>Suggested Flaws</strong></p><ul>${
      flaws.map(f => `<li>${f}</li>`).join("")
    }</ul>`);
  }

  // Suggested Assets/Gear
  const assetsParsed = fuTmParseNestedList(sections["Suggested Assets"]?.body || []);
  const assetsContent = (sections["Suggested Assets"]?.body || []).join("\n").trim();
  if (assetsParsed.length && !fuTmIsPlaceholder(assetsContent)) {
    parts.push(`<p><strong>Suggested Assets</strong></p><ul>${
      assetsParsed.map(a => {
        const tags = a.children.length ? ` <em>[${a.children.join(", ")}]</em>` : "";
        return `<li><strong>${a.name}</strong>${tags}</li>`;
      }).join("")
    }</ul>`);
  }

  return parts.join("\n");
}

/** Parse a single entry block into a normalized Trademark data object, or null. */
function fuTmParseEntry(entryText) {
  const sections = fuTmSplitSections(entryText);

  const name = (sections["Trademark"]?.rest || "").replace(/\s*\n\s*/g, " ").trim();
  if (!name) return null;

  // Edges: names go into system.edges[]; descriptions go into memo
  const edgesParsed = fuTmParseNestedList(sections["Edges"]?.body || []);
  const edges = edgesParsed.map(e => e.name).filter(Boolean);

  const memo = fuTmBuildMemo(sections, edgesParsed);

  return { name, edges, memo };
}

/** Create a Trademark Item in Foundry from parsed data. */
async function fuTmCreateTrademark(data) {
  await Item.create({
    name: data.name,
    type: "trademark",
    system: {
      edges: data.edges,
      memo: data.memo
    }
  });
}

async function fuTmImportEntries(rawText) {
  const entries = fuTmSplitIntoEntries(rawText);
  if (!entries.length) {
    ui.notifications.warn("Trademark Import: no entries found. Each entry must start with a top-level 'Trademark:' line.");
    return;
  }

  let created = 0;
  for (const entry of entries) {
    let data;
    try {
      data = fuTmParseEntry(entry);
    } catch (err) {
      console.warn("FU Trademark Import — failed to parse an entry, skipping.", err, entry);
      continue;
    }
    if (!data) {
      console.warn("FU Trademark Import — entry had no usable name, skipping.", entry);
      continue;
    }
    try {
      await fuTmCreateTrademark(data);
      created++;
    } catch (err) {
      console.warn(`FU Trademark Import — failed to create "${data.name}", skipping.`, err);
    }
  }

  ui.notifications.info(`Trademark Import: ${created} trademark(s) created.`);
}

// ── Dialog ──────────────────────────────────────────────────────────────────

const FU_TM_PLACEHOLDER = [
  "Trademark: Silk Rope Magus",
  "",
  "Description:",
  "A practitioner of the arcane art of Strangling...",
  "",
  "Edges:",
  "- Strangler's Calm",
  "  - You can act without emotional disruption in tense moments.",
  "- Spirit Sight",
  "  - You can perceive invisible or hidden spiritual presences.",
  "",
  "Advantages:",
  "- The Long Breath",
  "  - You can hold your breath for impossible lengths of time.",
  "",
  "Suggested Drives:",
  "- Prove the Rope Was Worth It",
  "- Master the Final Knot",
  "",
  "Suggested Flaws:",
  "- Marked by the Rope",
  "",
  "Suggested Assets:",
  "- Strangler's Silk",
  "  - Concealed",
  "  - One Use"
].join("&#10;");

new Dialog({
  title: "Trademark Import",
  content: `
    <form>
      <p style="font-family:'Cinzel','Georgia',serif;color:#5C3D11;font-weight:600;letter-spacing:1px;margin-bottom:4px;">FREEFORM UNIVERSAL</p>
      <p style="font-family:'Crimson Text',serif;color:#5C3D11;margin-bottom:8px;">
        Paste one or more Trademark entries below. Each entry begins with a
        <strong>Trademark:</strong> line. Edges are created as real Edge data.
        Description, Advantages, Drives, Flaws, and Assets are saved in the
        Notes &amp; Capabilities section.
      </p>
      <textarea name="tmtext" rows="22" style="width:100%;font-family:monospace;font-size:12px;background:#F0E8C8;color:#1C1208;border:1px solid #8B6914;border-radius:2px;padding:6px;"
        placeholder="${FU_TM_PLACEHOLDER}"></textarea>
    </form>
  `,
  buttons: {
    import: {
      icon: '<i class="fas fa-stamp"></i>',
      label: "Import",
      callback: async (html) => {
        const text = html.find("[name='tmtext']").val();
        await fuTmImportEntries(text);
      }
    },
    cancel: { icon: '<i class="fas fa-times"></i>', label: "Cancel" }
  },
  default: "import"
}, { classes: ["freeform-universal", "fu-trademark-import", "dialog"], width: 600, height: 560 }).render(true);
