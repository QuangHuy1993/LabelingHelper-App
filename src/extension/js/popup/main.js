(function () {
  "use strict";

  var K = globalThis.FC_KEYS;
  if (!K) {
    console.error("[Frame Counter popup] FC_KEYS missing — load js/shared/constants.js first.");
  }
  var Keys = K || {
    INJECT_STATUS_KEY: "frameCounterInjectStatus",
    UI_LOW_POWER_KEY: "frameCounterUiLowPower",
    UI_LANGUAGE_KEY: "frameCounterUiLanguage",
    AUTO_VALID_ENABLED_KEY: "frameCounterAutoValidEnabled",
    REMAP_INSERT_ENABLED_KEY: "frameCounterRemapInsertEnabled",
    ATTRIBUTE_HOTKEYS_KEY: "frameCounterAttributeHotkeys",
    IDLE_INJECT_MS: 8000
  };

  globalThis.__FC_POPUP__ = {
    K: Keys,
    logic: typeof globalThis !== "undefined" ? globalThis.FrameCounterLogic : null,
    el: {
      manifestBox: document.getElementById("manifestBox"),
      manifestTabLine: document.getElementById("manifestTabLine"),
      manifestInjectLine: document.getElementById("manifestInjectLine"),
      btnPanelRefresh: document.getElementById("btnPanelRefresh"),
      cfgUiLanguage: document.getElementById("cfgUiLanguage"),
      cfgAutoValidEnabled: document.getElementById("cfgAutoValidEnabled"),
      cfgRemapInsertEnabled: document.getElementById("cfgRemapInsertEnabled"),
      cfgHotkeyValid: document.getElementById("cfgHotkeyValid"),
      cfgHotkeyInvalid: document.getElementById("cfgHotkeyInvalid"),
      cfgHotkeyToggleMotion: document.getElementById("cfgHotkeyToggleMotion"),
      cfgHotkeyRelationChecker: document.getElementById("cfgHotkeyRelationChecker"),
      cfgHotkeySnapFront: document.getElementById("cfgHotkeySnapFront"),
      cfgHotkeySnapBack: document.getElementById("cfgHotkeySnapBack"),
      cfgHotkeyDeleteAllFrames: document.getElementById("cfgHotkeyDeleteAllFrames"),
      fcUiLowPowerToggle: document.getElementById("fcUiLowPowerToggle"),
      fcLowPowerHint: document.getElementById("fcLowPowerHint"),
      fcAppTitle: document.getElementById("fcAppTitle"),
      fcAppSubtitle: document.getElementById("fcAppSubtitle")
    },
    appReady: false,
    setAppReady: function (ready) {
      this.appReady = !!ready;
      if (typeof document === "undefined" || !document.body) return;
      document.body.classList.toggle("fc-blocked", !this.appReady);
    }
  };
})();
