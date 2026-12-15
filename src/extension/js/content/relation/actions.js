/**
 * Relation Checker actions: sync attributes, reject relations, auto-fill attributes, report errors.
 */
(function () {
  "use strict";

  var R = globalThis.__FC_RELATION__;
  if (!R) return;
  var logic = R.logic;
  var content = R.content;

  function runSequentialQueue(items, actionFn, onDone) {
    var idx = 0;
    function next() {
      if (idx >= items.length) {
        if (onDone) onDone();
        return;
      }
      var item = items[idx];
      idx++;
      actionFn(item, next);
    }
    next();
  }

  function pickRawAttrValue_(attrs, field) {
    if (!attrs || typeof attrs !== "object") return undefined;
    if (attrs[field] != null && String(attrs[field]).trim() !== "") return attrs[field];
    var aliases = {
      valid: ["是否有效 Is it valid", "is_valid"],
      occlusion: ["遮挡率occlusion"],
      motion: ["motion_state", "动静态属性motion_state"],
      cipo: ["CIPO"],
      city: ["subname", "市政车辆分类subname"],
      cargo: ["with_cargo", "载货属性with_cargo"],
      trailed: ["是否被拖trailed"],
      jira: ["jira_key_obj", "关键目标jira_key_obj"]
    };
    var list = aliases[field] || [];
    for (var i = 0; i < list.length; i++) {
      var av = attrs[list[i]];
      if (av != null && String(av).trim() !== "") return av;
    }
    var keys = Object.keys(attrs);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var lKey = String(key).toLowerCase();
      var val = attrs[key];
      if (val == null || String(val).trim() === "") continue;
      if (field === "valid" && (lKey.indexOf("valid") !== -1 || key.indexOf("是否有效") !== -1)) return val;
      if (field === "occlusion" && (lKey.indexOf("occlud") !== -1 || key.indexOf("遮挡") !== -1)) return val;
      if (field === "motion" && (lKey.indexOf("motion") !== -1 || key.indexOf("动静态") !== -1)) return val;
      if (field === "cipo" && lKey.indexOf("cipo") !== -1) return val;
      if (field === "city" && (lKey.indexOf("city") !== -1 || lKey.indexOf("subname") !== -1 || key.indexOf("市政") !== -1)) return val;
      if (field === "cargo" && (lKey.indexOf("cargo") !== -1 || lKey.indexOf("load") !== -1 || key.indexOf("载货") !== -1)) return val;
      if (field === "trailed" && (lKey.indexOf("trail") !== -1 || lKey.indexOf("tow") !== -1 || key.indexOf("被拖") !== -1)) return val;
      if (field === "jira" && (lKey.indexOf("jira") !== -1 || key.indexOf("关键") !== -1)) return val;
    }
    return undefined;
  }

  function resolveSyncFieldValue_(attrs, field, mapCipoOneToThree) {
    if (!attrs || typeof attrs !== "object") return "";
    var val = pickRawAttrValue_(attrs, field);
    if (field === "city" && (val == null || String(val).trim() === "")) {
      val = "None";
    }

    if (field === "cipo") {
      if (val != null && val !== "") {
        var sVal = String(val).trim().toUpperCase();
        var digit = "";
        if (sVal === "1" || sVal === "CIPO1") digit = "1";
        else if (sVal === "2" || sVal === "CIPO2") digit = "2";
        else if (sVal === "3" || sVal === "CIPO3") digit = "3";
        else if (sVal === "4" || sVal === "CIPO4") digit = "4";
        else if (sVal === "5" || sVal === "CIPO5") digit = "5";

        if (digit) {
          val = (digit === "1" && mapCipoOneToThree) ? "CIPO3" : "CIPO" + digit;
        } else {
          val = "";
        }
      }
    } else if (field === "motion" && val != null && val !== "") {
      var mLow = String(val).trim().toLowerCase();
      if (mLow.indexOf("moving") !== -1 || mLow.indexOf("dynamic") !== -1 || mLow.indexOf("运动") !== -1) {
        val = "moving";
      } else if (mLow.indexOf("parked") !== -1 || mLow.indexOf("static") !== -1 || mLow.indexOf("静止") !== -1) {
        val = "parked";
      }
    } else if (field === "valid" && val != null && val !== "") {
      val = R.normBool(val) === "true" ? "yes" : "no";
    } else if (field === "cargo" && val != null && val !== "") {
      val = R.normBool(val) === "true" ? "yes" : "no";
    } else if (field === "jira") {
      val = R.normBool(val) === "true" ? "True" : "False";
    } else if (field === "trailed") {
      val = R.normBool(val) === "true" ? "yes" : "no";
    }
    return val;
  }

  function waitForCondition_(predicate, options, onDone) {
    var timeoutMs = (options && options.timeoutMs) || 700;
    var pollMs = (options && options.pollMs) || 16;
    var docs = (options && options.docs) || content.getAccessibleDocs();
    var settled = false;
    var observers = [];
    var pollTimer = null;
    var maxTimer = null;

    function cleanup() {
      for (var i = 0; i < observers.length; i++) {
        try { observers[i].disconnect(); } catch (e) {}
      }
      observers = [];
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (maxTimer) { clearTimeout(maxTimer); maxTimer = null; }
    }

    function finish(val) {
      if (settled) return;
      settled = true;
      cleanup();
      onDone(val);
    }

    function check() {
      if (settled) return;
      try {
        var result = predicate();
        if (result) {
          finish(result);
        }
      } catch (e) {}
    }

    check();
    if (settled) return;

    if (typeof MutationObserver === "function") {
      for (var i = 0; i < docs.length; i++) {
        try {
          var target = docs[i].body || docs[i].documentElement;
          if (!target) continue;
          var obs = new MutationObserver(check);
          obs.observe(target, { childList: true, subtree: true, attributes: true });
          observers.push(obs);
        } catch (e) {}
      }
    }

    pollTimer = setInterval(check, pollMs);
    maxTimer = setTimeout(function() {
      var finalVal = null;
      try { finalVal = predicate(); } catch (e) {}
      finish(finalVal || null);
    }, timeoutMs);
  }

  function findOpenInfoBtn_(docs) {
    for (var i = 0; i < docs.length; i++) {
      R.ensureObjectTabActive(docs[i]);
      var found = content.findObject3dInfo(docs[i]);
      if (found && found.open) {
        return found.open;
      }
    }
    return null;
  }

  function findActiveModal_(docs) {
    for (var i = 0; i < docs.length; i++) {
      var m = content.findAutoValidModal(docs[i]);
      if (m) return m;
    }
    return null;
  }

  function findSubmitBtn_(modal) {
    if (!modal) return null;
    var buttons = modal.querySelectorAll("button.easyform-btn.easyform-btn-primary, button[type='submit']");
    for (var b = buttons.length - 1; b >= 0; b--) {
      var lbl = buttons[b].textContent || "";
      if (!buttons[b].disabled && (/submit/i.test(lbl) || /确定/i.test(lbl) || /ok/i.test(lbl))) {
        return buttons[b];
      }
    }
    return null;
  }

  function syncSingleRelationAttributes(queueItem, callback) {
    var item = queueItem.item;
    var frame = queueItem.frame;

    var relKey = item.from.id + "_" + item.to.id;
    var swapped = R.isRelationSwapped(relKey);

    var targetVehicleId = swapped ? item.to.id : item.from.id;
    var connectedVehicleId = swapped ? item.from.id : item.to.id;

    // Change playhead to the target frame first
    R.changePlayheadFrame(frame, function() {
      content.selectVehicleOnPage(targetVehicleId);
      var docs = content.getAccessibleDocs();

      waitForCondition_(function() {
        return findOpenInfoBtn_(docs);
      }, { docs: docs, timeoutMs: 650, pollMs: 16 }, function(foundOpen) {
        if (!foundOpen) {
          callback();
          return;
        }

        var cache = R.getShapesCache();
        var mapping = R.getVehicleIdMapping();
        var connUuid = mapping.numToUuid[connectedVehicleId] || connectedVehicleId;
        var connObj = cache[connUuid] || cache[connectedVehicleId];
        if (!connObj || !connObj.frames) {
          callback();
          return;
        }
        var attrs = connObj.frames[frame];
        if (!attrs) {
          callback();
          return;
        }

        content.fireElementClick(foundOpen);

        waitForCondition_(function() {
          return findActiveModal_(docs);
        }, { docs: docs, timeoutMs: 800, pollMs: 16 }, function(modal) {
          if (!modal) {
            callback();
            return;
          }

          var fields = ["valid", "occlusion", "motion", "cipo", "city", "cargo", "trailed", "jira"];
          for (var f = 0; f < fields.length; f++) {
            var field = fields[f];
            if (field === "cargo") {
              continue;
            }
            if (field === "trailed" && !queueItem.syncTrailed) {
              continue;
            }

            var val = resolveSyncFieldValue_(attrs, field, true);
            if (val != null && val !== "") {
              content.applyAttributeFormAction_(modal, { field: field, value: val, applyAll: false });
            }
          }

          waitForCondition_(function() {
            return findSubmitBtn_(modal);
          }, { docs: docs, timeoutMs: 400, pollMs: 16 }, function(submitBtn) {
            if (!submitBtn) {
              callback();
              return;
            }

            content.fireElementClick(submitBtn);

            waitForCondition_(function() {
              return !findActiveModal_(docs);
            }, { docs: docs, timeoutMs: 600, pollMs: 16 }, function() {
              callback();
            });
          });
        });
      });
    });
  }

  function rejectSingleRelation(item, callback) {
    var fromId = item.from.id;
    var fromFrames = [];
    var cache = R.getShapesCache();
    var mapping = R.getVehicleIdMapping();
    var fromUuid = mapping.numToUuid[fromId] || fromId;
    var fromObj = cache[fromUuid] || cache[fromId];
    if (fromObj && fromObj.frames && Object.keys(fromObj.frames).length > 0) {
      fromFrames = Object.keys(fromObj.frames).map(Number).sort(function(a,b) { return a - b; });
    } else {
      fromFrames = R.lastScannedFramesMap[fromId] || [];
    }

    var lowestFrame = fromFrames.length > 0 ? fromFrames[0] : 1;
    console.log("[Frame Checker Reject] rejectSingleRelation bắt đầu cho Đầu xe ID:", fromId, "| Frame đầu tiên:", lowestFrame);

    function safeCallback() {
      R.unblockAllSelectionChanges();
      callback();
    }

    function clickElement(el) {
      if (!el) return;
      try {
        if (typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      } catch(e) {}
      
      try {
        if (typeof el.focus === "function") el.focus();
      } catch(e) {}
      var view = el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : window;
      try {
        var mdown = new view.MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
          view: view,
          button: 0,
          buttons: 1,
          which: 1
        });
        el.dispatchEvent(mdown);
      } catch(e) {}

      try {
        var mup = new view.MouseEvent("mouseup", {
          bubbles: true,
          cancelable: true,
          view: view,
          button: 0,
          buttons: 1,
          which: 1
        });
        el.dispatchEvent(mup);
      } catch(e) {}

      try {
        if (typeof el.click === "function") {
          el.click();
        } else {
          var clk = new view.MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: view,
            button: 0,
            buttons: 1,
            which: 1
          });
          el.dispatchEvent(clk);
        }
      } catch(e) {}
      try {
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
        if (window.top && (window.top.scrollY !== 0 || window.top.scrollX !== 0)) {
          window.top.scrollTo(0, 0);
        }
      } catch (eScroll) {}
    }

    R.changePlayheadFrame(lowestFrame, function() {
      content.selectVehicleOnPage(fromId);
      console.log("[Frame Checker Reject] Đã chuyển playhead đến frame:", lowestFrame, "và chọn Xe ID:", fromId);

      setTimeout(function() {
        var docs = content.getAccessibleDocs();
        var targetDoc = null;
        for (var d = 0; d < docs.length; d++) {
          if (docs[d].querySelector(".easy-form") || docs[d].querySelector(".b-Sidebar")) {
            targetDoc = docs[d];
            break;
          }
        }
        if (!targetDoc) targetDoc = document;

        // Block selection change before focusing and clicking on dropdown inputs
        R.blockAllSelectionChanges();

        console.log("[Frame Checker Reject] Chuẩn bị nhấn phím tắt '`'...");
        R.pressBacktick(targetDoc);

        var attempts = 0;
        function waitForPopup() {
          var form = null;
          var activeDoc = null;
          for (var i = 0; i < docs.length; i++) {
            var f = docs[i].querySelector("form.easy-form.review-form") || docs[i].querySelector(".review-form");
            if (f) {
              form = f;
              activeDoc = docs[i];
              break;
            }
          }

          if (form && activeDoc) {
            console.log("[Frame Checker Reject] Đã tìm thấy popup Review! Đang click Reject...");
            var rejectRadio = form.querySelector("input.ant-radio-input[value='reject']");
            if (rejectRadio) {
              var radioWrapper = rejectRadio.closest("label") || rejectRadio;
              clickElement(radioWrapper);
            }

            var targetIssueTypes = R.getIssueTypesForMismatch(item, R.lastScannedFramesMap);
            var selectSelector = form.querySelector(".ant-select-selector") || form.querySelector(".ant-select") || form.querySelector("#type");
            if (selectSelector) {
              // Click vào thẻ input bên trong hoặc chính selector để mở dropdown
              var innerInput = selectSelector.querySelector("input") || selectSelector;
              clickElement(innerInput);
            }

            if (selectSelector && targetIssueTypes.length > 0) {
              var currentTypeIdx = 0;
              function clickNextType() {
                if (currentTypeIdx >= targetIssueTypes.length) {
                  setTimeout(fillCommentAndSubmit, 150);
                  return;
                }

                var targetIssueType = targetIssueTypes[currentTypeIdx];
                console.log("[Frame Checker Reject] Đang chọn lỗi:", targetIssueType, "| (" + (currentTypeIdx + 1) + "/" + targetIssueTypes.length + ")");
                
                var dropdownAttempts = 0;
                function waitForDropdown() {
                  // Find virtual list holder or dropdown container to scroll if needed
                  var holder = null;
                  for (var d = 0; d < docs.length; d++) {
                    var h = docs[d].querySelector(".rc-virtual-list-holder") || docs[d].querySelector(".ant-select-dropdown");
                    if (h) {
                      holder = h;
                      break;
                    }
                  }

                  var matchingOption = null;
                  for (var d = 0; d < docs.length; d++) {
                    var options = docs[d].querySelectorAll(".ant-select-dropdown .ant-select-item-option, .ant-select-item-option, [role='option']");
                    for (var o = 0; o < options.length; o++) {
                      var optText = String(options[o].textContent || "").trim();
                      if (optText.indexOf(targetIssueType) !== -1 || targetIssueType.indexOf(optText) !== -1) {
                        matchingOption = options[o];
                        break;
                      }
                    }
                    if (matchingOption) break;
                  }

                  if (matchingOption) {
                    console.log("[Frame Checker Reject] Đã tìm thấy và click tùy chọn lỗi trong dropdown:", targetIssueType);
                    clickElement(matchingOption);
                    currentTypeIdx++;
                    setTimeout(clickNextType, 150);
                  } else if (holder && dropdownAttempts < 35) {
                    // Scroll down to load more virtual items
                    holder.scrollTop += 60;
                    dropdownAttempts++;
                    setTimeout(waitForDropdown, 60);
                  } else if (dropdownAttempts < 35) {
                    dropdownAttempts++;
                    setTimeout(waitForDropdown, 60);
                  } else {
                    // Fallback: Nếu không tìm thấy targetIssueType sau 35 attempts, tự click chọn tùy chọn đầu tiên có trong dropdown
                    var fallbackOption = null;
                    for (var d = 0; d < docs.length; d++) {
                      var options = docs[d].querySelectorAll(".ant-select-dropdown .ant-select-item-option, .ant-select-item-option, [role='option']");
                      if (options.length > 0) {
                        fallbackOption = options[0];
                        break;
                      }
                    }
                    if (fallbackOption) {
                      console.log("[Frame Checker Reject] Không tìm thấy '" + targetIssueType + "', tự động click tùy chọn đầu tiên làm fallback:", fallbackOption.textContent);
                      clickElement(fallbackOption);
                    } else {
                      console.warn("[Frame Checker Reject] Dropdown hoàn toàn trống!");
                    }
                    currentTypeIdx++;
                    clickNextType();
                  }
                }
                waitForDropdown();
              }
              setTimeout(clickNextType, 100);
            } else {
              fillCommentAndSubmit();
            }

            function fillCommentAndSubmit() {
              var fromFrames = R.lastScannedFramesMap[item.from.id] || [];
              var toFrames = R.lastScannedFramesMap[item.to.id] || [];
              var fromOnly = fromFrames.filter(function(x) { return toFrames.indexOf(x) === -1; });
              var toOnly = toFrames.filter(function(x) { return fromFrames.indexOf(x) === -1; });
              var allMismatches = fromOnly.concat(toOnly).sort(function(a, b) { return a - b; });

              var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
              var attrComp = R.checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);

              var commentLines = [];

              // 1. Thêm thông tin lệch frame (nếu có)
              if (allMismatches.length > 0) {
                commentLines.push(logic.buildRelationMismatchMessage(item.from.id, item.to.id, allMismatches));
              }

              // 2. Thêm thông tin lệch thuộc tính (nếu có)
              if (!attrComp.compatible) {
                var lastReason = null;
                var groupStart = null;
                var groupEnd = null;
                for (var ri = 0; ri < attrComp.reasons.length; ri++) {
                  var reason = attrComp.reasons[ri];
                  var colonIdx = reason.indexOf(": ");
                  var frameNum2 = reason.substring(0, colonIdx);
                  var reasonBody = colonIdx >= 0 ? reason.substring(colonIdx + 2) : reason;
                  if (reasonBody === lastReason) {
                    groupEnd = frameNum2;
                  } else {
                    if (lastReason !== null) {
                      commentLines.push(groupStart + (groupEnd !== groupStart ? " – " + groupEnd : "") + ": " + lastReason);
                    }
                    lastReason = reasonBody;
                    groupStart = frameNum2;
                    groupEnd = frameNum2;
                  }
                }
                if (lastReason !== null) {
                  commentLines.push(groupStart + (groupEnd !== groupStart ? " – " + groupEnd : "") + ": " + lastReason);
                }
              }

              var finalMsg = commentLines.join("\n");

              var commentBox = form.querySelector(".easyform-input[contenteditable='true']") || form.querySelector("textarea") || form.querySelector("input[type='text']");
              if (commentBox) {
                var isEditable = commentBox.getAttribute("contenteditable") === "true";
                if (isEditable) {
                  commentBox.innerHTML = finalMsg.replace(/\n/g, "<br/>");
                } else if (commentBox.tagName === "INPUT" || commentBox.tagName === "TEXTAREA") {
                  commentBox.value = finalMsg;
                } else {
                  commentBox.textContent = finalMsg;
                }
                try {
                  var view = commentBox.ownerDocument && commentBox.ownerDocument.defaultView ? commentBox.ownerDocument.defaultView : window;
                  commentBox.dispatchEvent(new view.Event("input", { bubbles: true }));
                  commentBox.dispatchEvent(new view.Event("change", { bubbles: true }));
                  if (isEditable) {
                    // Thêm blur và focus để React cập nhật editor state trong các rich text box
                    commentBox.dispatchEvent(new view.FocusEvent("focus", { bubbles: true }));
                    commentBox.dispatchEvent(new view.FocusEvent("blur", { bubbles: true }));
                  }
                } catch (e) {}
              }

              console.log("[Frame Checker Reject] Ghi comment:", finalMsg, "| Đang bấm Save...");

              var saveBtn = null;
              var container = form.closest(".react-draggable") || form.closest(".modal") || form.parentNode || form;
              var buttons = container.querySelectorAll("button");
              for (var b = 0; b < buttons.length; b++) {
                var btnText = String(buttons[b].textContent || "").trim();
                if (btnText === "Save" || btnText.indexOf("Save") !== -1) {
                  saveBtn = buttons[b];
                  break;
                }
              }
              if (!saveBtn) {
                saveBtn = container.querySelector("button[type='submit']") || container.querySelector("button.ant-btn-primary");
              }

              if (saveBtn) {
                clickElement(saveBtn);
                console.log("[Frame Checker Reject] Đã click Save thành công cho Xe ID:", fromId);
              } else {
                console.error("[Frame Checker Reject] Không tìm thấy nút Save!");
              }
              setTimeout(safeCallback, 100);
            }
          } else if (attempts < 30) {
            attempts++;
            setTimeout(waitForPopup, 50);
          } else {
            console.warn("[Frame Checker Reject] Chờ popup quá 1.5s không xuất hiện, bỏ qua Xe ID:", fromId);
            safeCallback();
          }
        }
        waitForPopup();
      }, 50);
    });
  }

  function handleSyncAllAttributes() {
    var hasChecked = false;
    for (var k in R.selectedRelationKeys) {
      if (R.selectedRelationKeys[k]) {
        hasChecked = true;
        break;
      }
    }
    if (!hasChecked) {
      alert("Vui lòng chọn ít nhất một liên kết bị lệch để tự động sửa!");
      return;
    }

    var queue = [];
    for (var i = 0; i < R.lastScannedRelationItems.length; i++) {
      var item = R.lastScannedRelationItems[i];
      var relKey = item.from.id + "_" + item.to.id;
      if (!R.selectedRelationKeys[relKey]) {
        continue;
      }

      var fromFrames = R.lastScannedFramesMap[item.from.id] || [];
      var toFrames = R.lastScannedFramesMap[item.to.id] || [];
      
      var commonFrames = fromFrames.filter(function(x) { return toFrames.indexOf(x) !== -1; });
      var attrComp = R.checkRelationAttributesCompatibility(item.from.id, item.to.id, commonFrames);
      
      var trailedSynced = false;
      for (var a = 0; a < attrComp.mismatchedFrames.length; a++) {
        var frame = attrComp.mismatchedFrames[a];
        var fields = attrComp.mismatchedFieldsMap ? (attrComp.mismatchedFieldsMap[frame] || []) : [];
        var hasOtherMismatches = fields.some(function(fd) { return fd !== "trailed"; });

        if (fields.indexOf("trailed") !== -1) {
          if (!trailedSynced) {
            queue.push({ item: item, frame: frame, syncTrailed: true });
            trailedSynced = true;
          } else {
            // Trailed is already synced with applyAll: true for this relation!
            // We only need to queue this frame if it has OTHER mismatches.
            if (hasOtherMismatches) {
              queue.push({ item: item, frame: frame, syncTrailed: false });
            }
          }
        } else {
          queue.push({ item: item, frame: frame, syncTrailed: false });
        }
      }
    }

    if (queue.length === 0) {
      alert("Các liên kết được chọn không có lệch thuộc tính cần sửa!");
      return;
    }

    R.showProgressOverlay("Đang sửa thuộc tính tất cả xe bị lệch (Tổng cộng " + queue.length + " lượt)...");

    runSequentialQueue(queue, syncSingleRelationAttributes, function() {
      R.hideProgressOverlay();
      R.closeRelationCheckerPopup();
      alert("🎉 Đã Auto Fix thành công cho tất cả các frame bị lệch!\n\n👉 Vui lòng bấm nút LƯU 💾 trên công cụ 2-3 lần để Server ghi nhận, sau đó bấm PageUp -> '🔄 Quét lại' để cập nhật kết quả mới nhất.");
    });
  }

  function handleRejectAll() {
    var mismatchedItems = [];
    var seenHeadIds = {};
    for (var i = 0; i < R.lastScannedRelationItems.length; i++) {
      var item = R.lastScannedRelationItems[i];
      if (R.isRelationMismatched(item, R.lastScannedFramesMap)) {
        var headId = item.from.id;
        if (!seenHeadIds[headId]) {
          seenHeadIds[headId] = true;
          mismatchedItems.push(item);
        }
      }
    }

    if (mismatchedItems.length === 0) {
      alert("Không có liên kết nào bị lệch cần đánh lỗi!");
      return;
    }

    console.log("[Frame Checker Reject] Bắt đầu đánh lỗi tự động cho " + mismatchedItems.length + " xe bị lệch...");
    R.showProgressOverlay("Đang đánh lỗi tất cả xe bị lệch...");

    runSequentialQueue(mismatchedItems, rejectSingleRelation, function() {
      console.log("[Frame Checker Reject] Hoàn thành toàn bộ tiến trình đánh lỗi!");
      R.hideProgressOverlay();
      alert("Đã hoàn thành đánh lỗi cho tất cả xe bị lệch!");
      R.openRelationCheckerPopup();
    });
  }

  // Get shapes cache from memory or localStorage (no spam logging)
  function openAttributesForVehicle(vehicleId) {
    content.selectVehicleOnPage(vehicleId);
    setTimeout(function() {
      var docs = content.getAccessibleDocs();
      for (var i = 0; i < docs.length; i++) {
        R.ensureObjectTabActive(docs[i]);
      }
      setTimeout(function() {
        var foundOpen = null;
        for (var i = 0; i < docs.length; i++) {
          var found = content.findObject3dInfo(docs[i]);
          if (found && found.open) {
            content.fireElementClick(found.open);
            foundOpen = found.open;
            break;
          }
        }
        if (foundOpen) {
          // Auto fill attributes based on connected counterpart
          waitAndAutoFillAttributes(vehicleId);
        }
      }, 100);
    }, 150);
  }

  function waitAndAutoFillAttributes(targetVehicleId) {
    var docs = content.getAccessibleDocs();
    var relationListEl = null;
    for (var i = 0; i < docs.length; i++) {
      var list = docs[i].querySelector(".relationship-list");
      if (list) {
        relationListEl = list;
        break;
      }
    }

    var connectedVehicleId = null;
    var isTargetHead = false;

    if (relationListEl) {
      var items = relationListEl.querySelectorAll(".relationship-item");
      for (var j = 0; j < items.length; j++) {
        var p = R.parseRelationItemEl(items[j], docs);
        if (p) {
          if (p.from.id === targetVehicleId) {
            connectedVehicleId = p.to.id;
            isTargetHead = true;
            break;
          } else if (p.to.id === targetVehicleId) {
            connectedVehicleId = p.from.id;
            isTargetHead = false;
            break;
          }
        }
      }
    }

    if (!connectedVehicleId) return;

    var playheadFrame = null;
    for (var d = 0; d < docs.length; d++) {
      var ph = logic.getTimelinePlayheadFrameIndex(docs[d]);
      if (ph != null) {
        playheadFrame = ph;
        break;
      }
    }
    if (playheadFrame == null) return;

    var cache = R.getShapesCache();
    var mapping = R.getVehicleIdMapping();
    var connUuid = mapping.numToUuid[connectedVehicleId] || connectedVehicleId;
    var connObj = cache[connUuid] || cache[connectedVehicleId];
    if (!connObj || !connObj.frames) return;
    var attrs = connObj.frames[playheadFrame];
    if (!attrs) return;

    var attempts = 0;
    function pollModalAndApply() {
      var modal = null;
      for (var docIdx = 0; docIdx < docs.length; docIdx++) {
        var m = content.findAutoValidModal(docs[docIdx]);
        if (m) {
          modal = m;
          break;
        }
      }

      if (modal) {
        var fields = ["valid", "occlusion", "motion", "cipo", "city", "cargo", "trailed", "jira"];
        for (var f = 0; f < fields.length; f++) {
          var field = fields[f];
          // Skip cargo attributes for Tractor Head target
          if (field === "cargo" && isTargetHead) {
            continue;
          }
          var val = resolveSyncFieldValue_(attrs, field, isTargetHead);

          if (val != null && val !== "") {
            content.applyAttributeFormAction_(modal, { field: field, value: val });
          }
        }
      } else if (attempts < 30) {
        attempts++;
        setTimeout(pollModalAndApply, 50);
      }
    }

    setTimeout(pollModalAndApply, 50);
  }

  function reportErrorForVehicle(vehicleId, errorMsg) {
    content.selectVehicleOnPage(vehicleId);
    setTimeout(function() {
      var docs = content.getAccessibleDocs();
      var form = null;
      for (var i = 0; i < docs.length; i++) {
        var f = docs[i].querySelector("form.easy-form.review-form") || docs[i].querySelector(".review-form");
        if (f) {
          form = f;
          break;
        }
      }

      if (form) {
        var rejectRadio = form.querySelector("input.ant-radio-input[value='reject']");
        if (rejectRadio) {
          var radioWrapper = rejectRadio.closest("label") || rejectRadio;
          content.fireElementClick(radioWrapper);
        }

        var commentBox = form.querySelector(".easyform-input[contenteditable='true']") || form.querySelector("textarea") || form.querySelector("input[type='text']");
        if (commentBox) {
          var finalMsg = "[Lỗi Liên kết] " + errorMsg;
          if (commentBox.tagName === "INPUT" || commentBox.tagName === "TEXTAREA") {
            commentBox.value = finalMsg;
          } else {
            commentBox.textContent = finalMsg;
          }
          try {
            var view = commentBox.ownerDocument && commentBox.ownerDocument.defaultView ? commentBox.ownerDocument.defaultView : window;
            commentBox.dispatchEvent(new view.Event("input", { bubbles: true }));
          } catch (e) {}
        }

        try {
          form.scrollIntoView({ block: "nearest", inline: "nearest" });
        } catch (eScroll) {}
        try {
          if (window.scrollY !== 0 || window.scrollX !== 0) {
            window.scrollTo(0, 0);
          }
          if (window.top && (window.top.scrollY !== 0 || window.top.scrollX !== 0)) {
            window.top.scrollTo(0, 0);
          }
        } catch (eScroll) {}
      } else {
        alert("Đã chọn xe ID " + vehicleId + ".\nVui lòng mở Bảng Đánh giá (Review/Audit) để đánh lỗi:\n\n" + errorMsg);
      }
    }, 150);
  }


  R.runSequentialQueue = runSequentialQueue;
  R.syncSingleRelationAttributes = syncSingleRelationAttributes;
  R.rejectSingleRelation = rejectSingleRelation;
  R.handleSyncAllAttributes = handleSyncAllAttributes;
  R.handleRejectAll = handleRejectAll;
  R.openAttributesForVehicle = openAttributesForVehicle;
  R.waitAndAutoFillAttributes = waitAndAutoFillAttributes;
  R.reportErrorForVehicle = reportErrorForVehicle;
})();
