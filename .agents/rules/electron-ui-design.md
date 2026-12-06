---
trigger: always_on
---
# Rule: Chuẩn Giao Diện (UI/UX) Electron Đồng Bộ Dự Án

Mọi giao diện tự thiết kế trong Electron (`toolbar`, `welcome`, `sidepanel`, `license-gate`, `update-modal`, `submit-guard`) phải đồng bộ 100% với hệ màu & phong cách sáng Glassmorphism của **Labeling Helper**:

## 1. Bảng màu & Typography chuẩn
- **Nền chính**: `#f4f8ff` (kết hợp radial gradient nhẹ `#38bdf8` 18% và `#4f46e5` 14%).
- **Bề mặt thẻ (Card / Toolbar)**: `#ffffff` hoặc `rgba(255, 255, 255, 0.92)` với viền `1px solid #dbeafe` / `#e2e8f0`.
- **Màu nhấn chính**: Gradient `linear-gradient(135deg, #0284c7, #4f46e5)` (Sky Blue → Indigo).
- **Chữ**: `#0f172a` (tiêu đề), `#475569` (mô tả phụ).
- **Trạng thái**: Xanh ngọc `#10b981` (hợp lệ/kết nối), Đỏ `#ef4444` (lỗi/khóa), Vàng hổ phách `#f59e0b` (cảnh báo/chờ).
- **Font**: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.

## 2. Trải nghiệm người dùng (UX) mượt mà
- **Màn hình khởi động**: Luôn có nút **Đăng nhập Xiaomi** rõ ràng ở thanh trên cùng + thẻ chào ở giữa, đồng thời hiển thị trạng thái **Bản quyền** và **Phiên bản** gọn gàng.
- **Tránh giật layout**: Khi tải dữ liệu API (Neon DB / Xiaomi), nút bấm phải có trạng thái loading + disable chống bấm đúp, bảng dữ liệu dùng shimmer/skeleton nhẹ.
- **Tiếng Việt tự nhiên**: Toàn bộ nhãn, tooltip, thông báo toast, cảnh báo lỗi đều dùng tiếng Việt ngắn gọn, dễ hiểu cho nhân viên vận hành.
