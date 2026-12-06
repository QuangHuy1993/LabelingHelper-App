---
trigger: always_on
---
# Rule: Kiến Trúc, Cấu Trúc Thư Mục & Clean Code Electron

Khi phát triển hoặc sửa code trong dự án **Labeling Helper Desktop** (`LabelingHelper-App`), luôn tuân thủ nghiêm ngặt các quy tắc sau:

## 1. Cấu trúc thư mục chuẩn
```text
LabelingHelper-App/
├── .agents/rules/          # Rules bắt buộc của Antigravity
├── build/                  # Icon (.icns, .ico), entitlements macOS
├── src/
│   ├── main/               # Main process (Node.js): cửa sổ, WebContentsView, IPC, auto-updater, license, machine-id
│   │   ├── index.js        # Entry point gọn nhẹ, chỉ khởi tạo app & gọi các module
│   │   ├── window.js       # Quản lý BaseWindow, WebContentsView & layout chia khung
│   │   ├── ipc/            # Mỗi nhóm nghiệp vụ 1 file (license.ipc.js, app.ipc.js, updater.ipc.js)
│   │   └── services/       # Logic thuần (machine-id.service.js, updater.service.js, license.service.js)
│   ├── preload/            # Cầu nối an toàn contextBridge (1 file cho mỗi view: toolbar.js, sidepanel.js, xiaomi.js)
│   ├── renderer/           # Giao diện HTML/CSS/JS thuần UI (toolbar/, welcome/, sidepanel/)
│   └── shared/             # Hằng số, tên IPC channels, validator dùng chung giữa main/preload/renderer
├── tests/                  # Unit tests (node --test) cho services & shared helpers
└── package.json
```

## 2. Quy tắc đặt tên (Naming Conventions)
- **File & Thư mục**: dùng `kebab-case` (ví dụ `machine-id.service.js`, `license.ipc.js`, `sidepanel-shell.html`).
- **Kênh IPC (`ipcMain` / `ipcRenderer`)**: luôn đặt theo mẫu `domain:action` (ví dụ `app:open-xiaomi`, `app:toggle-sidepanel`, `license:activate`, `updater:check`). Khai báo tập trung trong `src/shared/ipc-channels.js`, không viết chuỗi cứng rải rác.
- **Hàm & Biến**: `camelCase` cho biến/hàm, `UPPER_SNAKE_CASE` cho hằng số cấu hình, `PascalCase` cho class.

## 3. Bảo mật & Tách lớp Electron
- **Bắt buộc** bật `contextIsolation: true`, `nodeIntegration: false` cho mọi `BrowserWindow` và `WebContentsView`.
- **Không** gọi trực tiếp `ipcRenderer` trong renderer; luôn expose API tối giản qua `contextBridge.exposeInMainWorld(...)` trong `src/preload/`.
- Luôn dùng `BaseWindow` + `WebContentsView` (API hiện đại của Electron 30+, không dùng `BrowserView` đã deprecated).
- Phiên đăng nhập trang Xiaomi luôn dùng `partition: "persist:xiaomi"` để giữ cookie lâu dài giữa các lần mở app.

## 4. Clean Code & Chất lượng
- Giữ `src/main/index.js` dưới 100 dòng; tách logic cửa sổ, IPC, license, updater ra từng module đơn nhiệm.
- Không lặp lại logic (DRY); mọi lỗi async/IPC đều phải có `try/catch` trả về `{ ok: false, message }` rõ ràng bằng tiếng Việt.
- Khi chạy test local bằng terminal từ IDE Electron (như Antigravity), luôn `unset ELECTRON_RUN_AS_NODE` trước khi chạy `electron .`.
