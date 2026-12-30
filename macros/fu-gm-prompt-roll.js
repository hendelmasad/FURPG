/**
 * FU — GM: Prompt a Player to Roll
 * Select a player character's token and run this macro. The Action Roller opens
 * on that character's owner's screen. They build their pool and send it to you as
 * usual, and you confirm in the GM review window.
 */
(async () => {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can prompt a roll.");

  const tokens = canvas?.tokens?.controlled ?? [];
  if (tokens.length === 0) return ui.notifications.warn("Select a player character's token first.");
  if (tokens.length > 1) return ui.notifications.warn("Select just one token.");

  const actor = tokens[0].actor;
  if (!actor || actor.type !== "character") {
    return ui.notifications.warn("That token isn't a player character.");
  }

  // The owner is a non-GM user with Owner permission on this character.
  const owners = game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
  if (!owners.length) return ui.notifications.warn(`${actor.name} has no player owner.`);
  const online = owners.filter(u => u.active);
  if (!online.length) {
    return ui.notifications.warn(`${owners.map(u => u.name).join(", ")} ${owners.length > 1 ? "are" : "is"} not online.`);
  }

  for (const u of online) {
    game.socket.emit("system.freeform-universal", {
      type: "openRoller",
      userId: u.id,
      actorId: actor.id
    });
  }
  ui.notifications.info(`Roller opened for ${online.map(u => u.name).join(", ")} (${actor.name}).`);
})();
