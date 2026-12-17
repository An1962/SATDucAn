# Đặc tả Đối chiếu & Nâng cấp UX Admin (`ADMIN_UX_PARITY_SPEC.md`)

> Tài liệu này tổng hợp kết quả khảo sát **chế độ chỉ-đọc** trên giao diện quản trị cũ (`satfelis.admin.izteach.vn`, hoàn toàn không chứa PII), đối chiếu với `sat-ducan-lms` hiện tại (branch `lms-v1-baseline`), và đề xuất kế hoạch nâng cấp Admin giữ đúng thói quen thao tác quen tay nhưng mạnh hơn bản cũ.

---

## Phần 1: Bản đồ luồng thao tác Admin cũ

### 1.1. Luồng Tạo khóa học, Thêm chương/bài & Gắn giảng viên (`Nội dung học` → `/online`)
1. **Danh sách khóa học:** Có ô tìm kiếm tên khóa, nút chuyển chế độ **Lưới (Card) ↔ Bảng (List)**, nút `+ Tạo khoá học` (modal chỉ cần nhập 1 trường `Tên khoá học` rồi bấm `Tạo khoá học`).
2. **Chi tiết khóa học (`/online-course/<id>`):** Chia **4 Tab**: `Thông tin` · `Nội dung học` · `Kết quả` · `Tiến độ`.
   - **Gắn giảng viên (Tab `Thông tin`):** Chọn nhiều `Giảng viên chỉ định` qua combobox + bật/tắt `Công khai giảng viên chỉ định cho học viên`. Với BTVN có thêm `Phân công giảng viên chấm bài`.
   - **Quản lý Chương & Bài (Tab `Nội dung học`):**
     - **Cột trái (Curriculum Tree):** Accordion từng chương, bấm `Thêm chương mới` hoặc `+ Bài giảng` để thêm trực tiếp, có nút `Sao chép` và kéo-thả sắp xếp thứ tự.
     - **Cột phải (Editor Panel):** Chọn 1 trong 10 loại bài (`Video`, `PDF slide`, `Bài kiểm tra tự tạo / có sẵn`, `Bài tập về nhà`, `Nhúng`, ...); có công tắc `Lưu nháp / Đăng ngay`, `Hẹn giờ mở/đóng`, `Hẹn giờ công bố kết quả`, `Nội quy` (1 lần làm, ẩn điểm/đáp án, theo dõi rời bài).

### 1.2. Luồng Tạo & Quản lý Học viên (`/students` & `/detail-student/<id>`)
1. **Danh sách học viên (`/students`):**
   - Tab lọc trạng thái: `Tất cả` · `Chưa kích hoạt` · `Đang bị khoá`.
   - Thanh công cụ: Tìm theo tên/email, `Bộ lọc` chi tiết, menu `Nhập/xuất Excel`, nút `+ Thêm học viên`.
   - Bảng 8 cột: `Checkbox`, `Họ và tên`, `Email`, `Số điện thoại`, `Ngày tạo`, `Tự đăng ký`, `Trạng thái`, `Thao tác` (Chỉnh sửa, Khoá, Kích hoạt, Xoá).
2. **Chi tiết 1 học viên (`/detail-student/<id>`):** Chia **7 Tab**:
   - `Thông tin chung` (sửa thông tin, đổi mật khẩu, xem lịch sử thiết bị/IP đăng nhập + thu hồi phiên).
   - `Nhóm học viên` (thêm vào nhóm/lớp qua combobox 1 click).
   - `Khoá học sở hữu` (gán thẳng khóa học qua combobox `Chọn khoá học` + `Thêm`, không cần tạo mã kích hoạt).
   - `Báo cáo học tập` & `Xoá học viên`.

### 1.3. Luồng Giao đề, Cấu hình & Xem điểm Phòng thi (`Nội dung học` → Tab `Kết quả` & `Phòng thi`)
1. **Cấu hình bài kiểm tra:** Thời gian (`Không giới hạn` / `Giới hạn X phút`), thang điểm, lịch mở/công bố, và **7 tùy chọn Nội quy** (1 lần làm, ẩn đáp án, theo dõi rời bài, bắt buộc làm hết câu trước khi nộp...).
2. **Xem bài nộp & Xuất điểm (Tab `Kết quả` trong Chi tiết khóa):**
   - Chọn bài kiểm tra bên trái → xem ngay 4 thẻ thống kê (`Số học viên hoàn thành`, `Điểm cao nhất`, `Điểm trung bình`, `Câu hỏi sai nhiều nhất` kèm % sai).
   - Bảng 8 cột (`Xếp hạng`, `Học viên`, `Nộp bài`, `Thời gian`, `Không tập trung`, `Kết quả`, `Điểm`, `Chi tiết`) + nút **Xuất Excel**.
   - Ngoài ra Tab `Tiến độ` cho phép lọc theo nhóm/tên học viên và **Xuất Excel** tiến độ toàn khóa.

### 1.4. Dashboard Tổng quan (`/dashboard`)
- Bố cục lưới 2 cột gồm các khối: **Khoá học Online** (Tổng / Đã xuất bản / Miễn phí / Có phí + Donut chart), **Tổng số học viên** (Tổng / Tự đăng ký / Được tạo / Có tương tác + Line chart tuần), **Dung lượng**, và bảng **Học viên mới** (5 cột + link `Xem thêm`).

---

## Phần 2: Đối chiếu với `sat-ducan-lms` hiện tại

| Phân hệ | Điểm `sat-ducan-lms` hiện đang thiếu / nhiều bước hơn | Mức độ ảnh hưởng |
|---|---|---|
| **Học viên (`/admin/students`)** | Hiện chỉ có trang `/admin/students/import` (import CSV/XLSX) và thêm từng em trong `/admin/classes`. **Chưa có** trang Danh sách Học viên tổng hợp (lọc `Tất cả / Tự đăng ký / Đang khóa`, tìm tên/email, xuất Excel) và **chưa có** trang Chi tiết Học viên (`/admin/students/[id]`: gán thẳng khóa học bằng combobox, xem lịch sử thiết bị `user_sessions` & thu hồi phiên, xem lịch sử điểm). | **Cao** (Rất cần cho thao tác hằng ngày) |
| **Khóa học (`/admin/courses`)** | Hiện mới có 1 trang gộp chọn khóa học ở dropdown rồi sửa theo 5 Tab; **chưa có** view Danh sách khóa (Lưới/Bảng) + màn Chi tiết khóa 4 Tab (`Thông tin` gắn giảng viên trực tiếp, `Nội dung học` 2 cột Curriculum + Editor, `Kết quả` thống kê câu sai nhiều nhất + Xuất Excel, `Tiến độ` theo học viên). | **Cao** |
| **Soạn & Gắn Đề thi** | Hiện phải vào `/admin/exams` import đề xong rồi mới quay lại `/admin/classes` hoặc `/admin/courses` để gắn ID thủ công. Chưa có **xem trước LaTeX trực tiếp (`<MathContent />`)** khi tạo/sửa đề, chưa có nút bật/tắt **Desmos** cho từng đề Toán, và chưa có quy tắc `theo dõi rời tab` trên giao diện cấu hình bài thi. | **Cao** |
| **Dashboard (`/admin/analytics`)** | Hiện chỉ có 10 thẻ số đơn giản; chưa có biểu đồ phân bổ khóa học, bảng `Học viên mới` / `Leads gần đây` và thống kê `Tự đăng ký vs Được tạo`. | **Trung bình** |

---

## Phần 3: Kế hoạch nâng cấp Admin (Giữ thói quen cũ + Mạnh hơn cũ)

### 3.1. Quản lý Học viên (`/admin/students` & `/admin/students/[id]`)
- **Trang `/admin/students`:**
  - Tab lọc nhanh: `Tất cả` · `Tự đăng ký (/diagnostic)` · `Import / Admin tạo`.
  - Ô tìm kiếm tên/email + nút **Xuất Excel (`.xlsx`)** + nút **+ Thêm học viên** + nút **Import Excel/CSV** (liên kết `/admin/students/import`).
  - Bảng danh sách gồm cột: `Họ và tên`, `Email`, `SĐT`, `Nguồn`, `Ngày tạo`, `Lớp đang học`, `Thao tác` (`Chi tiết`, `Đặt lại mật khẩu`, `Thu hồi thiết bị`).
- **Trang `/admin/students/[id]`:**
  - Bố cục 4 Tab gọn nhẹ kế thừa bản cũ:
    1. `Thông tin & Bảo mật`: Sửa thông tin (có `parent_email`, `parent_phone`, `target_score`), đặt lại mật khẩu, xem bảng `user_sessions` (thiết bị đang đăng nhập) + nút **Đăng xuất thiết bị**.
    2. `Khóa học sở hữu`: Gán thẳng khóa học qua combobox `Chọn khóa học` + `Thêm` (1 click, tự tạo `Enrollment`).
    3. `Lớp học`: Gán/chuyển lớp qua combobox 1 click.
    4. `Lịch sử học & Điểm`: Xem toàn bộ bài kiểm tra đã làm, điểm quy đổi `/800`, chuyên cần.

### 3.2. Kho Khóa học (`/admin/courses` & `/admin/courses/[id]`)
- **`/admin/courses`:** Giao diện danh sách khóa học (chuyển **Lưới / Bảng**), tìm kiếm tên khóa, nút `+ Tạo khóa học` (1 trường tên khóa → mở thẳng trang chi tiết).
- **`/admin/courses/[id]` (4 Tab quen thuộc như SATFelis):**
  1. `Thông tin`: Sửa mô tả, học phí/miễn phí, trạng thái `Published / Draft / Archived`, combobox **Gắn Giảng viên 1600 SAT** + công tắc công khai giảng viên.
  2. `Nội dung học`: Layout 2 cột — **Cột trái** cây chương theo **5 Tab phân khu** (`Diagnostic`, `Lộ trình & Tài liệu`, `Kiểm tra định kỳ`, `Luyện tập chuyên đề`, `BTVN Dịch/Vocab`) có nút **Ẩn / Archive** & sắp xếp lên/xuống; **Cột phải** Editor bài học hỗ trợ upload PDF thẳng lên Supabase Storage, nhúng Video, chọn nhanh đề thi từ Ngân hàng đề, hoặc gắn bài `manual_task`.
  3. `Kết quả`: Chọn bài kiểm tra → hiển thị thẻ thống kê (`Hoàn thành`, `Điểm TB`, **`Câu hỏi sai nhiều nhất`**), bảng xếp hạng bài nộp + nút **Xuất Excel**.
  4. `Tiến độ`: Lọc theo lớp/tên học viên, xem `% hoàn thành` từng em + nút **Xuất Excel**.

### 3.3. Nâng cấp Ngân hàng đề & Cấu hình Phòng thi (`/admin/exams`)
- **Trình soạn thảo / Nhập đề Bluebook nhanh kèm Live Preview LaTeX (`<MathContent />`):**
  - Khi dán văn bản `SatParser` (`Câu 1: ...`) hoặc upload JSON `sat-bluebook-ducan` v5, hiển thị ngay **khung Live Preview bên cạnh** đã render KaTeX (chống lỗi tiền `$`) + `<svg>` inline trước khi bấm Lưu vào DB.
- **Cấu hình Desmos & Nội quy thi:**
  - Bổ sung công tắc `Bật máy tính đồ thị Desmos` (mặc định bật cho đề `Math`), `Theo dõi số lần rời tab (anti-cheat)`, `Số lượt làm tối đa`, `Chính sách xem đáp án` (`Ngay sau khi nộp` / `Sau hạn nộp` / `Ẩn`).

### 3.4. Nâng cấp Dashboard Admin (`/admin/analytics`)
- Tổ chức lại theo bố cục lưới 2 cột quen thuộc:
  - **Khối Khóa học & Đề thi** (Tổng / Đã xuất bản / Miễn phí / Có phí).
  - **Khối Học viên** (Tổng / Tự đăng ký `/diagnostic` / Được tạo / Đang hoạt động).
  - **Khối Chuyên cần & Điểm số** (Điểm TB Webtest, Điểm TB Adaptive `/800`, % Chuyên cần).
  - **Bảng `Học viên mới & Leads gần đây`** (5 cột kèm link xem chi tiết `/admin/students/[id]`).
