/**
 * Relation Checker QA Report tab builder.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;

  function buildQaReportTabContent(relationItems, framesMap) {
    var cardHtml = "";
      var unlinkedVehicles = R.getUnlinkedVehicles(relationItems || []);
      var shapesCacheQA = R.getShapesCache() || {};
      var rawReviewData = window.__FC_LATEST_OBJECT_CONTENT__ || null;
      var totalObjsList = Object.values(shapesCacheQA);

      // Thống kê theo phân loại đối tượng
      var catStats = {};
      var orphanTrailers = []; // Rơ-moóc mồ côi (chưa có liên kết)
      var totalActiveRelations = relationItems ? relationItems.length : 0;
      var totalRelErrors = 0;

      // Gom quan hệ đã liên kết
      var linkedObjIds = {};
      var mismatchedRelations = [];
      if (relationItems) {
        for (var rk = 0; rk < relationItems.length; rk++) {
          var relIt = relationItems[rk];
          linkedObjIds[String(relIt.from.id)] = true;
          linkedObjIds[String(relIt.to.id)] = true;
          if (R.isRelationMismatched(relIt, framesMap)) {
            totalRelErrors++;
            var rFromLen = R.getVehicleLengthHelper(relIt.from.id, relIt.from, shapesCacheQA);
            var rToLen = R.getVehicleLengthHelper(relIt.to.id, relIt.to, shapesCacheQA);
            var rComp = logic.checkRelationCompatibility(relIt.from.categoryName, relIt.to.categoryName, rFromLen, rToLen);
            var rReason = !rComp.compatible ? rComp.reason : "Lệch thông số / khung hình";
            mismatchedRelations.push({
              item: relIt,
              reason: rReason
            });
          }
        }
      }

      // Các danh sách lỗi QA mới
      var movingConeErrors = [];       // Cọc tiêu / Cọc chắn va chạm chuyển động
      var occlusionMismatchErrors = []; // Hợp lệ vs Tỉ lệ che phủ mâu thuẫn
      var cipoMismatchErrors = [];      // Không hợp lệ nhưng có CIPO 1, 2, 3, 5
      var missingAttrErrors = [];       // Hộp hợp lệ nhưng thiếu bất kỳ thuộc tính nào trong 7 thuộc tính

      // Helper chuẩn hóa giá trị text
      function normStr(v) {
        if (v == null) return "";
        return String(v).trim().toLowerCase();
      }

      // Helper chuẩn hóa thuộc tính từ tiếng Trung / tên trường khác
      function normalizeAttrs(attrs) {
        var res = {};
        if (!attrs || typeof attrs !== "object") return res;
        var keys = Object.keys(attrs);
        for (var k = 0; k < keys.length; k++) {
          var key = keys[k];
          var lKey = key.toLowerCase();
          var val = attrs[key];
          if (val && typeof val === "object") {
            if (val.value !== undefined) val = val.value;
            else if (val.val !== undefined) val = val.val;
          }

          if (lKey.indexOf("valid") !== -1 || lKey.indexOf("hop le") !== -1 || key.indexOf("是否有效") !== -1) {
            res.valid = val;
          } else if (lKey.indexOf("occlud") !== -1 || lKey.indexOf("che phu") !== -1 || key.indexOf("遮挡") !== -1) {
            res.occlusion = val;
          } else if (lKey.indexOf("motion") !== -1 || lKey.indexOf("dong") !== -1 || key.indexOf("动静态") !== -1) {
            res.motion = val;
          } else if (lKey.indexOf("cipo") !== -1) {
            res.cipo = val;
          } else if (lKey === "subname" || lKey.indexOf("city") !== -1 || lKey.indexOf("do thi") !== -1 || key.indexOf("市政") !== -1) {
            res.city = val;
          } else if (lKey.indexOf("cargo") !== -1 || lKey.indexOf("load") !== -1 || lKey.indexOf("hang hoa") !== -1 || key.indexOf("载货") !== -1) {
            res.cargo = val;
          } else if (lKey.indexOf("trail") !== -1 || lKey.indexOf("tow") !== -1 || lKey.indexOf("bi keo") !== -1 || lKey.indexOf("keo") !== -1 || key.indexOf("被拖") !== -1) {
            res.trailed = val;
          } else if (lKey.indexOf("jira") !== -1 || lKey.indexOf("related") !== -1 || lKey.indexOf("target") !== -1 || lKey.indexOf("lien quan") !== -1 || key.indexOf("关键") !== -1) {
            res.jira = val;
          } else {
            res[key] = val;
          }
        }
        return res;
      }

      for (var o = 0; o < totalObjsList.length; o++) {
        var obj = totalObjsList[o];
        var cName = obj.category || "Chưa phân loại";
        var tName = R.translateCategory(cName);
        catStats[tName] = (catStats[tName] || 0) + 1;

        var objFrames = [];
        var fMap = (obj.frames && typeof obj.frames === "object") ? obj.frames : {};
        if (Array.isArray(obj.frames)) {
          objFrames = obj.frames.map(Number).sort(function(a,b) { return a - b; });
        } else {
          objFrames = Object.keys(fMap).map(Number).sort(function(a,b) { return a - b; });
        }
        if (objFrames.length === 0 && framesMap && framesMap[obj.id]) {
          objFrames = (framesMap[obj.id] || []).slice().sort(function(a,b) { return a - b; });
        }

        // Kiểm tra Rơ-moóc mồ côi (chưa có quan hệ); miễn trừ Rơ-moóc đặc biệt vì có thể đứng im 1 chỗ không cần liên kết
        var isTrailerCat = logic.isRelationTrailer(cName);
        var isSpecialTrailerCat = (typeof logic.isRelationSpecialTrailer === "function") && logic.isRelationSpecialTrailer(cName);
        if (isTrailerCat && !isSpecialTrailerCat && !linkedObjIds[String(obj.id)]) {
          orphanTrailers.push({
            id: obj.id,
            category: cName,
            frames: objFrames
          });
        }

        // 1. Kiểm tra Cọc tiêu / Cọc chắn chuyển động
        var cLow = cName.toLowerCase();
        var isConeOrBarrier = (
          cName.indexOf("锥桶") !== -1 ||
          cName.indexOf("防撞桶") !== -1 ||
          cLow.indexOf("cone") !== -1 ||
          cLow.indexOf("cọc tiêu") !== -1 ||
          cLow.indexOf("coc tieu") !== -1 ||
          cLow.indexOf("cọc chắn") !== -1 ||
          cLow.indexOf("coc chan") !== -1 ||
          cLow.indexOf("barrier") !== -1 ||
          cLow.indexOf("barrel") !== -1
        );

        var movingFrames = [];
        var occErrFrames = [];
        var cipoErrFrames = [];
        var missingAttrFrames = [];

        var lastKnownAttrs = {};
        for (var fi = 0; fi < objFrames.length; fi++) {
          var fNum = objFrames[fi];
          var rawAttrs = fMap[fNum] || {};
          var currentNorm = normalizeAttrs(rawAttrs);
          // Hỗ trợ kế thừa (forward-fill) thuộc tính từ frame trước của track nếu frame hiện tại chưa có
          var attrs = Object.assign({}, lastKnownAttrs, rawAttrs, currentNorm);
          Object.keys(currentNorm).forEach(function(k) {
            if (currentNorm[k] !== undefined && currentNorm[k] !== null && currentNorm[k] !== "") {
              lastKnownAttrs[k] = currentNorm[k];
            }
          });

          // Kiểm tra motion state
          var mState = normStr(attrs.motion_state || attrs.motion);
          if (isConeOrBarrier && (mState === "moving" || mState === "chuyển động" || mState === "chuyen dong" || mState === "运动")) {
            movingFrames.push(fNum);
          }

          // Kiểm tra Hợp lệ vs Tỉ lệ che phủ
          var vState = normStr(attrs.valid);
          var occState = normStr(attrs.occlusion);
          var isValidBox = (vState === "yes" || vState === "true" || vState === "1" || vState === "có" || vState === "是");
          var isInvalidBox = (vState === "no" || vState === "false" || vState === "0" || vState === "không" || vState === "khong" || vState === "否");

          var is70to100 = (
            occState === "heavily occluded" ||
            occState === "70-100" ||
            occState === "70%-100%" ||
            occState === "70%~100%" ||
            (occState.indexOf("70") !== -1 && (occState.indexOf("100") !== -1 || occState.indexOf(">") !== -1))
          );
          var is0to30 = (
            occState === "unoccluded" ||
            occState === "no occlusion" ||
            occState === "none" ||
            occState === "0-30" ||
            occState === "0-30%" ||
            occState === "<30" ||
            occState === "<30%" ||
            occState === "slightly occluded" ||
            occState.indexOf("slightly") !== -1
          );
          var is30to70 = (
            occState === "occluded" ||
            occState === "partially occluded" ||
            (occState.indexOf("30") !== -1 && occState.indexOf("70") !== -1)
          );

          if (isValidBox && is70to100) {
            occErrFrames.push({ frame: fNum, reason: "Hộp hợp lệ nhưng che phủ 70%~100%" });
          } else if (isInvalidBox && (is0to30 || is30to70)) {
            var occLabel = is0to30 ? "0%~30%" : "30%~70%";
            occErrFrames.push({ frame: fNum, reason: "Hộp không hợp lệ nhưng che phủ " + occLabel });
          }

          // Kiểm tra Hộp không hợp lệ nhưng CIPO 1, 2, 3, 5
          var rawCipo = normStr(attrs.CIPO || attrs.cipo);
          var cipoDigit = rawCipo.replace(/[^\d]/g, "");
          if (isInvalidBox && (cipoDigit === "1" || cipoDigit === "2" || cipoDigit === "3" || cipoDigit === "5")) {
            cipoErrFrames.push({ frame: fNum, cipo: "CIPO" + cipoDigit });
          }

          // Kiểm tra hộp bắt buộc điền đủ thuộc tính:
          // - Nếu chưa chọn cả valid (rỗng): báo thiếu valid
          // - Nếu là hộp Hợp lệ: bắt buộc đủ occlusion, motion, cipo, jira, và (với xe cơ giới) subname/city, with_cargo, trailed
          if (!isValidBox && !isInvalidBox) {
            missingAttrFrames.push({ frame: fNum, missing: ["Hộp hợp lệ hay không (valid)"] });
          } else if (isValidBox) {
            var missingProps = [];
            if (!normStr(attrs.occlusion)) missingProps.push("Tỉ lệ che phủ (occlusion)");
            if (!normStr(attrs.motion || attrs.motion_state)) missingProps.push("Động/tĩnh (motion)");
            if (!normStr(attrs.cipo || attrs.CIPO)) missingProps.push("CIPO");

            var isNonMotor = (
              cName.indexOf("行人") !== -1 ||
              cName.indexOf("骑行") !== -1 ||
              cLow.indexOf("pedestrian") !== -1 ||
              cLow.indexOf("cyclist") !== -1 ||
              cLow.indexOf("bicycle") !== -1 ||
              cLow.indexOf("xe đạp") !== -1 ||
              cLow.indexOf("xe dap") !== -1 ||
              isConeOrBarrier
            );
            if (!isNonMotor) {
              if (!normStr(attrs.city || attrs.subname)) {
                missingProps.push("Phân loại xe đô thị (subname)");
              }
              if (!normStr(attrs.cargo || attrs.with_cargo)) {
                missingProps.push("Thuộc tính hàng hóa (with_cargo)");
              }
              if (!normStr(attrs.trailed)) {
                missingProps.push("Bị kéo đi (trailed)");
              }
            }

            var jiraVal = attrs.jira != null ? attrs.jira : (attrs.jira_key_obj != null ? attrs.jira_key_obj : attrs.jira_key);
            if (!normStr(jiraVal)) {
              missingProps.push("Mục tiêu liên quan (jira)");
            }

            if (missingProps.length > 0) {
              missingAttrFrames.push({ frame: fNum, missing: missingProps });
            }
          }
        }

        if (movingFrames.length > 0) {
          movingConeErrors.push({
            id: obj.id,
            category: cName,
            frames: movingFrames
          });
        }
        if (occErrFrames.length > 0) {
          occlusionMismatchErrors.push({
            id: obj.id,
            category: cName,
            details: occErrFrames
          });
        }
        if (cipoErrFrames.length > 0) {
          cipoMismatchErrors.push({
            id: obj.id,
            category: cName,
            details: cipoErrFrames
          });
        }
        if (missingAttrFrames.length > 0) {
          missingAttrErrors.push({
            id: obj.id,
            category: cName,
            details: missingAttrFrames
          });
        }
      }

      // Tính điểm sẵn sàng nộp bài (QA Score %)
      var totalIssues = orphanTrailers.length + totalRelErrors + unlinkedVehicles.length + movingConeErrors.length + occlusionMismatchErrors.length + cipoMismatchErrors.length + missingAttrErrors.length;
      var qaScore = totalObjsList.length > 0 ? Math.max(0, Math.round(100 - (totalIssues * 10))) : 100;
      var scoreColor = qaScore >= 90 ? "#10b981" : (qaScore >= 70 ? "#f59e0b" : "#ef4444");

      // Render Dashboard
      cardHtml += '<div style="grid-column: 1 / -1; display: flex; flex-direction: column; gap: 16px;">' +
                  '  <!-- Header Tổng quan điểm số -->' +
                  '  <div style="display: flex; gap: 16px; flex-wrap: wrap;">' +
                  '    <div style="flex: 1; min-width: 220px; background: linear-gradient(135deg, #0ea5e9, #0284c7); padding: 18px 20px; border-radius: 12px; color: #ffffff; box-shadow: 0 4px 12px rgba(14,165,233,0.2);">' +
                  '      <div style="font-size: 12px; text-transform: uppercase; font-weight: 700; opacity: 0.9;">Tổng đối tượng trong bài</div>' +
                  '      <div style="font-size: 32px; font-weight: 800; margin-top: 4px;">' + totalObjsList.length + '</div>' +
                  '      <div style="font-size: 11px; opacity: 0.85; margin-top: 4px;">Có ' + totalActiveRelations + ' mối quan hệ liên kết đã tạo</div>' +
                  '    </div>' +
                  '    <div style="flex: 1; min-width: 220px; background: #ffffff; border: 1.5px solid ' + scoreColor + '; padding: 18px 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">' +
                  '      <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '        <div style="font-size: 12px; text-transform: uppercase; font-weight: 700; color: #64748b;">Độ sẵn sàng nộp bài (QA Score)</div>' +
                  '        <span style="font-size: 20px; font-weight: 800; color: ' + scoreColor + ';">' + qaScore + '%</span>' +
                  '      </div>' +
                  '      <div style="margin-top: 8px; width: 100%; background: #e2e8f0; height: 8px; border-radius: 4px; overflow: hidden;">' +
                  '        <div style="width: ' + qaScore + '%; height: 100%; background: ' + scoreColor + '; transition: width 0.3s;"></div>' +
                  '      </div>' +
                  '      <div style="font-size: 11px; color: ' + scoreColor + '; font-weight: 700; margin-top: 6px;">' + (totalIssues === 0 ? "🎉 Tuyệt đối an toàn! Bài làm không có cảnh báo nào." : "⚠️ Phát hiện " + totalIssues + " điểm cần kiểm tra trước khi Nộp!") + '</div>' +
                  '    </div>' +
                  '  </div>' +

                  '  <!-- Phân loại số lượng đối tượng (Category Breakdown) -->' +
                  '  <div style="background: #ffffff; border: 1px solid rgba(15,23,42,0.08); border-radius: 12px; padding: 18px;">' +
                  '    <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">' +
                  '      <span>🏷️</span> Phân Loại Số Lượng Đối Tượng' +
                  '    </div>' +
                  '    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px;">';

      var catKeys = Object.keys(catStats);
      for (var ck = 0; ck < catKeys.length; ck++) {
        var cK = catKeys[ck];
        var cCount = catStats[cK];
        cardHtml += '      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center;">' +
                    '        <span style="font-size: 12px; font-weight: 600; color: #334155; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;" title="' + cK + '">' + cK + '</span>' +
                    '        <span style="background: #0284c7; color: #ffffff; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 12px;">' + cCount + '</span>' +
                    '      </div>';
      }

      cardHtml += '    </div>' +
                  '  </div>' +

                  '  <!-- Kiểm tra sức khỏe bài làm (QA Health Checklist) -->' +
                  '  <div style="background: #ffffff; border: 1px solid rgba(15,23,42,0.08); border-radius: 12px; padding: 18px;">' +
                  '    <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">' +
                  '      <span>🩺</span> Danh Sách Kiểm Tra Sức Khỏe Toàn Bài (QA Checklist)' +
                  '    </div>' +
                  '    <div style="display: flex; flex-direction: column; gap: 10px;">' +

                  '      <!-- Mục 1: Rơ-moóc mồ côi -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (orphanTrailers.length > 0 ? "#fed7aa; background: #fffaf5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (orphanTrailers.length > 0 ? "#c2410c" : "#15803d") + ';">' + (orphanTrailers.length > 0 ? "⚠️ Có " + orphanTrailers.length + " Thân xe / Rơ-moóc chưa tạo liên kết" : "✅ Toàn bộ Thân xe / Rơ-moóc đã có liên kết") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">Orphan Trailer</span>' +
                  '        </div>';
      if (orphanTrailers.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #9a3412; line-height: 1.5;">';
        for (var ot = 0; ot < orphanTrailers.length; ot++) {
          var oItem = orphanTrailers[ot];
          cardHtml += '    • <strong>Xe ID ' + oItem.id + '</strong> (' + R.translateCategory(oItem.category) + '): Chưa được nối với Đầu xe nào<br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '      <!-- Mục 2: Mối quan hệ bị lệch -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (totalRelErrors > 0 ? "#fca5a5; background: #fff5f5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (totalRelErrors > 0 ? "#b91c1c" : "#15803d") + ';">' + (totalRelErrors > 0 ? "⚠️ Có " + totalRelErrors + " cặp liên kết bị lệch thông số hoặc thiếu frame" : "✅ Toàn bộ " + totalActiveRelations + " cặp liên kết đều khớp 100%") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">Relations Check</span>' +
                  '        </div>';
      if (mismatchedRelations.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #991b1b; line-height: 1.6;">';
        for (var mr = 0; mr < mismatchedRelations.length; mr++) {
          var mRelObj = mismatchedRelations[mr];
          var mRel = mRelObj.item || mRelObj;
          var mReason = mRelObj.reason || "Lệch thông số / khung hình";
          var mFromCat = R.translateCategory(mRel.from.categoryName);
          var mToCat = R.translateCategory(mRel.to.categoryName);
          cardHtml += '    • <strong>Đầu xe ID ' + mRel.from.id + '</strong> (' + mFromCat + ') ➔ <strong>Thân xe ID ' + mRel.to.id + '</strong> (' + mToCat + '): ' + mReason + '<br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '      <!-- Mục 3: Cọc tiêu / Cọc chắn va chạm chuyển động -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (movingConeErrors.length > 0 ? "#fca5a5; background: #fff5f5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (movingConeErrors.length > 0 ? "#b91c1c" : "#15803d") + ';">' + (movingConeErrors.length > 0 ? "🚨 Có " + movingConeErrors.length + " Cọc tiêu / Cọc chắn bị set Chuyển động (Moving)" : "✅ Cọc tiêu & Cọc chắn đều ở trạng thái Tĩnh") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">Moving Cone/Barrier Check</span>' +
                  '        </div>';
      if (movingConeErrors.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #991b1b; line-height: 1.6;">';
        for (var mc = 0; mc < movingConeErrors.length; mc++) {
          var mcItem = movingConeErrors[mc];
          var rangeStr = logic && typeof logic.formatFrameRanges === "function" ? logic.formatFrameRanges(mcItem.frames) : mcItem.frames.join(", ");
          cardHtml += '    • <strong>ID ' + mcItem.id + '</strong> (' + R.translateCategory(mcItem.category) + '): Bị set chuyển động ở <strong>frame ' + rangeStr + '</strong><br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '      <!-- Mục 4: Mâu thuẫn Hợp lệ & Tỉ lệ che phủ (Occlusion) -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (occlusionMismatchErrors.length > 0 ? "#fca5a5; background: #fff5f5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (occlusionMismatchErrors.length > 0 ? "#b91c1c" : "#15803d") + ';">' + (occlusionMismatchErrors.length > 0 ? "🚨 Có " + occlusionMismatchErrors.length + " đối tượng mâu thuẫn Hợp lệ & Tỉ lệ che phủ" : "✅ Hợp lệ & Tỉ lệ che phủ đồng nhất chuẩn") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">Valid vs Occlusion</span>' +
                  '        </div>';
      if (occlusionMismatchErrors.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #991b1b; line-height: 1.6;">';
        for (var oc = 0; oc < occlusionMismatchErrors.length; oc++) {
          var ocItem = occlusionMismatchErrors[oc];
          // Gom nhóm frame theo lý do
          var occGroups = {};
          for (var od = 0; od < ocItem.details.length; od++) {
            var d = ocItem.details[od];
            if (!occGroups[d.reason]) occGroups[d.reason] = [];
            occGroups[d.reason].push(d.frame);
          }
          var reasonParts = [];
          Object.keys(occGroups).forEach(function(rKey) {
            var fList = occGroups[rKey].sort(function(a, b) { return a - b; });
            var rStr = logic && typeof logic.formatFrameRanges === "function" ? logic.formatFrameRanges(fList) : fList.join(", ");
            reasonParts.push(rKey + ' (frame ' + rStr + ')');
          });
          cardHtml += '    • <strong>ID ' + ocItem.id + '</strong> (' + R.translateCategory(ocItem.category) + '): ' + reasonParts.join("; ") + '<br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '      <!-- Mục 5: Mâu thuẫn Hộp không hợp lệ nhưng có CIPO 1, 2, 3, 5 -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (cipoMismatchErrors.length > 0 ? "#fca5a5; background: #fff5f5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (cipoMismatchErrors.length > 0 ? "#b91c1c" : "#15803d") + ';">' + (cipoMismatchErrors.length > 0 ? "🚨 Có " + cipoMismatchErrors.length + " đối tượng Không hợp lệ nhưng lại gán CIPO 1, 2, 3, 5" : "✅ Quy chuẩn CIPO của hộp Không hợp lệ đạt chuẩn") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">Invalid Box vs CIPO</span>' +
                  '        </div>';
      if (cipoMismatchErrors.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #991b1b; line-height: 1.6;">';
        for (var cp = 0; cp < cipoMismatchErrors.length; cp++) {
          var cpItem = cipoMismatchErrors[cp];
          var cipoGroups = {};
          for (var cd = 0; cd < cpItem.details.length; cd++) {
            var cDet = cpItem.details[cd];
            if (!cipoGroups[cDet.cipo]) cipoGroups[cDet.cipo] = [];
            cipoGroups[cDet.cipo].push(cDet.frame);
          }
          var cipoParts = [];
          Object.keys(cipoGroups).forEach(function(cKey) {
            var fList = cipoGroups[cKey].sort(function(a, b) { return a - b; });
            var rStr = logic && typeof logic.formatFrameRanges === "function" ? logic.formatFrameRanges(fList) : fList.join(", ");
            cipoParts.push('Gán ' + cKey + ' ở frame ' + rStr);
          });
          cardHtml += '    • <strong>ID ' + cpItem.id + '</strong> (' + R.translateCategory(cpItem.category) + '): Không hợp lệ nhưng ' + cipoParts.join("; ") + '<br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '      <!-- Mục 6: Hộp hợp lệ nhưng thiếu thuộc tính (bắt buộc đủ 7 thuộc tính) -->' +
                  '      <div style="padding: 12px 14px; border-radius: 8px; border: 1px solid ' + (missingAttrErrors.length > 0 ? "#fca5a5; background: #fff5f5;" : "#bbf7d0; background: #f0fdf4;") + '">' +
                  '        <div style="display: flex; justify-content: space-between; align-items: center;">' +
                  '          <span style="font-weight: 700; font-size: 13px; color: ' + (missingAttrErrors.length > 0 ? "#b91c1c" : "#15803d") + ';">' + (missingAttrErrors.length > 0 ? "🚨 Có " + missingAttrErrors.length + " đối tượng Hợp lệ bị THIẾU thuộc tính (Bắt buộc đủ 7 thuộc tính)" : "✅ 100% đối tượng hợp lệ đều điền đủ 7 thuộc tính") + '</span>' +
                  '          <span style="font-size: 11px; font-weight: 700; color: #64748b;">All 7 Attributes Required</span>' +
                  '        </div>';
      if (missingAttrErrors.length > 0) {
        cardHtml += '    <div style="margin-top: 8px; font-size: 12px; color: #991b1b; line-height: 1.6;">';
        for (var ma = 0; ma < missingAttrErrors.length; ma++) {
          var maItem = missingAttrErrors[ma];
          var missingGroups = {};
          for (var md = 0; md < maItem.details.length; md++) {
            var mDet = maItem.details[md];
            var mKey = mDet.missing.join(", ");
            if (!missingGroups[mKey]) missingGroups[mKey] = [];
            missingGroups[mKey].push(mDet.frame);
          }
          var missingParts = [];
          Object.keys(missingGroups).forEach(function(mKey) {
            var fList = missingGroups[mKey].sort(function(a, b) { return a - b; });
            var rStr = logic && typeof logic.formatFrameRanges === "function" ? logic.formatFrameRanges(fList) : fList.join(", ");
            missingParts.push('Thiếu [' + mKey + '] ở frame ' + rStr);
          });
          cardHtml += '    • <strong>ID ' + maItem.id + '</strong> (' + R.translateCategory(maItem.category) + '): ' + missingParts.join("; ") + '<br/>';
        }
        cardHtml += '    </div>';
      }
      cardHtml += '      </div>' +

                  '    </div>' +
                  '  </div>' +
                  '</div>';

    return cardHtml;
  }

  R.buildQaReportTabContent = buildQaReportTabContent;
})();
