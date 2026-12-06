globalThis.FrameMessages={
 error(error){
  const text=String(error?.message||error||'');
  if(/dừng|hủy|Abort/i.test(text))return 'Đã dừng. Các kết quả đã lưu được giữ nguyên.';
  if(/Record.*đổi|số liệu.*đổi|Job.*đổi/i.test(text))return 'Bạn đã chuyển sang số liệu khác. Bấm Lấy danh sách vật thể để cập nhật.';
  if(/Tab.*đổi|tab.*đổi/i.test(text))return 'Mở lại trang làm việc của số liệu này rồi thử lại.';
  if(/không khớp|thiếu.*thuộc tính|mâu thuẫn|trùng.*frame|lặp frame/i.test(text))return 'Dữ liệu chưa đầy đủ hoặc chưa khớp số liệu đang mở. Kiểm tra và lưu trên công cụ, rồi lấy danh sách lại. Kết quả cũ vẫn được giữ.';
  if(/phiên|HTTP 40[13]/i.test(text))return 'Phiên làm việc đã hết hạn. Đăng nhập lại công cụ rồi thử lại.';
  if(/Nhập Jobname/i.test(text))return 'Nhập tên công việc trước khi lấy danh sách.';
  if(/Record ID|recordId|duy nhất Record/i.test(text))return 'Chưa nhận ra số liệu đang mở. Mở đúng trang làm việc rồi lấy danh sách lại.';
  if(/file Response|Response đúng|đúng file|JSON|Unexpected token/i.test(text))return 'Tệp chưa đúng định dạng hoặc không thuộc số liệu đang mở. Chọn lại tệp dữ liệu phù hợp.';
  if(/API|request|resultUrl|bộ bắt|nguồn|fetch|Failed to fetch|response/i.test(text))return 'Chưa lấy được dữ liệu để tính. Hãy lưu công việc trên công cụ rồi thử lại. Nếu vẫn chưa được, mở Tùy chọn → Mở tệp dữ liệu. Lựa chọn và kết quả cũ vẫn được giữ.';
  if(/frame|isEmpty|occlusion|valid=|prev_label|debugger|chrome|Extension|Cannot/i.test(text))return 'Chưa đọc được đầy đủ dữ liệu. Kiểm tra trang làm việc rồi thử lại. Kết quả cũ vẫn được giữ.';
  return text.replace(/Record/g,'Số liệu').replace(/Jobname/g,'tên công việc').replace(/ID/g,'ID');
 }
};
