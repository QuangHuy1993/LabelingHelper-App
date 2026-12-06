(function () {
  "use strict";

  var bridge = window.electronSidePanel || null;
  var tabBtn = document.getElementById("fcSideTabAccounts");
  var panelEl = document.getElementById("fcTabAccountsPanel");
  if (!tabBtn || !panelEl) return;

  if (!bridge || typeof bridge.listSavedAccounts !== "function") {
    tabBtn.hidden = true;
    return;
  }

  var MAX_ACCOUNTS = 20;
  var PAGE_SIZE = 5;

  var countPill = document.getElementById("accCountPill");
  var userInput = document.getElementById("accUsernameInput");
  var pwdInput = document.getElementById("accPasswordInput");
  var toggleInputPwd = document.getElementById("accBtnToggleInputPwd");
  var saveBtn = document.getElementById("accBtnSave");
  var formMsg = document.getElementById("accFormMsg");
  var searchInput = document.getElementById("accSearchInput");
  var listEl = document.getElementById("accList");
  var pagerEl = document.getElementById("accPager");
  var prevBtn = document.getElementById("accPrevPage");
  var nextBtn = document.getElementById("accNextPage");
  var pageInfo = document.getElementById("accPageInfo");

  var ICON_EYE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  var ICON_EYE_OFF = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';
  var ICON_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  var accounts = [];
  var currentPage = 1;
  var revealedSet = new Set();

  function showMsg(text, isErr) {
    if (!formMsg) return;
    formMsg.hidden = !text;
    formMsg.textContent = text || "";
    formMsg.style.color = isErr ? "#dc2626" : "#059669";
  }

  function render() {
    var totalCount = accounts.length;
    if (countPill) countPill.textContent = totalCount + " / " + MAX_ACCOUNTS;

    var q = String((searchInput && searchInput.value) || "").trim().toLowerCase();
    var filtered = q
      ? accounts.filter(function (a) { return a.username.toLowerCase().includes(q); })
      : accounts;

    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    var start = (currentPage - 1) * PAGE_SIZE;
    var slice = filtered.slice(start, start + PAGE_SIZE);

    listEl.replaceChildren();
    if (!slice.length) {
      var empty = document.createElement("div");
      empty.style.cssText = "padding:10px;text-align:center;font-size:12px;color:#64748b;background:#f8fafc;border-radius:8px;";
      empty.textContent = q ? "Không tìm thấy tài khoản phù hợp." : "Chưa có tài khoản nào được lưu.";
      listEl.appendChild(empty);
    } else {
      slice.forEach(function (acc) {
        var card = document.createElement("div");
        card.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;";

        var info = document.createElement("div");
        info.style.cssText = "min-width:0;flex:1;";

        var name = document.createElement("div");
        name.textContent = acc.username;
        name.title = acc.username;
        name.style.cssText = "font-size:12px;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

        var pwd = document.createElement("div");
        var isShown = revealedSet.has(acc.username);
        pwd.textContent = isShown ? acc.password : "••••••••";
        pwd.style.cssText = "font-size:11px;color:#475569;font-family:monospace;word-break:break-all;";

        info.append(name, pwd);

        var actions = document.createElement("div");
        actions.style.cssText = "display:flex;align-items:center;gap:5px;flex-shrink:0;";

        var btnEye = document.createElement("button");
        btnEye.type = "button";
        btnEye.innerHTML = isShown ? ICON_EYE_OFF : ICON_EYE;
        btnEye.title = isShown ? "Ẩn mật khẩu" : "Hiện mật khẩu";
        btnEye.style.cssText = "width:28px;height:28px;display:grid;place-items:center;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;border-radius:6px;cursor:pointer;";
        btnEye.onclick = function () {
          if (revealedSet.has(acc.username)) revealedSet.delete(acc.username);
          else revealedSet.add(acc.username);
          render();
        };

        var btnDel = document.createElement("button");
        btnDel.type = "button";
        btnDel.innerHTML = ICON_X;
        btnDel.title = "Xóa tài khoản";
        btnDel.style.cssText = "width:28px;height:28px;display:grid;place-items:center;border:1px solid #fecaca;background:#fef2f2;color:#dc2626;border-radius:6px;cursor:pointer;";
        btnDel.onclick = function () {
          bridge.deleteSavedAccount(acc.username).then(function () {
            revealedSet.delete(acc.username);
            loadAccounts();
          });
        };

        actions.append(btnEye, btnDel);
        card.append(info, actions);
        listEl.appendChild(card);
      });
    }

    pagerEl.hidden = filtered.length <= PAGE_SIZE;
    pageInfo.textContent = "Trang " + currentPage + " / " + totalPages;
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
  }

  function loadAccounts() {
    bridge.listSavedAccounts().then(function (list) {
      accounts = Array.isArray(list) ? list : [];
      render();
    }).catch(function () {});
  }

  toggleInputPwd.addEventListener("click", function () {
    var show = pwdInput.type === "password";
    pwdInput.type = show ? "text" : "password";
    toggleInputPwd.innerHTML = show ? ICON_EYE_OFF : ICON_EYE;
  });

  saveBtn.addEventListener("click", function () {
    var u = String((userInput && userInput.value) || "").trim();
    var p = String((pwdInput && pwdInput.value) || "");
    if (!u || !p) {
      showMsg("Vui lòng nhập đủ tên đăng nhập và mật khẩu.", true);
      return;
    }
    var isExisting = accounts.some(function (a) { return a.username === u; });
    if (!isExisting && accounts.length >= MAX_ACCOUNTS) {
      showMsg("Đã đạt tối đa " + MAX_ACCOUNTS + " tài khoản. Hãy xóa bớt tài khoản cũ.", true);
      return;
    }
    bridge.saveAccount({ username: u, password: p }).then(function (ok) {
      if (ok) {
        userInput.value = "";
        pwdInput.value = "";
        showMsg("Đã lưu tài khoản!", false);
        setTimeout(function () { showMsg(""); }, 1800);
        loadAccounts();
      }
    });
  });

  searchInput.addEventListener("input", function () {
    currentPage = 1;
    render();
  });
  prevBtn.addEventListener("click", function () {
    if (currentPage > 1) { currentPage--; render(); }
  });
  nextBtn.addEventListener("click", function () {
    currentPage++;
    render();
  });

  tabBtn.addEventListener("click", loadAccounts);
  if (bridge && typeof window.electronSidePanel.onStorageChanged === "function") {
    window.electronSidePanel.onStorageChanged(function (changes) {
      if (changes && changes.savedAppenAccountsV1) loadAccounts();
    });
  }

  loadAccounts();
})();
