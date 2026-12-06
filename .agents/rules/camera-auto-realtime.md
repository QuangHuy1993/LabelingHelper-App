---
trigger: always_on
---
# Rule: Camera Auto Realtime & Cửa Sổ Màn Phụ (`LabelingHelper-App`)

Khi phát triển hoặc bảo trì tính năng **Camera Auto Realtime** trong `LabelingHelper-App`, bắt buộc tuân thủ kiến trúc tối ưu sau:

## 1. Dữ liệu 3D & Trạng thái Realtime (Không phụ thuộc `get_result` tĩnh)
- **Nguồn 3D sống**: Đọc trực tiếp từ `window.lidarInstances.instancesTree[objectId].cubes[frame]` và Redux `store.getState().lidar` (`selectedCube`, `currentFrame`) trong MAIN world (`src/extension/js/content/main-world-camera-bridge.js`).
- **Tạo xe mới / sửa box trên frame mới**: Hễ `instancesTree` có cube ở frame hiện tại (kể cả ID số hoặc ID chuỗi/UUID chưa lưu) là chiếu 3D → 2D ngay lập tức, không đợi `/lidar/get_result`.
- **Event-driven + Hook**: Dùng `store.subscribe()` + hook `lidarInstances.updateCube` (kèm throttle `requestAnimationFrame` / ~32ms) thay cho polling DOM chậm.
- **Không dùng `chrome.storage.local` để truyền JSON lớn**: Chỉ gửi snapshot nhẹ qua Electron IPC (`camera:state` / `camera:meta`) từ `webView` → `main` → `cameraWindow`.

## 2. Tải ảnh theo Frame hiện tại & Siêu tối ưu tốc độ
- **On-demand theo frame**: Chỉ tải ảnh của `currentFrame` (ưu tiên 2 camera tốt nhất ở chế độ mặc định, hoặc 7 camera ở chế độ 7 cam).
- **AbortController + Generation Token**: Khi người dùng lướt frame liên tục, hủy (`abort()`) toàn bộ fetch ảnh của các frame trung gian để dồn băng thông cho frame đang dừng.
- **LRU ImageBitmap Cache**: Giải mã ảnh bằng `fetch()` + `createImageBitmap(blob)` ngoài main thread, cache LRU (tối đa ~28–36 bitmap gần nhất) để chuyển qua lại giữa các frame hoặc đổi xe trong cùng frame hiển thị ngay 0ms.
- **Preload thông minh**: Sau khi frame hiện tại vẽ xong, preload nhẹ `frame + 1` và `frame - 1` cho các camera đang chọn.

## 3. Cửa sổ tách rời cho Màn hình phụ
- Cửa sổ Camera (`src/renderer/camera-viewer.html`) là một `BrowserWindow` độc lập (không khóa vào `mainWindow`), dùng chung `partition` với `ctx.webView` để giữ nguyên cookie/phiên đăng nhập (kể cả chế độ Ẩn danh).
- Lưu `bounds` (vị trí & kích thước) để tự mở lại đúng trên màn hình phụ ở lần sau.

## 4. Kiểm thử bắt buộc trước khi bàn giao
- Chạy `npm test` (kiểm tra logic chiếu 3D → 2D `kannala-brandt` / pinhole, `corners`, chọn 2 camera tốt nhất, LRU cache eviction, xử lý ID số & UUID, frame mới tạo xe).
- Chạy `npm run check` (kiểm tra cú pháp toàn bộ file main/preload/renderer/core).
- Chưa tăng version / chưa chạy `build:all` hoặc release trừ khi người dùng yêu cầu phát hành bản mới.
