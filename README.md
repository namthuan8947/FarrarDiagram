# Sơ Đồ Farrar (Farrar's Diagram)

Ứng dụng web vẽ tự động **Sơ đồ Farrar** bằng đồ họa vector SVG theo thời gian thực từ các thông số khám động học hàm dưới và khớp thái dương hàm (TMJ) trong chuyên ngành Răng Hàm Mặt.

## Tính năng chính

- **Quy ước tọa độ trực diện chuẩn lâm sàng**:
  - Góc nhìn người khám đối diện trực tiếp bệnh nhân.
  - Phía **bên trái** sơ đồ biểu diễn vận động sang **Bên Phải của bệnh nhân (P)**.
  - Phía **bên phải** sơ đồ biểu diễn vận động sang **Bên Trái của bệnh nhân (T)**.
  - Tất cả thông số tính bằng **milimet (mm)** và tự động quy đổi sang pixel theo tỷ lệ đồng nhất `1:1` (không biến dạng trục).
- **Biên độ vận động tối đa**:
  - Đưa hàm sang Phải `(P)` (mũi tên xanh lá).
  - Đưa hàm sang Trái `(T)` (mũi tên hồng).
  - Há miệng tối đa + tùy chọn Độ cắn phủ `(Overbite)` hiển thị dạng `40(+2) mm`.
- **Quỹ đạo Thì Há (xanh dương) & Thì Ngậm (cam)**:
  - Mặc định vẽ đường thẳng từ `O` đến điểm há tối đa và ngược lại.
  - Hỗ trợ thêm/xóa nhiều điểm **Ziczag** liên tiếp với hướng lệch (`Sang Phải` / `Sang Trái`), biên độ từ `O` (mm), và độ lệch ngang (mặc định `3 mm`).
  - Cảnh báo validation tự động nếu biên độ điểm ziczag vượt quá biên độ há tối đa hoặc nhỏ hơn điểm trước đó.
  - Tùy chọn **Lặp lại đường đi của Thì Há** cho Thì Ngậm (tự động vẽ ngược lại đúng quỹ đạo thì há về điểm `O`).
- **Xuất ảnh & Tùy chọn hiển thị**:
  - Bật/tắt lưới chia `mm` và nhãn tọa độ điểm ziczag.
  - Tải xuống **PNG độ phân giải cao (3x)**, **SVG vector**, hoặc **Sao chép ảnh** trực tiếp vào clipboard.

## Cách sử dụng

Mở trực tiếp file `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox, Safari) hoặc triển khai trực tiếp lên GitHub Pages.
