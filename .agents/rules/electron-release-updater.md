---
trigger: always_on
---
# Rule: Đóng Gói macOS/Windows & Auto-Update Qua GitHub Releases

Khi cấu hình build và phát hành bản cài đặt Electron cho **macOS** và **Windows**:

## 1. Đóng gói (`electron-builder`)
- Đóng gói macOS ra `.dmg` + `.zip` (hỗ trợ `universal` hoặc `arm64` + `x64` tùy máy nhân viên; `zip` bắt buộc phải có để `electron-updater` tự cập nhật trên macOS).
- Đóng gói Windows ra bộ cài **NSIS** (`.exe` 1-click cài đặt, tự tạo shortcut Desktop & Start Menu).
- Bỏ `node_modules` thừa và `.agents` khỏi gói `asar` qua trường `files` trong `package.json` (`build.files`).

## 2. Tự động cập nhật (`electron-updater` + GitHub Releases)
- Dùng `electron-updater` kết nối `provider: "github"` trong cấu hình `publish`.
- Quy trình kiểm tra:
  - Khi app mở (sau ~3 giây) và định kỳ mỗi **30 phút** gọi `autoUpdater.checkForUpdates()`.
  - Không tự khởi động lại ngang khi nhân viên đang gán nhãn; tải bản mới ở nền (`autoDownload = true`), khi tải xong (`update-downloaded`) hiện thanh/popup thông báo nhẹ **"Đã có bản vá mới vX.Y — Khởi động lại để cập nhật"** để nhân viên bấm khi rảnh hoặc tự cài khi tắt app.
- Trước khi phát hành bản mới, luôn tăng `version` trong `package.json` theo SemVer (`1.0.0` → `1.0.1`).
