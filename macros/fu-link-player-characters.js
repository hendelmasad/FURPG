/**
 * FU — Link All Player Characters (GM, run once)
 * Switches on "Link Actor Data" for every player character, so their tokens share
 * Hits, Drama Points and everything else with the sheet. New characters get this
 * automatically; this catches the ones made before.
 *
 * Tokens already on a map keep their old setting. The report lists any that are still
 * unlinked, and those need to be deleted and replaced from the actor to pick it up.
 */
(async () => {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can run this.");

  const pcs = game.actors.filter(a => a.type === "character");
  const toFix = pcs.filter(a => !a.prototypeToken.actorLink);
  for (const a of toFix) await a.update({ "prototypeToken.actorLink": true });

  // Tokens already placed on scenes that are still unlinked
  const stale = [];
  for (const scene of game.scenes) {
    for (const t of scene.tokens) {
      if (t.actor?.type === "character" && !t.actorLink) stale.push(`${t.name} (${scene.name})`);
    }
  }

  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  await foundry.applications.api.DialogV2.prompt({
    window: { title: "Link Player Characters" },
    content: `<p>${toFix.length} of ${pcs.length} player characters switched to <strong>Link Actor Data</strong>.</p>` +
      (stale.length
        ? `<p>These tokens are still unlinked. Delete each one and drag the character out again:</p><ul>${stale.map(n => `<li>${esc(n)}</li>`).join("")}</ul>`
        : `<p>No unlinked player tokens found on any scene.</p>`),
    ok: { label: "OK" },
    rejectClose: false
  });
})();
