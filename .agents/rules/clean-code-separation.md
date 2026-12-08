---
trigger: always_on
---
# Rule: Clean Code & Tách Bạch HTML / CSS / JS Theo Module

Khi tạo mới hoặc chỉnh sửa giao diện web (`backend/public/*.html`, `src/renderer/*.html`, `Tool_DataLabel/*.html`), bắt buộc tuân thủ các nguyên tắc sau:

## 1. Tách bạch tuyệt đối HTML / CSS / JS
- **Không viết inline `<style>...</style>` hay inline `<script>...</script>` dài trong file `.html`** (ngoại trừ tag `<script>` / `<link>` nạp file ngoài).
- **HTML** (`*.html`): Chỉ chứa cấu trúc semantic DOM và thẻ `<link rel="stylesheet">` / `<script type="module">`.
- **CSS** (`assets/css/*.css` hoặc `css/*.css`): Tách riêng toàn bộ style, đặt tên class rõ ràng, không trộn style vào JS khi không cần thiết.
- **JS** (`assets/js/**/*.js` hoặc `js/**/*.js`): Chia thành các module nhỏ theo đúng chức năng, mỗi hàm ngắn gọn, đơn nhiệm, không trùng lặp logic.

## 2. Quy trình Refactor từng giai đoạn (An toàn, Không lỗi)
1. **Giai đoạn 1 — Tách CSS**: Đưa toàn bộ `<style>` ra file `.css` riêng, thay bằng `<link rel="stylesheet" />`.
2. **Giai đoạn 2 — Tách JS theo Module**: Tách từng khối logic sang các file `.js` riêng, nối với nhau qua `import`/`export` hoặc module pattern rõ ràng.
3. **Giai đoạn 3 — Kiểm tra bắt buộc**: Cập nhật `npm run check` (`node --check`) cho toàn bộ file `.js` mới và chạy `npm test && npm run check` đạt 100% trước khi bàn giao.
