(function () {
  "use strict";
  if (window.__LH_LOGIN_AUTOFILL__) return;
  window.__LH_LOGIN_AUTOFILL__ = true;

  var bridge = window.electronBridge || null;
  if (!bridge || typeof bridge.listSavedAccounts !== "function") return;

  var activeDropdown = null;
  var accountsCache = [];

  function setReactInputValue(input, value) {
    if (!input) return;
    var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findLoginFields() {
    var pwd = document.querySelector('input[type="password"]');
    if (!pwd || !pwd.offsetParent) return null;
    var form = pwd.closest("form") || pwd.closest("div")?.parentElement?.parentElement || document;
    var candidates = Array.from(form.querySelectorAll('input[type="text"], input[type="email"], input:not([type])'));
    var user = candidates.find(function (el) {
      return el !== pwd && el.offsetParent && !el.disabled && !el.readOnly;
    });
    if (!user) return null;
    var btn = form.querySelector('button[type="submit"], button');
    return { user: user, pwd: pwd, btn: btn, form: form };
  }

  function closeDropdown() {
    if (activeDropdown && activeDropdown.parentNode) {
      activeDropdown.parentNode.removeChild(activeDropdown);
    }
    activeDropdown = null;
  }

  function renderDropdown(fields, filterText) {
    closeDropdown();
    if (!accountsCache.length) return;

    var q = String(filterText || "").trim().toLowerCase();
    var matched = accountsCache.filter(function (acc) {
      return !q || acc.username.toLowerCase().includes(q);
    });
    if (!matched.length) matched = accountsCache;

    var rect = fields.user.getBoundingClientRect();
    var box = document.createElement("div");
    box.id = "__lh_login_dropdown__";
    box.style.cssText = [
      "position:fixed",
      "z-index:2147483647",
      "left:" + rect.left + "px",
      "top:" + (rect.bottom + 4) + "px",
      "width:" + Math.max(240, rect.width) + "px",
      "max-height:220px",
      "overflow-y:auto",
      "background:#ffffff",
      "border:1px solid #cbd5e1",
      "border-radius:10px",
      "box-shadow:0 12px 28px rgba(15,23,42,0.18)",
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
      "padding:4px"
    ].join(";");

    var header = document.createElement("div");
    header.textContent = "Tài khoản đã lưu (" + matched.length + ")";
    header.style.cssText = "font-size:11px;font-weight:700;color:#64748b;padding:5px 8px 4px;border-bottom:1px solid #f1f5f9;";
    box.appendChild(header);

    matched.forEach(function (acc) {
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:7px;cursor:pointer;";
      row.onmouseenter = function () { row.style.background = "#f0f9ff"; };
      row.onmouseleave = function () { row.style.background = "transparent"; };

      var left = document.createElement("div");
      left.style.cssText = "display:flex;flex-direction:column;min-width:0;flex:1;";
      var nameEl = document.createElement("span");
      nameEl.textContent = acc.username;
      nameEl.style.cssText = "font-size:13px;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      var maskEl = document.createElement("span");
      maskEl.textContent = "••••••••";
      maskEl.style.cssText = "font-size:11px;color:#94a3b8;line-height:1.2;";
      left.append(nameEl, maskEl);

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "×";
      delBtn.title = "Xóa tài khoản đã lưu";
      delBtn.style.cssText = "border:none;background:transparent;color:#94a3b8;font-size:16px;line-height:1;padding:2px 6px;border-radius:5px;cursor:pointer;";
      delBtn.onmouseenter = function () { delBtn.style.color = "#ef4444"; delBtn.style.background = "#fee2e2"; };
      delBtn.onmouseleave = function () { delBtn.style.color = "#94a3b8"; delBtn.style.background = "transparent"; };
      delBtn.onmousedown = function (e) {
        e.preventDefault();
        e.stopPropagation();
        bridge.deleteSavedAccount(acc.username).then(function () {
          accountsCache = accountsCache.filter(function (x) { return x.username !== acc.username; });
          renderDropdown(fields, fields.user.value);
        });
      };

      row.onmousedown = function (e) {
        if (e.target === delBtn) return;
        e.preventDefault();
        setReactInputValue(fields.user, acc.username);
        setReactInputValue(fields.pwd, acc.password);
        closeDropdown();
      };

      row.append(left, delBtn);
      box.appendChild(row);
    });

    document.body.appendChild(box);
    activeDropdown = box;
  }

  function refreshAccounts() {
    return bridge.listSavedAccounts().then(function (list) {
      accountsCache = Array.isArray(list) ? list : [];
      return accountsCache;
    }).catch(function () {
      accountsCache = [];
      return [];
    });
  }

  var PENDING_UPDATE_KEY = "__lh_pending_pwd_update__";

  function showUpdatePasswordPrompt(username, newPassword) {
    var old = document.getElementById("__lh_update_pwd_prompt__");
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var banner = document.createElement("div");
    banner.id = "__lh_update_pwd_prompt__";
    banner.style.cssText = [
      "position:fixed",
      "top:16px",
      "right:16px",
      "z-index:2147483647",
      "width:310px",
      "background:#ffffff",
      "border:1px solid #cbd5e1",
      "border-radius:12px",
      "box-shadow:0 16px 36px rgba(15,23,42,0.22)",
      "padding:14px 16px",
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
      "color:#0f172a"
    ].join(";");

    var title = document.createElement("div");
    title.textContent = "Cập nhật mật khẩu đã lưu?";
    title.style.cssText = "font-size:13px;font-weight:700;margin-bottom:4px;";

    var desc = document.createElement("div");
    desc.textContent = "Tài khoản \"" + username + "\" vừa dùng mật khẩu mới khác với mật khẩu đã lưu.";
    desc.style.cssText = "font-size:12px;color:#475569;line-height:1.45;margin-bottom:10px;";

    var actions = document.createElement("div");
    actions.style.cssText = "display:flex;justify-content:flex-end;gap:8px;";

    var btnNo = document.createElement("button");
    btnNo.type = "button";
    btnNo.textContent = "Không";
    btnNo.style.cssText = "padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;font-size:12px;font-weight:600;cursor:pointer;";
    btnNo.onclick = function () {
      try { sessionStorage.removeItem(PENDING_UPDATE_KEY); } catch (e) {}
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    };

    var btnYes = document.createElement("button");
    btnYes.type = "button";
    btnYes.textContent = "Cập nhật";
    btnYes.style.cssText = "padding:6px 14px;border-radius:8px;border:none;background:#0284c7;color:#ffffff;font-size:12px;font-weight:700;cursor:pointer;";
    btnYes.onclick = function () {
      try { sessionStorage.removeItem(PENDING_UPDATE_KEY); } catch (e) {}
      bridge.saveAccount({ username: username, password: newPassword }).then(refreshAccounts);
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    };

    actions.append(btnNo, btnYes);
    banner.append(title, desc, actions);
    document.body.appendChild(banner);
  }

  try {
    var pendingRaw = sessionStorage.getItem(PENDING_UPDATE_KEY);
    if (pendingRaw) {
      var pendingObj = JSON.parse(pendingRaw);
      if (pendingObj && pendingObj.username && pendingObj.password && Date.now() - (pendingObj.at || 0) < 20000) {
        setTimeout(function () {
          showUpdatePasswordPrompt(pendingObj.username, pendingObj.password);
        }, 300);
      } else {
        sessionStorage.removeItem(PENDING_UPDATE_KEY);
      }
    }
  } catch (e) {}

  function attachLoginUI() {
    var fields = findLoginFields();
    if (!fields || fields.user.dataset.lhAutofillBound === "1") return;
    fields.user.dataset.lhAutofillBound = "1";

    refreshAccounts();

    var rememberWrap = document.createElement("label");
    rememberWrap.style.cssText = "display:flex;align-items:center;gap:7px;font-size:12px;color:#475569;margin:8px 0 10px;cursor:pointer;user-select:none;";
    var rememberCb = document.createElement("input");
    rememberCb.type = "checkbox";
    rememberCb.checked = true;
    rememberCb.style.cssText = "accent-color:#0d9488;width:14px;height:14px;cursor:pointer;";
    var rememberTxt = document.createElement("span");
    rememberTxt.textContent = "Lưu tài khoản & mật khẩu cho lần sau";
    rememberWrap.append(rememberCb, rememberTxt);

    if (fields.btn && fields.btn.parentNode) {
      fields.btn.parentNode.insertBefore(rememberWrap, fields.btn);
    }

    var saveCurrent = function () {
      if (!rememberCb.checked) return;
      var u = String(fields.user.value || "").trim();
      var p = String(fields.pwd.value || "");
      if (!u || !p) return;
      var existing = accountsCache.find(function (a) { return a.username === u; });
      if (!existing) {
        bridge.saveAccount({ username: u, password: p }).then(refreshAccounts);
      } else if (existing.password !== p) {
        try {
          sessionStorage.setItem(PENDING_UPDATE_KEY, JSON.stringify({ username: u, password: p, at: Date.now() }));
        } catch (e) {}
        showUpdatePasswordPrompt(u, p);
      }
    };

    fields.user.addEventListener("focus", function () {
      refreshAccounts().then(function () {
        if (document.activeElement === fields.user) {
          renderDropdown(fields, fields.user.value);
        }
      });
    });
    fields.user.addEventListener("click", function () {
      refreshAccounts().then(function () {
        renderDropdown(fields, fields.user.value);
      });
    });
    fields.user.addEventListener("input", function () {
      if (activeDropdown) renderDropdown(fields, fields.user.value);
    });
    fields.user.addEventListener("blur", function () {
      setTimeout(closeDropdown, 140);
    });

    if (fields.btn) {
      fields.btn.addEventListener("click", saveCurrent, true);
    }
    fields.pwd.addEventListener("keydown", function (e) {
      if (e.key === "Enter") saveCurrent();
    }, true);
  }

  document.addEventListener("mousedown", function (e) {
    if (activeDropdown && !activeDropdown.contains(e.target)) {
      closeDropdown();
    }
  });

  function isLoginRoute() {
    return /\/user\/login/i.test(location.href);
  }

  var obs = new MutationObserver(function () {
    if (!isLoginRoute()) return;
    attachLoginUI();
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () {
    if (isLoginRoute()) attachLoginUI();
  });
  if (isLoginRoute()) attachLoginUI();
})();
