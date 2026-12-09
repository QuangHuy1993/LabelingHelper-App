---
trigger: always_on
---
# Rule: Quy Trình Tự Động Build & Phát Hành Toàn Bộ (App Desktop + Extension .zip + Web)

Khi người dùng yêu cầu **"phát hành bản mới"**, **"build và đẩy lên hết"**, hoặc **"fix lỗi rồi release"**, thực hiện **tự động đầy đủ** các bước sau mà không cần hỏi lại:

## Bước 1: Đồng bộ & Build Extension Chrome (`.zip`) tại `Tool_DataLabel/`
1. Nếu có sửa code chung (`js/`, `css/`, `sidepanel.html`), sửa ở `Tool_DataLabel/` trước và chạy:
   ```bash
   npm test && npm run build
   ```
   (Phải đạt 100% test pass).
2. Đồng bộ sang `LabelingHelper-App/src/extension/` (chú ý giữ `<script src="../renderer/chrome-shim.js"></script>` và `value="https://be-labeling.vercel.app"` trong `LabelingHelper-App/src/extension/sidepanel.html`).
3. Copy `Tool_DataLabel/release/labeling-helper-extension.zip` sang `backend/public/downloads/labeling-helper-extension.zip`.

## Bước 2: Tăng Version & Build App Desktop (`LabelingHelper-App/`)
1. Tăng `"version"` trong `LabelingHelper-App/package.json` theo SemVer (ví dụ `2.1.0` → `2.1.1`).
2. Chạy kiểm tra cú pháp & đóng gói cả macOS (Chip M `arm64` + `x64`) và Windows (`nsis`):
   ```bash
   npm --prefix "/Users/quanghuy/Desktop/Làm việc/CODE/DataLabel/LabelingHelper-App" run check
   unset ELECTRON_RUN_AS_NODE && npm --prefix "/Users/quanghuy/Desktop/Làm việc/CODE/DataLabel/LabelingHelper-App" run build:all
   ```

## Bước 3: Push Code & Tạo GitHub Release (`QuangHuy1993/LabelingHelper-App`)
1. Commit & push source code của `LabelingHelper-App` lên nhánh `main`:
   ```bash
   cd "/Users/quanghuy/Desktop/Làm việc/CODE/DataLabel/LabelingHelper-App"
   git add -A && git commit -m "chore(release): vX.Y.Z" && git push origin main
   ```
2. Tạo GitHub Release `vX.Y.Z` bằng `gh` CLI (kèm `latest-mac.yml`, `latest.yml`, `.blockmap`, `.dmg`, `.zip`, `.exe` — luôn dùng tên file có dấu gạch ngang `-` khớp chính xác với `url:` trong `latest.yml` / `latest-mac.yml`):
   ```bash
   gh release create vX.Y.Z \
     "dist-release/Labeling-Helper-X.Y.Z-arm64.dmg" \
     "dist-release/Labeling-Helper-X.Y.Z-arm64.dmg.blockmap" \
     "dist-release/Labeling-Helper-X.Y.Z-arm64-mac.zip" \
     "dist-release/Labeling-Helper-X.Y.Z-arm64-mac.zip.blockmap" \
     "dist-release/Labeling-Helper-Setup-X.Y.Z.exe" \
     "dist-release/Labeling-Helper-Setup-X.Y.Z.exe.blockmap" \
     "dist-release/latest-mac.yml" \
     "dist-release/latest.yml" \
     --title "Labeling Helper Desktop vX.Y.Z" \
     --notes "<Tóm tắt các lỗi đã fix & tính năng mới bằng tiếng Việt>"
   ```

## Bước 4: Cập Nhật Trang Chủ (`backend/`) & Push lên Vercel
1. Cập nhật link tải `Labeling.Helper-X.Y.Z-arm64.dmg` và `Labeling.Helper.Setup.X.Y.Z.exe` (và số phiên bản hiển thị nếu có) trong `backend/public/index.html`.
2. Chạy `npm --prefix "/Users/quanghuy/Desktop/Làm việc/CODE/DataLabel/backend" run check`.
3. Commit & push `backend` lên `origin main` (Vercel tự động deploy).

## Ghi chú
- Khi chạy test local từ IDE Electron, luôn `unset ELECTRON_RUN_AS_NODE` trước khi chạy `electron .` hoặc `electron-builder`.
- Không tự ý khởi động lại ngang khi nhân viên đang làm việc; `electron-updater` tự tải ngầm và hiện nút **"Có bản mới vX.Y.Z"** trên thanh công cụ để người dùng chủ động khởi động lại.

## Bảo vệ mã nguồn khi đóng gói (Obfuscate / Chống dịch ngược)
Khi cần chống giải nén `app.asar` để đọc/copy code:
1. **Không sửa trực tiếp vào `src/` gốc**: Build bản làm rối ra thư mục tạm (ví dụ `dist-src/`) bằng `javascript-obfuscator` (giống `Tool_DataLabel/scripts/build.mjs --obfuscate`) rồi trỏ `electron-builder` đóng gói từ thư mục tạm đó.
2. **Các lưu ý để không gây lỗi runtime**:
   - Giữ nguyên tên hàm/biến global mà Appen hoặc giao tiếp IPC/bridge phụ thuộc (`__FC_CORE_REL__`, `window.CameraProjection`, `window.electronAPI`, `ipcMain` channel names).
   - Tránh `selfDefending: true` hoặc `debugProtection: true` cho các script inject vào trang web Appen (`src/extension/js/content/main-world-*.js`) vì dễ làm chậm hoặc lỗi khi mở DevTools.
   - Bật `asar: true` (mặc định của `electron-builder`), và nếu dùng `bytenode` cho `src/main/` phải biên dịch đúng kiến trúc (`arm64` macOS và `x64` Windows) trên từng OS tương ứng.
3. **Kiểm tra bắt buộc trước khi phát hành**: Chạy bản đã obfuscate để test đủ 4 luồng (kích hoạt key, inject Appen `G`/`N`/`B`/`M`, Camera Realtime 2K/4K, và auto-updater) trước khi `gh release create`.
