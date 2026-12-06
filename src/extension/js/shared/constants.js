/**
 * Shared storage keys + timing (content script + side panel / popup).
 */
(function (g) {
  "use strict";
  g.FC_KEYS = {
    INJECT_STATUS_KEY: "frameCounterInjectStatus",
    /** Side panel: ẩn Manifest + gần như tắt poll làm mới để nhẹ máy. */
    UI_LOW_POWER_KEY: "frameCounterUiLowPower",
    /** Popup/sidepanel UI language, local i18n dictionary. */
    UI_LANGUAGE_KEY: "frameCounterUiLanguage",
    /** Content script: only auto-mark object validity when user explicitly enables it. */
    AUTO_VALID_ENABLED_KEY: "frameCounterAutoValidEnabled",
    /** Content script: remap Insert key to Backquote (`) */
    REMAP_INSERT_ENABLED_KEY: "frameCounterRemapInsertEnabled",
    /** Content script: configurable hotkeys for manual attribute presets. */
    ATTRIBUTE_HOTKEYS_KEY: "frameCounterAttributeHotkeys",
    /** License state & device binding keys */
    LICENSE_STATE_KEY: "frameCounterLicenseState",
    DEVICE_ID_KEY: "frameCounterDeviceId",
    LICENSE_API_BASE_KEY: "frameCounterLicenseApiBase",
    /** Điền URL Vercel chính thức vào đây sau khi deploy để user không cần tự nhập */
    DEFAULT_LICENSE_API_BASE: "https://be-labeling.vercel.app",
    IDLE_INJECT_MS: 8000
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
