/**
 * HTML template helpers for Relation Checker UI.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;

  function buildProgressOverlayHtml(text) {
    return (
      '<div style="background: #1e293b; padding: 24px 40px; border-radius: 12px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1); display: flex; flex-direction: column; align-items: center; gap: 16px;">' +
      '  <div style="width: 32px; height: 32px; border: 3px solid rgba(255,255,255,0.2); border-top-color: #38bdf8; border-radius: 50%; animation: fc-spin 0.8s linear infinite;"></div>' +
      '  <div style="font-size: 14px; font-weight: 600;">' + text + '</div>' +
      '</div>'
    );
  }

  function buildLoadingModalHtml() {
    return (
      '<div class="fc-modal-container" style="background: rgba(255, 255, 255, 0.95); width: 96vw; max-width: 1600px; height: 92vh; max-height: 92vh; border-radius: 16px; border: 1px solid rgba(15, 23, 42, 0.08); box-shadow: 0 20px 50px rgba(15, 23, 42, 0.15); display: flex; flex-direction: column; overflow: hidden; animation: fc-fadein 0.2s ease-out;">' +
      '  <div style="display: flex; justify-content: space-between; align-items: center; padding: 18px 24px; border-bottom: 1px solid rgba(15, 23, 42, 0.06);">' +
      '    <div style="display: flex; align-items: center; gap: 10px;">' +
      '      <span style="font-size: 20px;">🛡️</span>' +
      '      <div>' +
      '        <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #0f172a;">Tool By Huy Béo</h3>' +
      '        <span id="fc-loading-subtitle" style="font-size: 11px; color: #64748b; font-weight: 500;">Đang khởi động...</span>' +
      '      </div>' +
      '    </div>' +
      '    <button id="fc-close-popup-btn-x" style="background: none; border: none; color: #64748b; font-size: 20px; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; border-radius: 6px; transition: all 0.2s;" onmouseover="this.style.color=\'#0f172a\'; this.style.background=\'rgba(15,23,42,0.04)\'" onmouseout="this.style.color=\'#64748b\'; this.style.background=\'none\'">✕</button>' +
      '  </div>' +
      '  <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 40px; text-align: center;">' +
      '    <div style="width: 40px; height: 40px; border: 4px solid rgba(14, 165, 233, 0.2); border-top-color: #0ea5e9; border-radius: 50%; animation: fc-spin 0.8s linear infinite; margin-bottom: 20px;"></div>' +
      '    <div id="fc-loading-main" style="font-size: 15px; font-weight: 600; color: #1e293b; margin-bottom: 8px;">Phase 1: Đang quét relations qua tất cả frames...</div>' +
      '    <div id="fc-loading-sub" style="font-size: 12px; color: #64748b;">Đang khởi động quét frame 1...</div>' +
      '  </div>' +
      '  <div style="display: flex; justify-content: flex-end; padding: 16px 24px; border-top: 1px solid rgba(15, 23, 42, 0.06); background: rgba(15, 23, 42, 0.01);">' +
      '    <button id="fc-close-popup-btn" class="fc-action-btn" style="background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600;">Hủy</button>' +
      '  </div>' +
      '</div>'
    );
  }

  function buildTabBarHtml(activeTab) {
    var tabAttributesActive = (activeTab === "attributes") ? "active" : "";
    var tabRelationsActive = (activeTab === "relations") ? "active" : "";
    var tabSuvSedanActive = (activeTab === "suv_sedan") ? "active" : "";
    var tabQaReportActive = (activeTab === "qa_report") ? "active" : "";

    return (
      '<div style="display: flex; gap: 4px; margin: 0 24px 16px 24px; padding: 4px; background: rgba(15,23,42,0.03); border-radius: 8px; border: 1px solid rgba(15,23,42,0.04);">' +
      '  <button id="fc-tab-attributes" class="fc-tab-btn ' + tabAttributesActive + '">Check Thuộc Tính Khớp</button>' +
      '  <button id="fc-tab-relations" class="fc-tab-btn ' + tabRelationsActive + '">Kiểm Tra Liên Kết Xe</button>' +
      '  <button id="fc-tab-suv-sedan" class="fc-tab-btn ' + tabSuvSedanActive + '">Kiểm Tra SUV & Sedan</button>' +
      '  <button id="fc-tab-qa-report" class="fc-tab-btn ' + tabQaReportActive + '">📊 Thống Kê & Kiểm Duyệt QA</button>' +
      '</div>'
    );
  }

  R.templates = {
    buildProgressOverlayHtml: buildProgressOverlayHtml,
    buildLoadingModalHtml: buildLoadingModalHtml,
    buildTabBarHtml: buildTabBarHtml
  };
})();
