/**
 * FU — Add Starting Gear
 * Select a character token (or use your assigned character), run this macro.
 * It reads the character's Trademarks, finds each one's Starting Gear / Suggested
 * Assets list in the fu-trademarks compendium, and offers to add what's missing.
 *   Plain names        -> Basic gear (permission only, adds no dice)
 *   Names with [Tags]  -> special Assets with those tags
 * Items the character already has (same name) are skipped.
 */
(async () => {
  const PACK = "freeform-universal.fu-trademarks";
  const esc = t => String(t ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

  // ── Pick the actor ──
  const tokens = canvas?.tokens?.controlled ?? [];
  let actor = null;
  if (tokens.length > 1) return ui.notifications.warn("FU Add Gear: select only one token.");
  if (tokens.length === 1) actor = tokens[0].actor;
  else actor = game.user.character;
  if (!actor) return ui.notifications.warn("FU Add Gear: select a character token first.");
  if (actor.type !== "character") return ui.notifications.warn("FU Add Gear: that isn't a player character.");
  if (!actor.isOwner) return ui.notifications.warn("FU Add Gear: you don't own that character.");

  // ── The character's Trademarks, matched to the compendium by name ──
  const myTms = actor.items.filter(i => i.type === "trademark");
  if (!myTms.length) return ui.notifications.warn(`FU Add Gear: ${actor.name} has no Trademarks.`);
  const pack = game.packs.get(PACK);
  if (!pack) return ui.notifications.warn(`FU Add Gear: compendium "${PACK}" not found.`);
  const index = await pack.getIndex({ fields: ["name"] });
  const norm = s => String(s ?? "").trim().toLowerCase();

  const found = [];
  const noMatch = [];
  for (const t of myTms) {
    const hit = index.find(e => norm(e.name) === norm(t.name));
    if (!hit) { noMatch.push(t.name); continue; }
    const doc = await pack.getDocument(hit._id);
    found.push({ name: t.name, memo: doc?.system?.memo ?? "" });
  }

  // ── Parse "Starting Gear" / "Suggested Assets" lists out of the memo HTML ──
  const sugg = [];
  for (const tm of found) {
    if (!tm.memo) continue;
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
        else { const c = li.cloneNode(true); c.querySelector("em")?.remove(); name = c.textContent.trim(); }
        if (!name || sugg.some(g => norm(g.name) === norm(name))) continue;
        sugg.push({ name, tags, basic: tags.length === 0, from: tm.name });
      }
    }
  }

  const haveGear = new Set(actor.items.filter(i => i.type === "gear").map(i => norm(i.name)));
  const missing = sugg.filter(g => !haveGear.has(norm(g.name)));
  const already = sugg.length - missing.length;

  if (!sugg.length) {
    return ui.notifications.info(`FU Add Gear: no starting gear found in ${actor.name}'s Trademarks` +
      (noMatch.length ? ` (not in compendium: ${noMatch.join(", ")})` : "."));
  }
  if (!missing.length) {
    return ui.notifications.info(`FU Add Gear: ${actor.name} already has all ${sugg.length} starting items.`);
  }

  // ── Confirm which to add ──
  const rows = missing.map((g, i) => `
    <label style="display:block;padding:4px 2px;cursor:pointer;">
      <input type="checkbox" class="fag-pick" data-i="${i}" checked>
      <strong>${esc(g.name)}</strong>
      ${g.tags.length ? `<em>[${esc(g.tags.join(", "))}]</em> — Asset` : "— Gear"}
      <span style="opacity:.6;font-size:.85em;">(${esc(g.from)})</span>
    </label>`).join("");
  const note = [
    already ? `${already} already on the sheet, skipped.` : "",
    noMatch.length ? `Not found in compendium: ${esc(noMatch.join(", "))}.` : ""
  ].filter(Boolean).join(" ");

  const picked = await new Promise(resolve => {
    new Dialog({
      title: `Add Starting Gear — ${actor.name}`,
      content: `<div style="max-height:360px;overflow:auto;">${rows}</div>
        ${note ? `<p style="opacity:.7;font-size:.85em;margin-top:8px;">${note}</p>` : ""}`,
      buttons: {
        add: { label: "Add selected", callback: html => resolve(
          [...html[0].querySelectorAll(".fag-pick")].filter(c => c.checked).map(c => missing[+c.dataset.i])) },
        cancel: { label: "Cancel", callback: () => resolve(null) }
      },
      default: "add",
      close: () => resolve(null)
    }, { width: 460 }).render(true);
  });
  if (!picked?.length) return;

  await actor.createEmbeddedDocuments("Item", picked.map(g => ({
    name: g.name,
    type: "gear",
    system: {
      description: "", cost: 0, basic: !!g.basic,
      tags: g.tags.map(t => ({ id: foundry.utils.randomID(), name: t }))
    }
  })));
  ui.notifications.info(`Added ${picked.length} item${picked.length === 1 ? "" : "s"} to ${actor.name}.`);
})();
