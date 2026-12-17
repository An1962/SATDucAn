# Đặc tả Tinh chỉnh Giao diện & Nâng cấp Trải nghiệm (`UI_PARITY_AND_UPGRADE.md`)

> Tài liệu này tổng hợp kết quả khảo sát (read-only) luồng học viên trên hệ thống cũ (`satfelis.izteach.vn`), đối chiếu với `sat-ducan-lms` hiện tại (branch `lms-v1-baseline`), và đề xuất kế hoạch triển khai trên branch mới `feat/lms-ux-desmos`.

---

## Phần A: Giữ thói quen thao tác quen thuộc (UX Parity với SATFelis cũ)

### 1. Điều hướng & Sidebar Admin / Trợ giảng
- **Hiện trạng (`Navbar.tsx`):** Thanh điều hướng ngang hiện chứa 10+ liên kết (`Lớp học`, `Ngân hàng đề`, `Chấm bài`, `Điểm danh`, `Bảng điểm`, `Báo cáo PH`, `Khóa học`, `Giảng viên`, `Leads`, `Import HV`, `Thống kê`), dễ bị chật trên màn hình laptop 13–14 inch.
- **Điều chỉnh đề xuất:**
  - Chuyển khung điều hướng Admin/TA sang **Left Sidebar thu gọn được (`<` / `>`)** chia thành 3 nhóm rõ ràng:
    1. **Vận hành lớp học:** Lớp học & Giao bài (`/admin/classes`), Điểm danh (`/ta/attendance`), Bảng điểm Ma trận (`/ta/gradebook`), Chấm bài & Theo dõi (`/ta/assignments`).
    2. **Nội dung & Đề thi:** Khóa học 5 Tab (`/admin/courses`), Ngân hàng đề v5 (`/admin/exams`), Giảng viên (`/admin/instructors`).
    3. **Tuyển sinh & Báo cáo:** Khách tự đăng ký Leads (`/admin/leads`), Import Học viên (`/admin/students/import`), Báo cáo Phụ huynh (`/ta/reports`), Thống kê trung tâm (`/admin/analytics`).
  - Giữ **Top Header gọn** bên trên: Tên người dùng, vai trò, nút **Đổi mật khẩu** và **Đăng xuất**.

### 2. Trang Quản lý Khóa học & Học viên
- **Quản lý Khóa học (`/admin/courses`):**
  - Giữ cấu trúc **5 Tab phân khu** (`Diagnostic`, `Lộ trình & Tài liệu`, `Kiểm tra định kỳ`, `Luyện tập chuyên đề`, `BTVN Dịch/Vocab`) kết hợp cây chương/bài dạng Accordion.
  - Bổ sung ô tìm kiếm nhanh bài giảng trong khóa, nút bật/tắt **Ẩn / Archive** rõ ràng thay vì phải đổi tên thành `"Bỏ"`.
- **Hồ sơ Học sinh (`/student` & `/student/courses`):**
  - Áp dụng bố cục **User Drawer / Menu góc phải** (Khóa học của tôi, Kích hoạt mã khóa học, Đổi mật khẩu, Đăng xuất) và danh sách thẻ khóa học hiển thị **thanh tiến độ `% hoàn thành`**, tên giảng viên và nút **Vào học**.

### 3. Trang Học bài của Học sinh (`/student/courses/[slug]`)
Kế thừa những điểm mạnh nhất của SATFelis cũ và khắc phục các bất tiện đã khảo sát:
- **Bố cục Course Player 2 cột + Sidebar thu gọn (`<` / `>`):**
  - **Sidebar trái:** Hiển thị tên khóa học, thanh tiến độ `% hoàn thành`, ô **Tìm kiếm bài giảng**, bộ lọc 5 Tab phân khu, và cây chương Accordion với **timeline dọc** (vòng tròn rỗng = chưa làm, dấu tích xanh = đã hoàn thành, icon phân biệt Video / PDF / Đề thi / BTVN).
  - **Màn hình Tổng quan khóa học (khi chưa chọn bài):** Hiển thị 3 thẻ chỉ số (`Bài kiểm tra đã làm`, `Bài tập đã làm`, `% hoàn thành`) + bảng **Lịch sử điểm Bài Kiểm tra** kèm link **Xem lại**.
  - **Màn hình Pre-exam & BTVN quen thuộc:** Hiển thị card thông tin bài kiểm tra (Thời gian, Số lượt làm, nút **Bắt đầu làm**) và card **Kết quả** tóm tắt ngay bên dưới.
  - **Cải tiến mới so với bản cũ:**
    - Bổ sung cặp nút **← Bài trước / Bài sau → (Prev / Next)** ngay dưới thanh tiêu đề bài học để học viên chuyển bài liên tục không cần quay lại sidebar.
    - Ràng buộc `whitespace-nowrap` & `truncate` cho Top Bar để tiêu đề bài dài không làm vỡ/ép nút hành động.
    - Hỗ trợ chế độ **Split-View (PDF bên trái + Phiếu trả lời bên phải)** cho các đề dạng PDF workbook bên cạnh Exam Runner chuẩn.

---

## Phần B: Nâng cấp vượt trội so với bản cũ

### 1. Nhận diện & Render LaTeX đồng nhất toàn hệ thống
- **Vấn đề hiện tại:** MathJax mới chỉ chạy trong `public/runner/index.html` (`sat-math-engine`), còn các trang LMS Portal (`/student/error-logs`, `/student/courses/[slug]`, `/admin/exams`, `/ta/assignments`, `/parent-report/[token]`) đang hiển thị chuỗi `$...$` / `$$...$$` thô.
- **Giải pháp:**
  - Cài đặt **`katex`** (nhẹ, render nhanh tức thì trên React/SSR, hỗ trợ đầy đủ `$...$`, `$$...$$`, `\(...\)`, `\[...\]`, `\frac`, `\begin{cases}...\end{cases}`).
  - Xây dựng component dùng chung `<MathContent html={...} />` tự động quét và render công thức toán học kết hợp giữ nguyên HTML an toàn (bao gồm `<svg>` inline).
  - Áp dụng `<MathContent />` đồng nhất tại:
    - **Kho lỗi sai (`/student/error-logs`)**: câu hỏi trong danh sách và Flashcard SM-2 + lời giải.
    - **Chi tiết bài giảng / mô tả bài học (`/student/courses/[slug]`)**.
    - **Xem lại bài làm / preview câu hỏi phía Admin & TA**.
  - Trong **Exam Runner (`public/runner/index.html`)**, giữ nguyên `sat-math-engine` (MathJax 3.2.2 SVG offline) để đảm bảo 100% tương thích với bộ đề gốc `SATDucAn`.

### 2. Hoàn thiện giao diện phòng thi chuẩn Digital SAT Bluebook
- Giữ nguyên trải nghiệm Bluebook cốt lõi của `SATDucAn`: chia 2 cột có thanh kéo `pane-resizer`, công cụ Highlight (`mark.sat-highlight`), Answer Eliminator (gạch bỏ đáp án), Bookmark (`R`), Reference Sheet modal, Question Navigator popover, Review Grid, Watermark chống chia sẻ tài khoản và phím tắt.
- **Nâng cấp bổ sung:**
  - Màn hình chuyển tiếp rõ ràng giữa **Module 1 → Module 2** (khi làm đề Adaptive) để học viên không bị hụt hẫng khi hệ thống nạp Module 2.
  - Đảm bảo nút **Calculator** luôn sẵn sàng trên thanh công cụ phòng thi ở phần **Math**.

### 3. Tích hợp máy tính đồ thị Desmos Graphing Calculator
- **Hiện trạng:** Phòng thi hiện có `DACalc` (`#calculator-modal`: máy tính khoa học + vẽ 1 hàm cơ bản trên canvas).
- **Nâng cấp:**
  - Nâng cấp `#calculator-modal` thành **cửa sổ nổi kéo thả (draggable) & thu phóng (resizable)** giống hệt Bluebook thật, có 2 tab chuyển đổi mượt mà:
    1. **Tab `Desmos Đồ thị` (Mặc định cho phần Math):** Nhúng **Desmos Graphing Calculator** (hỗ trợ vẽ nhiều đồ thị, thanh trượt tham số `a, b, c`, tìm giao điểm / cực trị bằng click chuột, bảng giá trị `table`, zoom/pan).
    2. **Tab `Máy tính Khoa học (DACalc)`:** Giữ nguyên `DACalc` offline làm công cụ bổ sung và **cơ chế fallback tự động** nếu mạng chặn script Desmos.
  - Cửa sổ máy tính không che khuất nút điều hướng `Next/Back`, có nút thu gọn / phóng to kích thước cửa sổ ngay trên thanh tiêu đề modal.
