# Đặc tả Kỹ thuật Hệ thống LMS — SAT Thủ Khoa Đức An (`SATDucAn`)

> **Tài liệu này** phân tích toàn bộ mã nguồn hiện tại của `SATDucAn/index.html` (chỉ đọc, không chỉnh sửa mã nguồn gốc) và đề xuất kiến trúc nâng cấp thành hệ thống LMS hoàn chỉnh cho trung tâm luyện thi Digital SAT, trong đó giữ nguyên 100% trải nghiệm làm bài và giao diện webtest sẵn có.

---

## 1. Phân tích Tech Stack & Mã nguồn hiện tại (`SATDucAn`)

### 1.1. Kiến trúc tổng thể & Thư viện
- **Định dạng:** Single-file offline web application (`index.html`, dung lượng ~4,65 MB, 9.071 dòng).
- **Công nghệ nền:** Vanilla JavaScript (ES6+), HTML5 (`<dialog>`, `contenteditable`), CSS thuần + Tailwind CSS v3.4.17 đã biên dịch inline (`<style id="tailwind-compiled">`).
- **Thư viện nhúng offline (không cần CDN):**
  - **MathJax 3.2.2** (`<script id="MathJax-script">` + `sat-math-engine`): Render công thức toán dạng SVG, chống race-condition bằng hàng đợi promise và lưu source gốc ở `data-sat-math-source`.
  - **Font Awesome 6.4.0** (`<style id="icons-offline">`) & Font **Inter / Crimson Text** (`.woff2` encode base64 inline).
  - **canvas-confetti 1.6.0** (`<script id="confetti-offline">`): Hiệu ứng chúc mừng khi đạt ≥ 80%.
- **Backend / Mạng:** Không có backend, không có lời gọi `fetch`/`XHR` nào (ngoại trừ probe `new Image()` tới logo CloudFront mặc định khi `logoUrl` rỗng và các URL ảnh ngoài do người dùng tự chèn).

### 1.2. Cấu trúc các khối `<script>` hiện có
Mã nguồn được tổ chức thành các khối script tuần tự phụ thuộc lẫn nhau:
1. **`sat-parser` & `sat-utilities`**: Parser đề dạng text/Markdown (`SatParser.parse`, `SatParser.grade`, `SatParser.parseNumber`) và bộ sanitize HTML + tính toán biểu thức (`SatUtils`).
2. **Main inline `<script>`**: Quản lý state toàn cục (`questions`, `testConfig`, `userAnswers`, `userAnnotations`, `eliminatedOptions`, `markedQuestions`, `timerInterval`, `timeLeft`), giao diện Giáo viên (`#teacher-view`), giao diện Học sinh (`#student-view`), màn hình Kiểm tra bài làm (`#review-page`) và Kết quả (`#results-page`).
3. **`sat-math-engine`**: Engine render MathJax an toàn (`SATMath`, `setMathContent`, `refreshMathJax`).
4. **`sat-core-patches` & `sat-root-patches`**: Lớp vá tính toàn vẹn dữ liệu (`SatCore`), khóa tab làm bài đồng thời (`ownerId`, `sessionId`), chuẩn hóa ngân hàng đề v5, `dialog#math-composer`.
5. **`sat-bulk-import` & `sat-teacher-tools`**: Nhập đề hàng loạt từ văn bản/Markdown table, tìm kiếm/lọc câu hỏi, tự động lưu nháp (`editor_drafts`), hoàn tác xóa (`undoDelete`).
6. **`sat-experience` & `sat-calculator`**: Thanh tiến trình (`bb-progress-strip`), phím tắt (`A–D`, `R`, `Esc`), resize split-pane, máy tính khoa học & vẽ đồ thị hàm số (`DACalc`, `DACalculator`).
7. **`sat-history`, `sat-portability`, `sat-exam-library`, `sat-results-tools`, `sat-identity`**: Lịch sử 30 lần làm bài gần nhất (`SATHistory`), xuất HTML tự chạy & in PDF A4 (`SATPortable`), thư viện tối đa 30 bộ đề (`DUExamLibrary`), tạo đề ôn từ câu sai/chưa làm (`DAResultsTools`), thông tin bản quyền (`DAIdentity`).
8. **Nhóm công cụ `da-*`**: `DAAdvanced` (audit chất lượng đề, tạo đề ngẫu nhiên, biểu đồ tiến bộ), `DAProductHub` (gom câu yếu, mục tiêu ngày, preflight dialog), `DATopical` (lọc `skill`/`difficulty`, flashcard), `DAStudy` (ghi chú, gắn sao, lặp lại ngắt quãng SM-2), `DADataCenter` (backup/restore 12 vùng `localStorage` kèm checksum FNV-1a), `DACurated` (chọn nhiều câu tạo đề, thùng rác `recycle`).

### 1.3. Mô hình dữ liệu & Lưu trữ hiện tại (12 `localStorage` keys)
| STT | Key `localStorage` | Nội dung & Giới hạn |
|---|---|---|
| 1 | `sat_bluebook_ducan_v5` | Ngân hàng đề đang mở (`format: 'sat-bluebook-ducan'`, `version: 5`, `config`, `questions[]` ≤ 1.000 câu) |
| 2 | `sat_bluebook_ducan_attempt_v5` | Trạng thái bài đang làm / vừa nộp (`sessionId`, `ownerId`, `bank` FNV-1a, `deadline`, `userAnswers`, `userAnnotations`, `eliminatedOptions`, `markedQuestions`) |
| 3 | `ducan_practice_exam_library_v1` | Thư viện bộ đề cá nhân (≤ 30 bộ, ≤ 12 MB) |
| 4 | `sat_bluebook_ducan_history_v1` | Lịch sử 30 lần làm bài gần nhất (≤ 900 KB) |
| 5 | `duc_an_study_companion_v1` | Ghi chú, đánh sao và lịch ôn tập SM-2 (`stage 0..12`, `dueAt`, `lapses`, ≤ 1.800 bản ghi) |
| 6 | `duc_an_question_recycle_v1` | Thùng rác câu hỏi đã xóa (≤ 60 câu, ≤ 1,1 MB) |
| 7 | `sat_bluebook_editor_drafts_v1` | Nháp trình soạn thảo câu hỏi (≤ 8 nháp) |
| 8 | `sat_bluebook_bulk_draft_v1` | Nháp khung nhập đề hàng loạt (≤ 300.000 ký tự) |
| 9 | `sat_bluebook_ducan_preferences_v1` | Tùy chọn hiển thị (`font`, `split`, `shortcuts`) |
| 10 | `duc_an_daily_target_v1` | Mục tiêu số câu mỗi ngày (5–300, mặc định 20) |
| 11 | `sat_data_v4` | Dữ liệu đề v4 cũ (fallback migrate) |
| 12 | `sat_data_v3` | Dữ liệu đề v3 cũ (fallback migrate) |

**Cấu trúc `Question` chuẩn:**
```json
{
  "id": "string",
  "type": "mcq | spr",
  "skill": "string (<=80)",
  "difficulty": "easy | medium | hard | ''",
  "stimulus": "HTML string (bài đọc / dữ kiện)",
  "stem": "HTML string (câu hỏi)",
  "options": { "A": "HTML", "B": "HTML", "C": "HTML", "D": "HTML" },
  "correct": "A|B|C|D hoặc đáp án SPR (nhiều đáp án cách nhau ; hoặc |)",
  "explPassage": "HTML string (giải thích bài đọc)",
  "explAnswer": "HTML string (giải thích đáp án)"
}
```

### 1.4. Rủi ro & Điểm nghẽn kỹ thuật khi nâng cấp
1. **Chuỗi Monkey-Patching đa tầng:** Các hàm cốt lõi (`startTest`, `saveConfig`, `returnToTeacher`, `selectOption`, `saveSPR`, `renderQuestionContent`, `renderQuestionList`, `submitExam`, `switchView`, `window.onload`) bị ghi đè nối tiếp qua nhiều thẻ `<script>`. Nếu tách file hoặc đổi thứ tự nạp mà không có lớp Adapter, chuỗi vá sẽ gãy.
2. **Biến toàn cục trần & Inline `onclick`:** UI được sinh bằng chuỗi HTML chứa `onclick="editQuestion(...)"`, `onclick="selectOption(...)"` và đọc/ghi trực tiếp biến global (`questions`, `userAnswers`, `isReviewMode`, `timeLeft`).
3. **Chưa có phân quyền thật:** Chế độ giáo viên/học sinh chỉ là class `body.mode-teacher` và chuyển view trên cùng 1 trình duyệt. Đáp án đúng (`correct`) nằm sẵn trong payload client.
4. **Chấm điểm mới dừng ở Raw %:** `SatParser.grade` chấm chính xác từng câu (kể cả SPR phân số/số thập phân), nhưng chưa có cơ chế thi 2 module thích ứng (Adaptive Module 1 → Module 2 Easy/Hard) và quy đổi điểm Digital SAT thang 200–800.
5. **Giới hạn dung lượng `localStorage` (~5–10 MB):** Ảnh chèn dạng base64 `data:image/*` dễ làm tràn quota trình duyệt khi lưu nhiều bộ đề.

---

## 2. Kiến trúc tách Module làm bài độc lập (Webtest Engine)

Để **giữ nguyên 100% trải nghiệm Bluebook & giao diện webtest** của `SATDucAn`, hệ thống LMS mới tách `SATDucAn` thành **Exam Runner Module** độc lập, giao tiếp với LMS qua một **Bridge API (`SATBridge`)**:

```
┌──────────────────────────────────────────────────────────────────┐
│                     LMS PORTAL (Next.js App)                     │
│  Auth/RBAC · Lớp học · Giao đề · Điểm danh · Kho lỗi sai · Báo cáo│
└───────────────┬──────────────────────────────────▲───────────────┘
                │ 1. Cấp ExamPayload (không chứa   │ 3. Submit / Sync
                │    đáp án nếu chưa tới hạn xem)  │    AttemptPayload
                ▼                                  │
┌──────────────────────────────────────────────────────────────────┐
│            EXAM RUNNER MODULE (Tách từ SATDucAn)                 │
│  #student-view · #review-page · #results-page                    │
│  sat-math-engine · DACalc · Highlighter · Eliminator · Timer     │
│  StorageAdapter (Sync API + localStorage offline fallback)       │
└──────────────────────────────────────────────────────────────────┘
```

### 2.1. Hợp đồng giao tiếp `SATBridge`
- **Khởi tạo (`init(payload)`):**
  - `assignmentId`, `attemptId`, `mode` (`'homework' | 'exam' | 'practice' | 'review'`).
  - `exam`: `{ id, title, section, modules: [...] }` (mỗi module giữ nguyên cấu trúc `config` + `questions[]` của `sat-bluebook-ducan` v5; trong chế độ thi thật, trường `correct`, `explPassage`, `explAnswer` được **strip ở server** trước khi gửi xuống client).
  - `savedAttempt`: Dữ liệu bài làm dở từ DB (`userAnswers`, `userAnnotations`, `eliminatedOptions`, `markedQuestions`, `currentQIndex`, `remainingSec`) để học sinh làm tiếp trên mọi thiết bị.
  - `policy`: `{ allowReviewAfterSubmit, showExplanation, lockTabSwitch, maxAttempts }`.
- **Lưu tự động (`onProgress(snapshot)`):**
  - Thay vì chỉ ghi `localStorage`, `StorageAdapter` ghi đồng thời vào `localStorage` (cache phòng mất mạng) và gọi API `PATCH /api/attempts/:id` (debounce 5 giây hoặc ngay khi chuyển câu / đánh dấu).
- **Nộp bài (`onSubmit(finalPayload)`):**
  - Gửi toàn bộ `userAnswers`, `userAnnotations`, `eliminatedOptions`, `markedQuestions`, `elapsedSec` lên server.
  - Server thực hiện chấm điểm (dùng lại logic tương đương `SatParser.grade`), tính điểm quy đổi (nếu là bài thi SAT), trả về kết quả và danh sách câu sai để hiển thị lên `#results-page` (hoặc ẩn nếu `policy` không cho xem ngay).

---

## 3. Kiến trúc hệ thống LMS đề xuất

### 3.1. Tech Stack đề xuất (Đã chốt cho triển khai)
- **Frontend LMS Portal:** **Next.js (App Router, TypeScript)** + **Tailwind CSS**.
- **Exam Runner Module:** Tách phần Student/Review/Results từ `SATDucAn` thành gói tĩnh/route độc lập (`/runner`) nhúng qua `SATBridge` (giữ nguyên CSS, MathJax offline, `DACalc`, phím tắt). **Tuyệt đối không sửa file `SATDucAn/index.html` gốc.**
- **Backend & Database:** **Next.js Route Handlers + Prisma ORM + PostgreSQL** (kèm `docker-compose.yml` cho PostgreSQL 16 và cấu hình fallback SQLite local `dev.db` để có thể chạy `npm run dev` kiểm thử ngay khi máy local chưa cài Docker/PostgreSQL). Ảnh câu hỏi base64 lớn khi import đề v5 được tách lưu vào thư mục `uploads/` cục bộ trên server để tránh phình DB.
- **Xác thực & Bảo mật:** Email + Password với session/JWT nội bộ (`httpOnly` cookie) và RBAC middleware (`admin | ta | student`), không phụ thuộc OAuth bên ngoài ở Phase 1.

### 3.2. Phân quyền người dùng (RBAC — 3 vai trò)

| Chức năng | Admin | Trợ giảng (TA) | Học sinh (Student) |
|---|:---:|:---:|:---:|
| Quản lý tài khoản (Admin/TA/HS) & phân quyền | Toàn quyền | Không | Không |
| Tạo/sửa/xóa lớp học & gán nhân sự | Toàn quyền | Xem lớp mình phụ trách | Xem lớp đang học |
| Ngân hàng đề gốc trung tâm (CRUD / Bulk Import) | Toàn quyền | Tạo/sửa đề nháp & đề lớp mình | Không |
| Giao đề / BTVN cho lớp hoặc cá nhân | Toàn quyền | Toàn quyền (lớp phụ trách) | Không |
| Làm bài trên Webtest Runner | Xem thử (Preview) | Xem thử (Preview) | Làm bài & nộp bài |
| Điểm danh & ghi chú buổi học | Toàn quyền | Toàn quyền (lớp phụ trách) | Xem lịch sử chuyên cần |
| Chấm/nhận xét BTVN & xuất báo cáo phụ huynh | Toàn quyền | Toàn quyền (lớp phụ trách) | Xem báo cáo của mình |
| Kho lỗi sai cá nhân (Error Log & Ôn tập SM-2) | Xem thống kê | Xem kho lỗi sai của HS lớp mình | Toàn quyền quản lý & luyện lại |

### 3.3. Thiết kế các phân hệ nghiệp vụ

1. **Quản lý lớp học (`Class Management`)**
   - Tạo lớp theo khóa/trình độ (VD: Foundation, Target 1400+, Target 1500+), gán Trợ giảng phụ trách, thêm/chuyển học sinh, theo dõi sĩ số và lịch học cố định.
2. **Ngân hàng đề & Giao đề / BTVN (`Exam Bank & Assignments`)**
   - Hỗ trợ nhập đề trực tiếp từ file `.json` xuất từ `SATDucAn` v5 hoặc paste text chuẩn `SatParser` (`Câu N:`, `A.–D.`, `Đáp án:`, `Lời giải:`).
   - Hỗ trợ 2 loại cấu trúc đề:
     - **Đề đơn / BTVN theo chuyên đề:** 1 section (`rw` hoặc `math`), chấm điểm `%` và số câu đúng.
     - **Đề thi thử Digital SAT (Full / Adaptive):** 2 section (RW & Math), mỗi section gồm Module 1 (cố định) → tự động định tuyến sang Module 2 Easy hoặc Module 2 Hard dựa trên số câu đúng Module 1.
   - Cấu hình giao bài (`Assignment`): chọn lớp hoặc nhóm học sinh, ngày mở, deadline, thời gian làm bài, số lần làm tối đa, chính sách hiển thị đáp án/lời giải.
3. **Chấm điểm tự động & Bảng quy đổi (`Grading & Scoring Engine`)**
   - Port logic `SatParser.grade` thành shared TypeScript module chạy được trên cả Server và Client (hỗ trợ MCQ, SPR nhiều đáp án `;` / `|`, phân số TeX `\frac`, số thập phân).
   - Bảng quy đổi điểm (`scoring_tables`): cấu hình ánh xạ `(Module 1 correct, Module 2 difficulty, Module 2 correct) → Scaled Score (200–800)` cho RW và Math.
4. **Kho lỗi sai & Ôn tập thông minh (`Error Log & Spaced Repetition`)**
   - **Tự động thu thập:** Khi học sinh nộp bài, mọi câu `incorrect` (và tùy chọn `unanswered` / `marked`) tự động được ghi vào `error_logs` gắn với `skill`, `difficulty`, `assignment_id`, `user_answer`.
   - **Kế thừa `DAStudy`:** Giữ nguyên thuật toán lặp lại ngắt quãng (`stage 0..12`, `dueAt`, `times`, `lapses`), cho phép học sinh ghi chú lỗi sai (`note`), gắn sao, lọc theo kỹ năng yếu và bấm **"Tạo đề ôn từ lỗi sai"** mở thẳng vào Exam Runner.
5. **Điểm danh (`Attendance`)**
   - Tạo buổi học (`study_sessions`) theo lịch lớp; Trợ giảng đánh dấu trạng thái (`present`, `late`, `absent_excused`, `absent_unexcused`) và ghi chú thái độ/tiến độ trên lớp.
6. **Báo cáo phụ huynh (`Parent Reporting`)**
   - Tổng hợp theo chu kỳ (tuần/tháng) hoặc sau kỳ thi định kỳ:
     - Tỷ lệ chuyên cần & số buổi nghỉ.
     - Tỷ lệ hoàn thành BTVN đúng hạn / trễ hạn / chưa nộp.
     - Biểu đồ điểm thi thử (RW / Math / Total 400–1600) và phân tích kỹ năng yếu cần cải thiện.
     - Nhận xét cá nhân hóa từ Trợ giảng/Giáo viên.
   - Sinh **Link chia sẻ bảo mật** (UUID token, có hạn hoặc mật khẩu PIN ngắn cho phụ huynh) và hỗ trợ **In / Xuất PDF** gửi qua Zalo.

### 3.4. Mô hình dữ liệu PostgreSQL (ERD cốt lõi)
- `users`: `id`, `email`, `password_hash`, `full_name`, `role` (`admin | ta | student`), `phone`, `parent_phone`, `parent_email`, `avatar_url`, `created_at`.
- `classes`: `id`, `name`, `course_level`, `schedule_text`, `status`, `created_at`.
- `class_members`: `class_id`, `user_id`, `member_role` (`ta | student`), `joined_at`.
- `exams`: `id`, `title`, `exam_type` (`homework | topical | full_sat`), `section` (`rw | math | full`), `config_json`, `is_published`, `created_by`.
- `exam_modules`: `id`, `exam_id`, `section` (`rw | math`), `module_index` (`1 | 2`), `difficulty_tier` (`base | easy | hard`), `time_limit_min`, `routing_threshold`.
- `questions`: `id`, `module_id`, `order_index`, `type` (`mcq | spr`), `skill`, `difficulty`, `stimulus_html`, `stem_html`, `options_json`, `correct_answer`, `expl_passage_html`, `expl_answer_html`.
- `assignments`: `id`, `exam_id` (nullable khi `task_type = 'manual_task'`), `class_id`, `title`, `task_type` (`webtest | manual_task`), `instructions`, `open_at`, `due_at`, `max_attempts`, `answer_policy`, `created_by`.
- `attempts`: `id`, `assignment_id`, `student_id`, `task_type` (`webtest | manual_task`), `status` (`in_progress | submitted | graded`), `started_at`, `submitted_at`, `elapsed_sec`, `raw_correct`, `raw_total`, `scaled_rw`, `scaled_math`, `total_score`, `manual_score`, `ta_feedback`, `state_json` (annotations, eliminations, marks).
- `attempt_answers`: `id`, `attempt_id`, `question_id`, `user_answer`, `is_correct`, `is_marked`, `time_spent_sec`.
- `error_logs`: `id`, `student_id`, `question_id`, `last_attempt_id`, `user_note`, `starred`, `stage`, `due_at`, `times`, `lapses`, `resolved`.
- `study_sessions`: `id`, `class_id`, `session_date`, `topic`, `created_by`.
- `attendance_records`: `id`, `session_id`, `student_id`, `status`, `note`.
- `parent_reports`: `id`, `student_id`, `class_id`, `period_label`, `summary_json`, `ta_comment`, `share_token`, `expires_at`, `created_at`.
