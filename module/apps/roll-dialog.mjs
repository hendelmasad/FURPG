import { PressureTracker } from "./pressure-tracker.mjs";

// FU 2e six-outcome Oracle (the only Oracle: Changelog #27 + the table's decision to
// settle on six outcomes; the Action Tales four-band variant is no longer in the code).
const ORACLE = {
  6: "FU.Oracle.YesAnd",
  5: "FU.Oracle.Yes",
  4: "FU.Oracle.YesBut",
  3: "FU.Oracle.NoBut",
  2: "FU.Oracle.No",
  1: "FU.Oracle.NoAnd"
};

/**
 * The one place a Check is resolved. Each Danger Die cancels one Action Die showing
 * the same face; the highest remaining Action Die is the result; every extra 6 among
 * the remaining dice is a Boon. A Botch happens ONLY when every Action Die is
 * cancelled: it counts as a 1 and never has Boons. A lone surviving 1 is a plain
 * "No, and...".
 *
 * Used by FURollDialog.execute() and the A Little Luck handler so the rules cannot
 * drift apart.
 */
export function resolveCheck(actionValues, dangerValues) {
  const actionRolls = actionValues.map(v => ({ value: v, cancelled: false }));
  const dangerRolls = dangerValues.map(v => ({ value: v, cancelled: false }));

  for (const dd of dangerRolls) {
    const matchIdx = actionRolls.findIndex(ar => !ar.cancelled && ar.value === dd.value);
    if (matchIdx !== -1) {
      actionRolls[matchIdx].cancelled = true;
      dd.cancelled = true;
    }
  }

  const remaining = actionRolls.filter(a => !a.cancelled).map(a => a.value);
  let outcome = 0, oracleLabel, boons = 0, botch = false;

  if (remaining.length === 0) {
    botch = true;
    oracleLabel = game.i18n.localize("FU.Oracle.Botch");
  } else {
    const highest = Math.max(...remaining);
    outcome = highest;
    oracleLabel = game.i18n.localize(ORACLE[highest]);
    if (highest === 6) boons = Math.max(0, remaining.filter(v => v === 6).length - 1);
  }

  return { actionRolls, dangerRolls, remaining, botch, outcome, oracleLabel, boons };
}

/**
 * A Little Luck — post-roll, pre-cancellation nudge dialog.
 *
 * Shows both the Action and Danger pools as adjustable dice. Each click on a
 * die's +/- button spends one of the player's declared luck points to move
 * that die's result by one pip (clamped 1-6). The player can spend points
 * across as many dice, in either pool, as they like, until the budget runs
 * out or they confirm early with points unspent.
 *
 * Resolves to the number of luck points actually spent (so the chat
 * breakdown only reports real spend, not the declared maximum).
 */
export function promptALittleLuck({ actionValues, dangerValues, budget }) {
  return new Promise(resolve => {
    const state = {
      action: actionValues.slice(),
      danger: dangerValues.slice(),
      spent: 0
    };

    const renderDie = (pool, idx, value) => `
      <div class="fu-luck-die" data-pool="${pool}" data-idx="${idx}">
        <button type="button" class="fu-luck-btn" data-dir="down" data-pool="${pool}" data-idx="${idx}" ${value <= 1 ? "disabled" : ""}>-</button>
        <span class="fu-luck-val">${value}</span>
        <button type="button" class="fu-luck-btn" data-dir="up" data-pool="${pool}" data-idx="${idx}" ${value >= 6 ? "disabled" : ""}>+</button>
      </div>`;

    const renderContent = () => `
      <div class="fu-luck-dialog">
        <p class="fu-luck-hint">${game.i18n.localize("FU.AR.ALittleLuckHint")}</p>
        <p class="fu-luck-budget">${game.i18n.localize("FU.DramaPoints")}:
          <span class="fu-luck-remaining">${budget - state.spent}</span> / ${budget}
        </p>
        <p class="fu-luck-pool-label">${game.i18n.localize("FU.ActionDice")}</p>
        <div class="fu-luck-dice fu-luck-action">
          ${state.action.map((v, i) => renderDie("action", i, v)).join("")}
        </div>
        <p class="fu-luck-pool-label">${game.i18n.localize("FU.DangerDice")}</p>
        <div class="fu-luck-dice fu-luck-danger">
          ${state.danger.length ? state.danger.map((v, i) => renderDie("danger", i, v)).join("") : `<p class="ar-empty">—</p>`}
        </div>
      </div>`;

    const dlg = new Dialog({
      title: game.i18n.localize("FU.AR.ALittleLuck"),
      content: renderContent(),
      buttons: {
        confirm: {
          label: game.i18n.localize("FU.Confirm"),
          callback: () => resolve({ action: state.action, danger: state.danger, spent: state.spent })
        }
      },
      default: "confirm",
      render: html => {
        const refresh = () => {
          html.find(".fu-luck-dialog").replaceWith(renderContent());
          bind();
        };
        const bind = () => {
          html.find(".fu-luck-btn").off("click").on("click", ev => {
            if (state.spent >= budget) return;
            const dir  = ev.currentTarget.dataset.dir;
            const pool = ev.currentTarget.dataset.pool;
            const idx  = Number(ev.currentTarget.dataset.idx);
            const arr  = state[pool];
            if (!arr || arr[idx] === undefined) return;
            const delta = dir === "up" ? 1 : -1;
            const next  = arr[idx] + delta;
            if (next < 1 || next > 6) return;
            arr[idx] = next;
            state.spent += 1;
            refresh();
          });
        };
        bind();
      },
      close: () => resolve({ action: state.action, danger: state.danger, spent: state.spent })
    }, { resizable: true, classes: ["fu-resizable-dialog"] });
    dlg.render(true);
  });
}

/**
 * Roll with Mastery — after the pool is rolled and BEFORE Danger Dice cancel
 * anything, the player may re-roll one Action Die and must keep the new result.
 * Resolves to the index of the chosen Action Die, or null to keep the roll as is.
 * The lowest Action Die is pre-selected as a sensible default.
 */
export function promptMasteryReroll({ actionValues, dangerValues }) {
  return new Promise(resolve => {
    let selected = actionValues.indexOf(Math.min(...actionValues));
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); };

    const content = `
      <div class="fu-mastery-dialog">
        <p class="fu-luck-hint">${game.i18n.localize("FU.Mastery.Hint")}</p>
        <p class="fu-luck-pool-label">${game.i18n.localize("FU.ActionDice")}</p>
        <div class="fu-mastery-dice">
          ${actionValues.map((v, i) => `<button type="button" class="fu-mastery-die${i === selected ? " selected" : ""}" data-idx="${i}">${v}</button>`).join("")}
        </div>
        <p class="fu-luck-pool-label">${game.i18n.localize("FU.DangerDice")}</p>
        <div class="fu-mastery-dice">
          ${dangerValues.length ? dangerValues.map(v => `<span class="fu-die fu-danger-die face-${v}">${v}</span>`).join("") : `<p class="ar-empty">—</p>`}
        </div>
      </div>`;

    new Dialog({
      title: game.i18n.localize("FU.Mastery.Title"),
      content,
      buttons: {
        reroll: {
          label: game.i18n.localize("FU.Mastery.Reroll"),
          callback: () => finish(selected)
        },
        keep: {
          label: game.i18n.localize("FU.Mastery.Keep"),
          callback: () => finish(null)
        }
      },
      default: "reroll",
      render: html => {
        html.find(".fu-mastery-die").on("click", ev => {
          selected = Number(ev.currentTarget.dataset.idx);
          html.find(".fu-mastery-die").removeClass("selected");
          ev.currentTarget.classList.add("selected");
        });
      },
      close: () => finish(null)
    }, { resizable: true, classes: ["fu-resizable-dialog"] }).render(true);
  });
}

export class FURollDialog extends Dialog {
  static open({ actor = null, action = 1, danger = 0 } = {}) {
    const content = `
      <form class="fu-roll-dialog">
        <div class="form-group">
          <label>${game.i18n.localize("FU.ActionDice")}</label>
          <input type="number" name="action" value="${action}" min="1" step="1" />
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("FU.DangerDice")}</label>
          <input type="number" name="danger" value="${danger}" min="0" step="1" />
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("FU.RollFlavor")}</label>
          <input type="text" name="flavor" value="" placeholder="${game.i18n.localize("FU.RollFlavorPH")}" />
        </div>
      </form>
    `;

    new Dialog({
      title: game.i18n.localize("FU.RollTitle"),
      content,
      buttons: {
        roll: {
          label: game.i18n.localize("FU.Roll"),
          callback: async html => {
            const a = Math.max(1, parseInt(html.find("[name='action']").val()) || 1);
            const d = Math.max(0, parseInt(html.find("[name='danger']").val()) || 0);
            const flavor = html.find("[name='flavor']").val() || "";
            await FURollDialog.execute({ actor, action: a, danger: d, flavor });
          }
        },
        cancel: { label: game.i18n.localize("FU.Cancel") }
      },
      default: "roll"
    }, { resizable: true, classes: ["fu-resizable-dialog"] }).render(true);
  }

  /**
   * Tag every dice term in a Roll with a Dice So Nice colorset name. DSN's appearance
   * resolver reads `term.options.colorset` first when deciding how to render a throw,
   * so this is how we colour the Action pool vs the Danger pool differently.
   */
  static _applyColorset(roll, colorset) {
    for (const term of roll.dice) {
      term.options ??= {};
      term.options.colorset = colorset;
    }
  }

  static async execute({ actor = null, action = 1, danger = 0, flavor = "", breakdown = null, mastery = false, question = "" }) {
    // Two separate Roll objects so Dice So Nice can colour Action vs Danger dice distinctly.
    const actionRoll = new Roll(`${action}d6`);
    await actionRoll.evaluate({ async: true });

    let dangerRoll = null;
    if (danger > 0) {
      dangerRoll = new Roll(`${danger}d6`);
      await dangerRoll.evaluate({ async: true });
    }

    const actionResults = actionRoll.dice[0].results.map(r => r.result);
    const dangerResults = dangerRoll ? dangerRoll.dice[0].results.map(r => r.result) : [];

    // Dice So Nice availability (needed early: with Mastery the original throw is
    // animated BEFORE the player is asked which Action Die to re-roll).
    const dsnActive = !!game.modules.get("dice-so-nice")?.active && !!game.dice3d;
    let dsnShown = false;
    let masteryInfo = null;

    if (mastery) {
      if (dsnActive) {
        FURollDialog._applyColorset(actionRoll, "fu-action");
        if (dangerRoll) FURollDialog._applyColorset(dangerRoll, "fu-danger");
        const shows = [game.dice3d.showForRoll(actionRoll, game.user, true)];
        if (dangerRoll) shows.push(game.dice3d.showForRoll(dangerRoll, game.user, true));
        await Promise.all(shows);
        dsnShown = true;
      }
      const pick = await promptMasteryReroll({ actionValues: actionResults, dangerValues: dangerResults });
      if (pick !== null && pick !== undefined && actionResults[pick] !== undefined) {
        const reroll = new Roll("1d6");
        await reroll.evaluate({ async: true });
        const was = actionResults[pick];
        const now = reroll.dice[0].results[0].result;
        actionResults[pick] = now;
        masteryInfo = { index: pick, from: was, to: now };
        if (dsnActive) {
          FURollDialog._applyColorset(reroll, "fu-action");
          await game.dice3d.showForRoll(reroll, game.user, true);
        }
      }
    }

    const { actionRolls, dangerRolls, remaining, botch, outcome, oracleLabel, boons } =
      resolveCheck(actionResults, dangerResults);
    if (masteryInfo) {
      actionRolls[masteryInfo.index].rerolled = true;
      actionRolls[masteryInfo.index].was = masteryInfo.from;
    }

    // Pressure auto-increment: count uncancelled danger dice showing 6
    if (game.settings.get("freeform-universal", "pressureEnabled")
        && game.settings.get("freeform-universal", "pressureAutoIncrement")) {
      const dangerSixes = dangerRolls.filter(d => !d.cancelled && d.value === 6).length;
      if (dangerSixes > 0) await PressureTracker.add(dangerSixes);
    }

    const fullBreakdown = Array.isArray(breakdown) ? breakdown.slice() : [];
    // Display copy: adds the Mastery line to the card without polluting the
    // breakdown stored in flags (Do-over would otherwise duplicate it).
    const displayBreakdown = fullBreakdown.slice();
    if (masteryInfo) {
      displayBreakdown.push({
        label: game.i18n.localize("FU.Mastery.Label"),
        items: [game.i18n.format("FU.Mastery.Line", { from: masteryInfo.from, to: masteryInfo.to })]
      });
    }

    // Determine if the current user can spend Drama Points on this roll:
    // - GMs can always see the buttons
    // - Players see them only for their own actors
    const actorOwnerId = actor ? Object.entries(actor.ownership ?? {}).find(([, lvl]) => lvl >= 3 && game.users.get(_k => _k === _))?.[0] : null;
    const isOwner = actor ? (game.user.isGM || actor.isOwner) : game.user.isGM;

    const rendered = await renderTemplate("systems/freeform-universal/templates/chat/roll-result.hbs", {
      flavor,
      question,
      actorName: actor?.name || "",
      actionRolls,
      dangerRolls,
      remaining,
      botch,
      outcome,
      oracleLabel,
      boons,
      hasBoons: boons > 0,
      breakdown: displayBreakdown.length ? displayBreakdown : null,
      actionTotal: action,
      dangerTotal: danger,
      canSpend: isOwner
    });

    // Dice So Nice: show each pool with its own colorset. Note the dice shown here
    // reflect the ORIGINAL roll, not luck-adjusted values — DSN animates the physical
    // throw, while the breakdown/oracle above reflect the final adjusted result.
    if (dsnActive && !dsnShown) {
      const registry = game.dice3d.exports?.COLORSETS ?? {};
      const haveAction = "fu-action" in registry;
      const haveDanger = "fu-danger" in registry;
      if (!haveAction || !haveDanger) {
        console.warn("FU | Expected colorsets missing from DSN registry. Present fu-* keys:",
          Object.keys(registry).filter(k => k.startsWith("fu-")));
      }

      FURollDialog._applyColorset(actionRoll, "fu-action");
      if (dangerRoll) FURollDialog._applyColorset(dangerRoll, "fu-danger");

      console.log(`FU | Showing rolls via DSN — action=${action}d6 (fu-action), danger=${danger}d6 (fu-danger)`);

      const showPromises = [
        game.dice3d.showForRoll(actionRoll, game.user, true)
      ];
      if (dangerRoll) {
        showPromises.push(
          game.dice3d.showForRoll(dangerRoll, game.user, true)
        );
      }
      await Promise.all(showPromises);
    }

    // Store raw roll data in flags so post-roll buttons can re-run or apply luck
    const rollFlags = {
      actorId: actor?.id ?? null,
      // Full UUID so an unlinked token's own copy of the actor is found again later
      // (actorId alone would resolve to the world actor, a different document).
      actorUuid: actor?.uuid ?? null,
      action,
      danger,
      flavor,
      question,
      breakdown: fullBreakdown.length ? fullBreakdown : null,
      // Raw (pre-cancellation) results so A Little Luck can nudge them
      actionResults,
      dangerResults,
      // Mastery: re-run on Do-over; the re-roll record lets A Little Luck's card keep the line
      mastery: !!mastery,
      masteryReroll: masteryInfo
    };

    const chatData = {
      type: "base",
      user: game.user.id,
      speaker: ChatMessage.getSpeaker({ actor }),
      content: rendered,
      sound: dsnActive ? null : CONFIG.sounds.dice,
      flags: { "freeform-universal": rollFlags }
    };
    await ChatMessage.create(chatData);
  }
}
