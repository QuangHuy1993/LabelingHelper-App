/**
 * Sidepanel License Gate UI: Gmail + License Key activation & live status.
 */
(function () {
  "use strict";

  var badgeEl = document.getElementById("fcLicenseBadge");
  var msgEl = document.getElementById("fcLicenseMsg");
  var formEl = document.getElementById("fcLicenseForm");
  var activeBoxEl = document.getElementById("fcLicenseActiveBox");
  var metaEl = document.getElementById("fcLicenseMeta");
  var toolsWrapEl = document.getElementById("fcLicensedToolsWrap");

  var apiUrlField = document.getElementById("fcApiUrlField");
  var apiUrlInput = document.getElementById("fcLicenseApiUrl");
  var userNameInput = document.getElementById("fcLicenseUserName");
  var emailInput = document.getElementById("fcLicenseEmail");
  var keyInput = document.getElementById("fcLicenseKey");

  var btnActivate = document.getElementById("fcBtnActivate");
  var btnVerifyNow = document.getElementById("fcBtnVerifyNow");
  var btnLogout = document.getElementById("fcBtnLogoutLicense");

  var updateBannerEl = document.getElementById("fcUpdateBanner");
  var updateTitleEl = document.getElementById("fcUpdateTitle");
  var btnDownloadUpdateEl = document.getElementById("fcBtnDownloadUpdate");

  if (!badgeEl || !formEl || !toolsWrapEl) return;

  function compareVersions(a, b) {
    var pa = String(a || "0").split(".").map(Number);
    var pb = String(b || "0").split(".").map(Number);
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = pa[i] || 0;
      var nb = pb[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  function renderUpdateBanner(state, apiBase) {
    if (!updateBannerEl || !updateTitleEl || !btnDownloadUpdateEl) return;
    var cfg = state && state.runtimeConfig;
    if (!cfg || !cfg.latestVersion) {
      updateBannerEl.hidden = true;
      return;
    }
    var curVer = (chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest().version) || "2.0";
    if (compareVersions(cfg.latestVersion, curVer) > 0) {
      updateTitleEl.textContent = "Đã có bản mới v" + cfg.latestVersion + " (hiện tại: v" + curVer + ")";
      var dl = cfg.downloadUrl || "/downloads/labeling-helper-extension.zip";
      if (dl.indexOf("http") !== 0 && apiBase) {
        dl = String(apiBase).replace(/\/+$/, "") + (dl.indexOf("/") === 0 ? dl : "/" + dl);
      }
      btnDownloadUpdateEl.href = dl;
      updateBannerEl.hidden = false;
    } else {
      updateBannerEl.hidden = true;
    }
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("vi-VN");
    } catch (e) {
      return iso;
    }
  }

  function renderState(state, apiBase) {
    if (apiBase && apiUrlInput && !apiUrlInput.value) {
      apiUrlInput.value = apiBase;
    }
    var effectiveBase = apiBase || (apiUrlInput ? apiUrlInput.value : "");
    renderUpdateBanner(state, effectiveBase);
    var isValid = !!(state && state.valid);

    if (isValid) {
      badgeEl.textContent = "Đang hoạt động";
      badgeEl.className = "fc-license-badge fc-license-badge--active";
      msgEl.textContent = "Bản quyền hợp lệ. Tất cả tính năng đã được mở khóa.";
      formEl.hidden = true;
      activeBoxEl.hidden = false;
      toolsWrapEl.hidden = false;
      metaEl.innerHTML =
        (state.userName ? "<div><strong>Tên:</strong> " + state.userName + "</div>" : "") +
        "<div><strong>Gmail:</strong> " + (state.email || "—") + "</div>" +
        "<div><strong>Gói:</strong> " + (state.plan || "—") + "</div>" +
        "<div><strong>Hết hạn:</strong> " + formatDate(state.expiresAt) + "</div>";
    } else {
      badgeEl.textContent = state && state.reason === "KEY_REVOKED" ? "Đã bị khóa" : "Chưa kích hoạt";
      badgeEl.className = "fc-license-badge fc-license-badge--locked";
      msgEl.textContent = (state && state.message) || "Nhập Tên, Gmail và License Key để mở khóa công cụ.";
      formEl.hidden = false;
      activeBoxEl.hidden = true;
      toolsWrapEl.hidden = true;
      if (state && state.userName && userNameInput && !userNameInput.value) userNameInput.value = state.userName;
      if (state && state.email && emailInput && !emailInput.value) emailInput.value = state.email;
      if (state && state.licenseKey && keyInput && !keyInput.value) keyInput.value = state.licenseKey;
    }
  }

  function refreshStatus() {
    chrome.runtime.sendMessage({ type: "FC_GET_LICENSE_STATUS" }, function (res) {
      if (chrome.runtime.lastError || !res) return;
      if (apiUrlField) {
        apiUrlField.hidden = !!res.hasDefaultApiBase;
      }
      renderState(res.state, res.apiBase);
    });
  }

  async function computeCrossBrowserDeviceId() {
    var parts = [
      (typeof navigator !== "undefined" && navigator.platform) || "",
      (typeof navigator !== "undefined" && String(navigator.hardwareConcurrency || "")) || "",
      (typeof Intl !== "undefined" && Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || ""
    ].join("|");

    try {
      var data = new TextEncoder().encode("fc-hw-v2|" + parts);
      var digest = await crypto.subtle.digest("SHA-256", data);
      var hex = Array.from(new Uint8Array(digest)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
      return "hw_" + hex.slice(0, 24);
    } catch (e) {
      return "";
    }
  }

  if (btnActivate) {
    btnActivate.addEventListener("click", async function () {
      btnActivate.disabled = true;
      btnActivate.textContent = "Đang xác thực...";
      try {
        var hwDeviceId = await computeCrossBrowserDeviceId();
        chrome.runtime.sendMessage(
          {
            type: "FC_ACTIVATE_LICENSE",
            apiBase: apiUrlInput ? apiUrlInput.value : "",
            userName: userNameInput ? userNameInput.value : "",
            email: emailInput ? emailInput.value : "",
            licenseKey: keyInput ? keyInput.value : "",
            deviceId: hwDeviceId
          },
          function (res) {
            btnActivate.disabled = false;
            btnActivate.textContent = "Kích hoạt bản quyền";
            if (!res) {
              msgEl.textContent = "Lỗi kết nối extension background.";
              return;
            }
            if (res.state) {
              renderState(res.state, apiUrlInput ? apiUrlInput.value : "");
            } else {
              msgEl.textContent = res.message || "Kích hoạt thất bại.";
            }
          }
        );
      } catch (err) {
        btnActivate.disabled = false;
        btnActivate.textContent = "Kích hoạt bản quyền";
        msgEl.textContent = "Lỗi xác thực: " + (err && err.message ? err.message : "Unknown");
      }
    });
  }

  if (btnVerifyNow) {
    btnVerifyNow.addEventListener("click", function () {
      btnVerifyNow.disabled = true;
      btnVerifyNow.textContent = "Đang kiểm tra...";
      chrome.runtime.sendMessage({ type: "FC_VERIFY_LICENSE" }, function (res) {
        btnVerifyNow.disabled = false;
        btnVerifyNow.textContent = "Kiểm tra ngay";
        if (res && res.state) {
          renderState(res.state);
        }
      });
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener("click", function () {
      chrome.runtime.sendMessage({ type: "FC_LOGOUT_LICENSE" }, function (res) {
        if (res && res.state) {
          renderState(res.state);
        }
      });
    });
  }

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && changes.frameCounterLicenseState) {
      renderState(changes.frameCounterLicenseState.newValue);
    }
  });

  // Sidepanel Tabs: Đếm khung vs Cài đặt
  var tabCounterBtn = document.getElementById("fcSideTabCounter");
  var tabSettingsBtn = document.getElementById("fcSideTabSettings");
  var panelCounter = document.getElementById("fcTabCounterPanel");
  var panelSettings = document.getElementById("fcTabSettingsPanel");
  if (tabCounterBtn && tabSettingsBtn && panelCounter && panelSettings) {
    tabCounterBtn.addEventListener("click", function () {
      tabCounterBtn.classList.add("active");
      tabSettingsBtn.classList.remove("active");
      panelCounter.hidden = false;
      panelSettings.hidden = true;
    });
    tabSettingsBtn.addEventListener("click", function () {
      tabSettingsBtn.classList.add("active");
      tabCounterBtn.classList.remove("active");
      panelSettings.hidden = false;
      panelCounter.hidden = true;
    });
  }

  refreshStatus();
})();
