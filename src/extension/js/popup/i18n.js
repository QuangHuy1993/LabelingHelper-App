(function () {
  "use strict";

  var P = globalThis.__FC_POPUP__;
  if (!P) return;

  var K = P.K || {};
  var el = P.el || {};
  var currentLang = "vi";
  var applying = false;
  var observer = null;
  var observerTimer = null;
  var textOriginals = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  var attrOriginals = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  var zh = {
    "Labeling Helper": "标注助手",
    "Phím tắt & kiểm tra quan hệ": "快捷键与关系检查",
    "Ngôn ngữ giao diện": "界面语言",
    "Tiếng Việt": "越南语",
    "简体中文": "简体中文",
    "Tự động đánh hợp lệ": "自动标为有效",
    "Tự đổi “Hộp không hợp lệ” thành “Hộp có hợp lệ” và bật áp dụng cho các frame sau.": "自动将“无效框”改为“有效框”，并启用应用到后续帧。",
    "Chuyển phím Insert thành ` (Backquote)": "将 Insert 键映射为 ` (反引号)",
    "Tự động map phím Insert thành ` (Shift+Insert thành ~) và chặn phím M, / của web.": "自动将 Insert 键映射为 ` (Shift+Insert 映射为 ~)，并屏蔽网页 M 和 / 键。",
    "Phím tắt thao tác": "操作快捷键",
    "Hợp lệ (Shift = all)": "有效 (Shift = 全部)",
    "Không hợp lệ (Shift = all)": "无效 (Shift = 全部)",
    "Đổi động/tĩnh (Shift = all)": "切换动/静 (Shift = 全部)",
    "Check quan hệ thân xe": "检查车身关系",
    "Xóa xe — all frames": "删除车辆 — 全部帧",
    "Tiết kiệm CPU — ẩn khối Manifest, giảm tần suất kiểm tra": "节省 CPU — 隐藏 Manifest 检查并降低轮询频率",
    "Đang bật tiết kiệm: khối kiểm tra Manifest đã ẩn; phím tắt và kiểm tra quan hệ trên trang vẫn hoạt động bình thường.": "省电模式已开启：Manifest 检查已隐藏；页面快捷键与关系检查仍正常运行。",
    "Trạng thái kết nối tab": "标签页连接状态",
    "Đang kiểm tra…": "检查中…",
    "Thao tác nhanh": "快捷操作",
    "Làm mới trạng thái tab công cụ": "刷新工具标签页状态",
    "Ping lại tab công cụ đang mở": "重新检测已打开的工具标签页",
    "Đã có bản mới": "发现新版本",
    "Tải bản cập nhật (.zip)": "下载更新包 (.zip)",
    "Bản quyền & Kích hoạt": "授权与激活",
    "Bản quyền (Gmail + Key)": "授权许可 (Gmail + Key)",
    "Chưa kích hoạt": "未激活",
    "Đang hoạt động": "已激活",
    "Nhập Tên, Gmail và License Key để mở khóa công cụ.": "请输入姓名、Gmail 和授权密钥以解锁工具。",
    "Họ & Tên": "姓名",
    "Gmail kích hoạt": "激活 Gmail",
    "License Key": "授权密钥 (License Key)",
    "Kích hoạt bản quyền": "激活授权",
    "Kiểm tra ngay": "立即验证",
    "Đổi Key": "更换密钥",
    "Đếm khung": "帧数统计",
    "Cài đặt": "设置",
    "Tài khoản": "账号",
    "Ngày làm việc": "工作日期",
    "Tải báo cáo": "导出报告",
    "Sản lượng trong ngày": "当日产量",
    "● Tự động lưu": "● 自动保存",
    "Tổng trong ngày": "当日汇总",
    "Công việc đang làm": "当前任务",
    "Tên công việc (Jobname)": "任务名称 (Jobname)",
    "Nhập tên khi bắt đầu công việc": "开始任务时输入名称",
    "Dự án": "项目",
    "Loại công việc": "任务类型",
    "Làm mới": "新标注",
    "Sửa lại": "返修",
    "Số liệu đang mở": "当前数据包",
    "Chưa chọn": "未选择",
    "Số khung của số liệu": "数据包总帧数",
    "↻ Lấy danh sách vật thể": "↻ 获取目标列表",
    "Mở công cụ làm việc, rồi bấm Lấy danh sách vật thể.": "打开标注工具后，点击“获取目标列表”。",
    "Chọn vật thể đã làm": "选择已完成目标",
    "Chọn tất cả": "全选",
    "Tìm số ID": "搜索 ID",
    "Chưa có danh sách vật thể": "暂无目标列表",
    "Tính kết quả": "计算结果",
    "Dừng": "停止",
    "Reset số liệu này": "重置当前数据",
    "Tích những vật thể đã làm xong rồi bấm tính. Kết quả sẽ tự lưu.": "勾选已完成的目标后点击计算，结果将自动保存。",
    "Kết quả của số liệu đang làm": "当前数据统计结果",
    "Chưa chọn số liệu. Kết quả đã lưu vẫn ở bên dưới.": "尚未选择数据包，已保存结果见下方。",
    "Tùy chọn": "高级选项",
    "Tính lại các vật thể đã lưu": "重新计算已保存目标",
    "Chỉ bật khi bạn đã thay đổi dữ liệu và cần cập nhật kết quả.": "仅在修改数据并需要更新结果时开启。",
    "Nhớ lựa chọn": "记住选择",
    "Mở tệp dữ liệu": "打开本地数据文件",
    "Dùng khi không đọc trực tiếp được. Chọn tệp của đúng số liệu đang làm. Tệp này không tự cập nhật các thay đổi trên công cụ.": "无法直接读取时使用，请选择当前数据对应的文件（不会自动同步页面后续修改）。",
    "Kết quả đã lưu": "已保存结果",
    "Từng công việc và số liệu được hiển thị riêng. Tính lại không cộng trùng lượt làm.": "每个任务和数据包单独显示，重新计算不会重复累计。",
    "Lưu bản dự phòng / Chuyển máy": "备份 / 迁移数据",
    "Kết quả tự lưu trên trình duyệt này. Tải bản dự phòng để giữ lại hoặc chuyển sang máy khác.": "结果已自动保存在本地，下载备份可用于保留或迁移到其他设备。",
    "Tải bản dự phòng": "下载备份",
    "Mở bản dự phòng": "导入备份",
    "Bấm phím thường = 1 frame · giữ Shift = all frames.": "单按快捷键 = 当前帧 · 按住 Shift = 全部帧。",
    "Kéo sát Đầu / Trái": "贴齐车头 / 左侧",
    "Kéo sát Đuôi / Phải": "贴齐车尾 / 右侧",
    "Quản lý tài khoản Appen đã lưu": "管理已保存的 Appen 账号",
    "Tài khoản Appen đã lưu": "已保存的 Appen 账号",
    "Tên đăng nhập / Email Appen": "Appen 用户名 / 邮箱",
    "Mật khẩu": "密码",
    "Hiện / Ẩn mật khẩu": "显示 / 隐藏密码",
    "Lưu tài khoản": "保存账号",
    "Tìm tên tài khoản...": "搜索账号名称...",
    "‹ Trước": "‹ 上一页",
    "Sau ›": "下一页 ›",
    "Xóa": "删除",
    "Điền": "填入",
    "Chưa lưu tài khoản nào.": "尚未保存任何账号。",
    "Không tìm thấy tài khoản phù hợp.": "未找到匹配的账号。",
    "Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.": "请输入完整的用户名和密码。",
    "Đã lưu tài khoản.": "账号已保存。",
    "Đã cập nhật tài khoản.": "账号已更新。",
    "Hết hạn": "已过期",
    "Đang kích hoạt...": "正在激活...",
    "Đang kiểm tra...": "正在验证..."
  };

  var zhPatterns = [
    [/^Trang\s+(\d+)\s*\/\s*(\d+)$/, "第 $1 / $2 页"],
    [/^Đã chọn\s+(\d+)\s*\/\s*(\d+)\s*vật thể$/, "已选择 $1 / $2 个目标"],
    [/^Đang quét\s+(\d+)\s*\/\s*(\d+)\s*vật thể.*$/, "正在扫描 $1 / $2 个目标..."],
    [/^Hết hạn:\s*(.+)$/, "到期时间：$1"],
    [/^Còn\s+(\d+)\s+ngày$/, "剩余 $1 天"],
    [/^Chủ sở hữu:\s*(.+)$/, "所有者：$1"],
    [/^Email:\s*(.+)$/, "邮箱：$1"],
    [/^Gói:\s*(.+)$/, "套餐：$1"],
    [/^Hợp lệ:\s*(\d+)/, "有效：$1"],
    [/^Không hợp lệ:\s*(\d+)/, "无效：$1"]
  ];

  function translateText(text) {
    if (currentLang !== "zh-CN") return text;
    var s = String(text == null ? "" : text);
    var trimmed = s.trim();
    if (!trimmed) return s;
    if (zh[trimmed]) return s.replace(trimmed, zh[trimmed]);
    for (var i = 0; i < zhPatterns.length; i++) {
      var rule = zhPatterns[i];
      if (rule[0].test(trimmed)) {
        return s.replace(trimmed, trimmed.replace(rule[0], rule[1]));
      }
    }
    return s;
  }

  function applyNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var next = translateText(node.nodeValue);
      if (next !== node.nodeValue) {
        if (textOriginals && !textOriginals.has(node)) textOriginals.set(node, node.nodeValue);
        node.nodeValue = next;
      }
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") return;
    if (node.hasAttribute && node.hasAttribute("placeholder")) {
      var ph = node.getAttribute("placeholder");
      var tph = translateText(ph);
      if (tph !== ph) {
        rememberAttrOriginal(node, "placeholder", ph);
        node.setAttribute("placeholder", tph);
      }
    }
    if (node.hasAttribute && node.hasAttribute("title")) {
      var title = node.getAttribute("title");
      var tt = translateText(title);
      if (tt !== title) {
        rememberAttrOriginal(node, "title", title);
        node.setAttribute("title", tt);
      }
    }
    if (node.hasAttribute && node.hasAttribute("aria-label")) {
      var aria = node.getAttribute("aria-label");
      var ta = translateText(aria);
      if (ta !== aria) {
        rememberAttrOriginal(node, "aria-label", aria);
        node.setAttribute("aria-label", ta);
      }
    }
    var children = node.childNodes || [];
    for (var i = 0; i < children.length; i++) applyNode(children[i]);
  }

  function rememberAttrOriginal(node, attr, value) {
    if (!attrOriginals || !node) return;
    var map = attrOriginals.get(node);
    if (!map) {
      map = {};
      attrOriginals.set(node, map);
    }
    if (!Object.prototype.hasOwnProperty.call(map, attr)) map[attr] = value;
  }

  function restoreNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      if (textOriginals && textOriginals.has(node)) {
        node.nodeValue = textOriginals.get(node);
      }
      return;
    }
    if (node.nodeType !== 1) return;
    if (attrOriginals && attrOriginals.has(node)) {
      var attrs = attrOriginals.get(node) || {};
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
      }
    }
    var children = node.childNodes || [];
    for (var i = 0; i < children.length; i++) restoreNode(children[i]);
  }

  function applyI18n(root) {
    if (currentLang === "vi") return;
    if (applying) return;
    applying = true;
    try {
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = currentLang;
      }
      applyNode(root || document.body);
      syncLanguageControls();
    } finally {
      applying = false;
    }
  }

  function getLanguageControls() {
    var controls = [];
    if (typeof document !== "undefined" && document.querySelectorAll) {
      var found = document.querySelectorAll("[data-ui-language-select]");
      for (var i = 0; i < found.length; i++) controls.push(found[i]);
    }
    if (el.cfgUiLanguage && controls.indexOf(el.cfgUiLanguage) === -1) controls.push(el.cfgUiLanguage);
    return controls;
  }

  function syncLanguageControls() {
    var controls = getLanguageControls();
    for (var i = 0; i < controls.length; i++) {
      controls[i].value = currentLang;
    }
  }

  function scheduleApply() {
    if (currentLang === "vi") return;
    if (observerTimer) clearTimeout(observerTimer);
    observerTimer = setTimeout(function () {
      observerTimer = null;
      applyI18n(document.body);
    }, 30);
  }

  function installObserver() {
    if (observer || typeof MutationObserver === "undefined" || !document.body) return;
    observer = new MutationObserver(function () {
      if (!applying) scheduleApply();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function uninstallObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (observerTimer) {
      clearTimeout(observerTimer);
      observerTimer = null;
    }
  }

  function setLanguage(lang, persist) {
    currentLang = lang === "zh-CN" ? "zh-CN" : "vi";
    syncLanguageControls();
    if (
      persist &&
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    ) {
      var payload = {};
      payload[K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"] = currentLang;
      chrome.storage.local.set(payload);
    }
    if (currentLang === "zh-CN") {
      installObserver();
      applyI18n(document.body);
    } else {
      uninstallObserver();
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = "vi";
      }
      applying = true;
      try {
        restoreNode(document.body);
        syncLanguageControls();
      } finally {
        applying = false;
      }
    }
  }

  P.t = translateText;
  P.applyI18n = applyI18n;
  P.setUiLanguage = setLanguage;

  var languageControls = getLanguageControls();
  for (var i = 0; i < languageControls.length; i++) {
    languageControls[i].addEventListener("change", function () {
      setLanguage(this.value, true);
    });
  }

  try {
    chrome.storage.local.get([K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"], function (r) {
      var lang = r && r[K.UI_LANGUAGE_KEY || "frameCounterUiLanguage"];
      setLanguage(lang || "vi", false);
    });
  } catch (e) {
    setLanguage("vi", false);
  }
})();
