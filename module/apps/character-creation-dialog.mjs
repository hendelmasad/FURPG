/**
 * New-character flow, invoked from the preCreateActor hook (which cancels
 * Foundry's default creation and calls FUCharacterCreationDialog.show(name)).
 *
 *   Blank Sheet      — an empty character, ready to fill in by hand.
 *   Character Wizard — guided creation (Trademarks, Flaw, Drive, Advantages),
 *                      run from macros/fu-character-wizard.js.
 *
 * Character templates have been retired; Trademarks now come from the
 * fu-trademarks compendium via the wizard.
 */
export class FUCharacterCreationDialog {
  static WIZARD_PATH = "systems/freeform-universal/macros/fu-character-wizard.js";

  constructor() {
    this._actorName = "New Character";
  }

  static show(actorName = "New Character") {
    const dlg = new FUCharacterCreationDialog();
    dlg._actorName = actorName;
    dlg._render();
  }

  _render() {
    const content = `
      <div class="fu-creation-body">
        <p class="fu-creation-intro">How would you like to begin?</p>
        <div class="fu-template-actions" style="border-top:none;">
          <button type="button" class="fu-btn-back" data-action="blank">Blank Sheet</button>
          <button type="button" class="fu-btn-select" data-action="wizard">Character Wizard</button>
        </div>
      </div>
    `;

    const dlg = new Dialog({
      title: "Create New Character",
      content,
      buttons: {},
      render: html => {
        html.find('[data-action="blank"]').on("click", () => { dlg.close(); this._createBlank(); });
        html.find('[data-action="wizard"]').on("click", () => { dlg.close(); this._runWizard(); });
      }
    }, {
      classes: ["freeform-universal", "fu-creation-dialog"],
      width: 420
    });
    this._dialog = dlg;
    dlg.render(true);
  }

  async _createBlank() {
    const actor = await Actor.create(
      { name: this._actorName || "New Character", type: "character" },
      { _isBlank: true }
    );
    actor?.sheet?.render(true);
  }

  async _runWizard() {
    try {
      const response = await fetch(FUCharacterCreationDialog.WIZARD_PATH);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const code = await response.text();
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      await new AsyncFunction(code)();
    } catch (err) {
      console.error("Freeform Universal | Character Wizard failed to start", err);
      ui.notifications.warn("The Character Wizard could not start. Creating a blank sheet instead.");
      this._createBlank();
    }
  }
}
