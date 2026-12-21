# Hướng dẫn Triển khai Production — SAT Thủ Khoa Đức An LMS (`app.satfelis.com`)

Tài liệu này hướng dẫn từng bước đưa hệ thống LMS lên môi trường Production sử dụng **Vercel + Supabase PostgreSQL + Supabase Storage / Cloudflare R2 + Brevo SMTP**.

---

## 1. Chuẩn bị Database (Supabase PostgreSQL)

1. Tạo project mới trên [Supabase](https://supabase.com).
2. Vào **Project Settings → Database → Connection String** (chọn **Transaction Pooler** cho `DATABASE_URL` và **Session / Direct** cho `DIRECT_URL` nếu cần).
3. Chuyển schema Prisma sang PostgreSQL:
   ```bash
   cd lms
   cp prisma/schema.postgres.prisma prisma/schema.prisma
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```
   > **Lưu ý:** Sau khi seed trên Production, đổi ngay mật khẩu 3 tài khoản mẫu (`admin@satducan.vn`, `ta@satducan.vn`, `student@satducan.vn`).

---

## 2. Lưu trữ Ảnh & Tài liệu PDF (Supabase Storage hoặc Cloudflare R2)

- Trên Vercel (serverless), hệ thống file local (`lms/uploads/`) chỉ là tạm thời.
- Để lưu ảnh câu hỏi import từ JSON v5 và file PDF tài liệu lâu dài:
  1. Tạo bucket `sat-media` (public read cho ảnh đề thi, signed URL cho PDF bảo mật) trên Supabase Storage hoặc Cloudflare R2.
  2. Cập nhật `extractBase64Images()` trong `src/lib/sat/media.ts` để upload buffer lên bucket thay vì `fs.writeFile`.

---

## 3. Cấu hình Email Tự động (Brevo SMTP)

1. Đăng ký tài khoản [Brevo](https://www.brevo.com) → vào **SMTP & API → SMTP**.
2. Xác thực tên miền gửi (`satfelis.com` / `satducan.vn`) qua bản ghi SPF/DKIM trên DNS.
3. Lấy thông tin:
   - `SMTP_HOST=smtp-relay.brevo.com`
   - `SMTP_PORT=587`
   - `SMTP_USER=<Brevo login email>`
   - `SMTP_PASS=<Brevo SMTP key>`
   - `SMTP_FROM="SAT Thủ Khoa Đức An <noreply@satfelis.com>"`

---

## 4. Triển khai lên Vercel & Gắn tên miền phụ (`app.satfelis.com`)

1. Push branch ổn định (`lms-v1-baseline` hoặc `feat/lms-phase-4b`) lên GitHub.
2. Vào [Vercel](https://vercel.com) → **Add New Project** → chọn repository `SATDucAn`.
3. Trong phần **Root Directory**, chọn **`lms`** (quan trọng: không để root ở thư mục cha).
4. Cấu hình **Environment Variables** trên Vercel:
   ```env
   DATABASE_URL="postgresql://..."
   JWT_SECRET="<chuỗi ngẫu nhiên >= 32 ký tự>"
   NEXT_PUBLIC_APP_URL="https://app.satfelis.com"
   SMTP_HOST="smtp-relay.brevo.com"
   SMTP_PORT="587"
   SMTP_USER="..."
   SMTP_PASS="..."
   SMTP_FROM="SAT Thủ Khoa Đức An <noreply@satfelis.com>"
   ```
5. Bấm **Deploy**.
6. Vào **Project Settings → Domains** → thêm **`app.satfelis.com`**, sau đó trỏ bản ghi `CNAME` (`app` → `cname.vercel-dns.com`) tại nhà cung cấp DNS của `satfelis.com`.

---

## 5. Kiểm tra sau khi Golive

- [ ] Truy cập `https://app.satfelis.com/diagnostic` tạo 1 lead test và làm thử bài đầu vào.
- [ ] Đăng nhập học sinh tại `/login`. Đăng nhập admin hoặc trợ giảng bằng đường dẫn riêng `/noi-bo/duc-an`, kiểm tra `/admin/leads` và `/ta/gradebook`.
- [ ] Bấm **Gửi thử** email báo cáo phụ huynh để xác nhận Brevo SMTP gửi thành công (`status: sent`).
