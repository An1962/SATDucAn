# Lộ trình Triển khai Hệ thống LMS — SAT Thủ Khoa Đức An (`SATDucAn`)

Lộ trình được chia thành **3 Phase** tuần tự trên branch `feat/lms-phase-1`. Nguyên tắc xuyên suốt: **tuyệt đối giữ nguyên file `SATDucAn/index.html` gốc**, không phá vỡ trải nghiệm làm bài của `SATDucAn`, tách Webtest thành module độc lập kết nối với Database mới qua lớp Adapter, và kiểm thử đầy đủ sau mỗi Phase.

---

## Phase 1: Nền tảng LMS, Database & Tách Module Làm bài Độc lập

**Mục tiêu:** Khởi tạo hạ tầng Next.js (App Router, TypeScript, Tailwind CSS) + Prisma ORM + PostgreSQL (kèm `docker-compose.yml` và fallback SQLite local), thiết lập xác thực Email + Password (JWT nội bộ & RBAC `admin | ta | student`), quản lý lớp học, nhập đề chuẩn `sat-bluebook-ducan` v5 (giữ nguyên `<svg>` inline & tách ảnh base64 lớn ra `uploads/`), dữ liệu seed mẫu, và tách phần làm bài từ `SATDucAn` thành Exam Runner Module kết nối thành công với Database.

### Danh sách file cần tạo
- **Cấu hình, Docker & Database:**
  - `lms/package.json`, `lms/tsconfig.json`, `lms/next.config.ts`, `lms/docker-compose.yml`, `lms/.env`
  - `lms/prisma/schema.prisma` (và `lms/prisma/schema.postgres.prisma`): định nghĩa `users` (có `parent_email` & `parent_phone`), `classes`, `class_members`, `exams`, `exam_modules`, `questions`, `assignments` (hỗ trợ `task_type: webtest | manual_task`), `attempts` (hỗ trợ cả `manual_task`), `attempt_answers`.
  - `lms/prisma/seed.ts`: khởi tạo 3 tài khoản test (Admin, Trợ giảng, Học sinh, in rõ mật khẩu), 1 lớp học mẫu và 1 đề SAT mẫu (MCQ + SPR có MathJax).
  - `lms/src/lib/db.ts`, `lms/src/lib/auth.ts` (Email + Password, JWT `httpOnly` cookie, RBAC guard `requireRole(['admin', 'ta', 'student'])`).
- **Shared Grading, Parser & Media Extraction (Port từ `SATDucAn`):**
  - `lms/src/lib/sat/parser.ts` (chuyển thể `SatParser.parse`, `SatParser.grade`, `SatParser.parseNumber` sang TypeScript dùng chung cho cả Server & Client).
  - `lms/src/lib/sat/sanitizer.ts` (chuyển thể `SatUtils.sanitizeHTML`, giữ nguyên `<svg>` inline).
  - `lms/src/lib/sat/media.ts` (tách ảnh base64 lớn trong `stimulus`/`stem` ra thư mục `lms/uploads/` và thay bằng URL `/api/uploads/...`).
- **Exam Runner Module (Tách từ `SATDucAn`):**
  - `lms/public/runner/index.html` (trích xuất phần `#student-view`, `#review-page`, `#results-page`, MathJax offline, `DACalc`, `sat-math-engine`, CSS Bluebook từ bản gốc mà không sửa `SATDucAn/index.html`).
  - `lms/public/runner/sat-bridge.js` (cài đặt `window.SATBridge` & `StorageAdapter` nhận payload từ LMS, đồng bộ tiến độ về API, fallback `localStorage` khi mất mạng).
  - `lms/src/components/exam/ExamRunnerFrame.tsx` (component React nhúng và giao tiếp với Runner).
- **API Routes & Giao diện cốt lõi:**
  - `lms/src/app/api/auth/login/route.ts`, `lms/src/app/api/auth/logout/route.ts`, `lms/src/app/api/auth/me/route.ts`.
  - `lms/src/app/api/classes/route.ts`, `lms/src/app/api/classes/[id]/members/route.ts`.
  - `lms/src/app/api/exams/route.ts`, `lms/src/app/api/exams/import/route.ts` (nhập JSON chuẩn `sat-bluebook-ducan` v5 hoặc text `SatParser`, bảo toàn `<svg>` inline & tách ảnh base64 lớn).
  - `lms/src/app/api/assignments/route.ts` (hỗ trợ `webtest` và `manual_task`).
  - `lms/src/app/api/attempts/route.ts`, `lms/src/app/api/attempts/[id]/route.ts` (auto-save + submit + chấm điểm server-side).
  - `lms/src/app/api/uploads/[filename]/route.ts` (phục vụ ảnh đã tách ra `uploads/`).
  - `lms/src/app/login/page.tsx`, `lms/src/app/(dashboard)/admin/classes/page.tsx`, `lms/src/app/(dashboard)/admin/exams/page.tsx`, `lms/src/app/(dashboard)/student/page.tsx`, `lms/src/app/(dashboard)/student/exams/[assignmentId]/page.tsx`.

### Tiêu chí kiểm thử Phase 1
- [ ] **Bảo toàn Webtest:** Làm bài trên `ExamRunnerFrame` giữ nguyên giao diện Bluebook, timer đếm ngược, highlight (`mark.sat-highlight`), Answer Eliminator, Bookmark, Calculator (`DACalc`), MathJax SVG và phím tắt (`A–D`, `R`, `ArrowLeft/Right`).
- [ ] **Chấm điểm chuẩn xác:** Unit test `sat/parser.ts` đạt 100% tương thích với `SatParser.grade` cũ trên cả MCQ và SPR (số thập phân, phân số `\frac`, nhiều đáp án `;` / `|`).
- [ ] **Đồng bộ DB & Resume:** Học sinh làm dở 5 câu, đóng trình duyệt, mở lại trên thiết bị khác vẫn khôi phục đúng `userAnswers`, `userAnnotations`, `markedQuestions`, `remainingSec`.
- [ ] **Bảo mật đáp án & RBAC:** API `GET /api/attempts/:id` khi chưa nộp bài **không** trả về `correct_answer` và `expl_answer_html`; tài khoản Học sinh gọi API quản trị lớp trả về HTTP `403`.

---

## Phase 2: Giao đề / BTVN, Adaptive Scoring & Kho lỗi sai (Error Log)

**Mục tiêu:** Hoàn thiện quy trình giao BTVN / đề thi thử Digital SAT (hỗ trợ Adaptive 2-module & quy đổi thang 200–800), bảng điều khiển Trợ giảng, và Kho lỗi sai thông minh tích hợp lặp lại ngắt quãng.

### Danh sách file cần tạo
- **Database Migration:**
  - `lms/supabase/migrations/002_scoring_and_error_logs.sql` (bổ sung bảng `scoring_tables`, `error_logs`).
- **Scoring & Adaptive Engine:**
  - `lms/src/lib/sat/adaptive-scorer.ts` (định tuyến Module 1 → Module 2 Easy/Hard theo `routing_threshold`, tra `scoring_tables` ra điểm 200–800 cho RW & Math).
- **API Routes:**
  - `lms/src/app/api/assignments/route.ts` (giao đề theo lớp/học viên, cấu hình `open_at`, `due_at`, `max_attempts`, `answer_policy`).
  - `lms/src/app/api/attempts/[id]/next-module/route.ts` (chấm Module 1 và cấp Module 2 tương ứng).
  - `lms/src/app/api/error-logs/route.ts`, `lms/src/app/api/error-logs/[id]/review/route.ts` (cập nhật ghi chú, gắn sao, tính lịch SM-2 `stage`/`due_at`).
  - `lms/src/app/api/error-logs/practice-set/route.ts` (gom câu sai/yếu thành đề ôn tập mới mở bằng Exam Runner).
- **Giao diện Trợ giảng & Học sinh:**
  - `lms/src/app/(dashboard)/ta/assignments/page.tsx` (giao đề, theo dõi trạng thái nộp bài: Đúng hạn / Trễ / Chưa nộp).
  - `lms/src/app/(dashboard)/ta/grading/[assignmentId]/page.tsx` (xem chi tiết bài làm học sinh, thêm nhận xét của Trợ giảng).
  - `lms/src/app/(dashboard)/student/assignments/page.tsx` (danh sách BTVN & kỳ thi cần làm).
  - `lms/src/app/(dashboard)/student/error-logs/page.tsx` (Kho lỗi sai: lọc theo `skill`/`difficulty`, ghi chú cá nhân, flashcard ôn tập SM-2 kế thừa `DAStudy`, nút tạo đề luyện lại).

### Tiêu chí kiểm thử Phase 2
- [ ] **Adaptive Routing:** Thi thử 2-module định tuyến chính xác sang Module 2 Hard khi số câu đúng Module 1 ≥ ngưỡng và Module 2 Easy khi < ngưỡng; điểm tổng nằm trong 400–1600.
- [ ] **Policy giao bài:** Đề có `answer_policy = 'after_deadline'` không cho học sinh xem đáp án/lời giải trước `due_at`; quá `max_attempts` không thể tạo attempt mới.
- [ ] **Tự động thu thập lỗi sai:** Sau khi nộp bài, 100% câu trả lời sai tự động xuất hiện trong `error_logs` của học sinh với đúng `skill`, `difficulty` và `user_answer`.
- [ ] **Ôn tập SM-2:** Chấm mức độ nhớ (`again`/`hard`/`good`/`easy`) cập nhật đúng `stage`, `lapses` và `due_at`; tạo đề từ kho lỗi sai mở được ngay trên Exam Runner.

---

## Phase 3: Điểm danh, Báo cáo Phụ huynh & Tối ưu vận hành

**Mục tiêu:** Hoàn thiện phân hệ Điểm danh lớp học, tổng hợp Báo cáo Phụ huynh tự động (chia sẻ qua link bảo mật/PDF), và kiểm thử toàn hệ thống trước khi đưa vào vận hành.

### Danh sách file cần tạo
- **Database Migration:**
  - `lms/supabase/migrations/003_attendance_and_reports.sql` (bổ sung bảng `study_sessions`, `attendance_records`, `parent_reports`).
- **API Routes:**
  - `lms/src/app/api/classes/[id]/sessions/route.ts` (tạo buổi học & lưu điểm danh hàng loạt).
  - `lms/src/app/api/reports/generate/route.ts` (tổng hợp chuyên cần, BTVN, điểm thi, điểm mạnh/yếu theo `skill`).
  - `lms/src/app/api/reports/share/[token]/route.ts` (API công khai có kiểm tra `share_token` & `expires_at` cho phụ huynh).
- **Giao diện & Xuất bản:**
  - `lms/src/app/(dashboard)/ta/attendance/[classId]/page.tsx` (bảng điểm danh nhanh theo buổi học, thống kê % chuyên cần).
  - `lms/src/app/(dashboard)/ta/reports/page.tsx` (duyệt số liệu, viết `ta_comment`, tạo link gửi phụ huynh / xuất PDF).
  - `lms/src/app/parent-report/[token]/page.tsx` (trang báo cáo thân thiện mobile/Zalo, hiển thị biểu đồ tiến độ, chuyên cần, nhận xét Trợ giảng, nút In/Lưu PDF).
  - `lms/src/app/(dashboard)/admin/analytics/page.tsx` (dashboard tổng quan trung tâm: tỷ lệ hoàn thành BTVN, điểm trung bình các lớp).
- **Kiểm thử tự động (E2E & Integration):**
  - `lms/tests/e2e/exam-runner.spec.ts` (Playwright test luồng làm bài, nộp bài, resume).
  - `lms/tests/e2e/rbac-and-reports.spec.ts` (Playwright test phân quyền Admin/TA/Student và link báo cáo phụ huynh).

### Tiêu chí kiểm thử Phase 3
- [ ] **Điểm danh:** Trợ giảng điểm danh một lớp 30 học sinh trong < 1 phút; tỷ lệ chuyên cần tính đúng khi có trạng thái `present` / `late` / `absent_excused` / `absent_unexcused`.
- [ ] **Báo cáo Phụ huynh:** Số liệu trong báo cáo khớp 100% với dữ liệu `attendance_records` và `attempts` trong kỳ; link chia sẻ `parent-report/[token]` xem được trên mobile không cần đăng nhập, từ chối truy cập khi token hết hạn hoặc sai.
- [ ] **E2E Regression:** Toàn bộ suite Playwright (luồng Học sinh làm bài, Trợ giảng giao đề & điểm danh, Admin quản lý lớp & ngân hàng đề) pass 100% trước khi golive.
