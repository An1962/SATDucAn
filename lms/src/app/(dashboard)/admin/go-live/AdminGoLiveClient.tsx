'use client';

import { useEffect, useState } from 'react';

interface GoLivePayload {
  checks: {
    brevoApiReady: boolean;
    mailMode: string;
    senderEmail: string | null;
    cronSecretSet: boolean;
    storageReady: boolean;
    customDomainSet: boolean;
    appUrl: string;
  };
  stats: {
    totalStudents: number;
    studentsWithParentEmail: number;
    activeClasses: number;
    publishedCourses: number;
    exampleUsersCount: number;
  };
  demoUsers: Array<{ id: string; email: string; role: string; isLocked: boolean }>;
}

export function AdminGoLiveClient() {
  const [data, setData] = useState<GoLivePayload | null>(null);
  const [tab, setTab] = useState<'checklist' | 'guides'>('checklist');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch('/api/admin/go-live');
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    void load();
  }, []);

  async function runAction(action: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/admin/go-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.error || 'Thao tác thất bại.');
      } else if (action === 'lock_demo_student') {
        setMsg('Đã khóa tài khoản học viên mẫu student@satducan.vn.');
      } else if (action === 'purge_example_users') {
        setMsg(`Đã xóa ${json.deleted} tài khoản test (@example.*).`);
      } else if (action === 'run_deadline_cron') {
        setMsg(
          `Đã chạy quét nhắc hạn: kiểm tra ${json.summary.checkedTasks} bài, tạo ${json.summary.createdNotifications} thông báo, gửi ${json.summary.emailsSent} email.`,
        );
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  const badge = (ok: boolean, yes = 'Đạt chuẩn', no = 'Cần cấu hình') => (
    <span
      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
        ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
      }`}
    >
      {ok ? `✓ ${yes}` : `! ${no}`}
    </span>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#003366]">Chuẩn Bị Go-Live &amp; Hướng Dẫn Vận Hành</h1>
          <p className="text-sm text-slate-500 mt-1">
            Rà soát hạ tầng, dọn dữ liệu mẫu an toàn và in hướng dẫn 1 trang cho Trợ giảng &amp; Học sinh.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('checklist')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'checklist' ? 'bg-[#004488] text-white' : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            1. Checklist Go-Live &amp; Dọn mẫu
          </button>
          <button
            type="button"
            onClick={() => setTab('guides')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'guides' ? 'bg-[#004488] text-white' : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            2. Hướng dẫn 1 trang (TA &amp; HS)
          </button>
        </div>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-sm font-semibold text-[#003366]">
          {msg}
        </div>
      )}

      {tab === 'checklist' && data && (
        <div className="space-y-6">
          {/* Infrastructure Readiness */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-extrabold text-[#003366]">A. Hạ tầng Production &amp; Chống Spam Email</h2>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-slate-900">Brevo HTTP API (tránh lỗi SMTP 525 trên Vercel)</strong>
                  <p className="text-xs text-slate-500">
                    Chế độ hiện tại: <code>{data.checks.mailMode}</code>
                    {data.checks.senderEmail ? ` · Người gửi: ${data.checks.senderEmail}` : ''}
                  </p>
                </div>
                {badge(data.checks.brevoApiReady, 'Brevo API sẵn sàng', 'Thêm BREVO_API_KEY trên Vercel')}
              </div>

              <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-slate-900">Supabase Storage (Upload PDF/Ảnh khóa học)</strong>
                  <p className="text-xs text-slate-500">Lưu trữ bền vững trên Vercel Serverless</p>
                </div>
                {badge(data.checks.storageReady)}
              </div>

              <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-slate-900">Vercel Cron nhắc hạn BTVN (`CRON_SECRET`)</strong>
                  <p className="text-xs text-slate-500">
                    Tự động nhắc học sinh lúc 19:00 hằng ngày (cửa sổ 24h &amp; 6h)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {badge(data.checks.cronSecretSet, 'Đã bật CRON_SECRET', 'Nên thêm CRON_SECRET')}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction('run_deadline_cron')}
                    className="px-3 py-1 rounded-lg bg-[#004488] text-white text-xs font-bold cursor-pointer"
                  >
                    Chạy nhắc hạn ngay
                  </button>
                </div>
              </div>

              <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-slate-900">Tên miền riêng &amp; Xác thực DNS (SPF / DKIM / DMARC)</strong>
                  <p className="text-xs text-slate-500">
                    URL hiện tại: <code>{data.checks.appUrl || 'Chưa cấu hình NEXT_PUBLIC_APP_URL'}</code>. Gắn
                    domain riêng (VD <code>app.satfelis.com</code>) và thêm 3 bản ghi TXT (SPF, DKIM, DMARC) từ
                    Brevo → Senders &amp; Domains để thư phụ huynh luôn vào Inbox.
                  </p>
                </div>
                {badge(data.checks.customDomainSet, 'Đã gắn domain riêng', 'Đang dùng vercel.app')}
              </div>
            </div>
          </div>

          {/* Seed & Test Cleanup */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="font-extrabold text-[#003366]">B. Dọn dữ liệu mẫu trước khi mở lớp thật</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-2xl font-black text-[#003366]">{data.stats.totalStudents}</div>
                <div className="text-xs text-slate-500">Tổng học viên</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-2xl font-black text-emerald-700">{data.stats.studentsWithParentEmail}</div>
                <div className="text-xs text-emerald-700">Đủ Email PH</div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <div className="text-2xl font-black text-[#004488]">{data.stats.activeClasses}</div>
                <div className="text-xs text-[#004488]">Lớp đang mở</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-2xl font-black text-amber-800">{data.stats.exampleUsersCount}</div>
                <div className="text-xs text-amber-800">Tài khoản test (@example.*)</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    'lock_demo_student',
                    'Khóa tài khoản học viên mẫu student@satducan.vn (không xóa lịch sử)?',
                  )
                }
                className="px-4 py-2 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs cursor-pointer"
              >
                Khóa tài khoản mẫu student@satducan.vn
              </button>
              <button
                type="button"
                disabled={busy || data.stats.exampleUsersCount === 0}
                onClick={() =>
                  runAction(
                    'purge_example_users',
                    `Xóa vĩnh viễn ${data.stats.exampleUsersCount} tài khoản test đuôi @example.*?`,
                  )
                }
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs cursor-pointer"
              >
                Xóa {data.stats.exampleUsersCount} tài khoản test (@example.*)
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'guides' && (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-[#FFD700] text-[#003366] font-black text-xs cursor-pointer"
            >
              In / Lưu PDF Hướng dẫn
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* TA 5-minute SOP */}
            <article className="bg-white rounded-2xl border-2 border-[#c9ddf4] p-6 space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#004488] text-[#FFD700] text-[11px] font-extrabold uppercase">
                Quy trình Trợ giảng (5 phút / buổi)
              </span>
              <h2 className="text-lg font-black text-[#003366]">Hướng dẫn Chấm bài &amp; Gửi điểm</h2>
              <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-700">
                <li>
                  Mở <strong>Điểm danh &amp; Bảng điểm</strong> → chọn đúng lớp → chọn buổi học mới.
                </li>
                <li>
                  Dán danh sách tên điểm danh (từ giấy / AI OCR) vào ô <strong>Điểm danh hàng loạt</strong> →
                  chọn Online/Offline → xử lý các tên trùng bị tô đỏ (nếu có).
                </li>
                <li>
                  Tick chọn các bài tập cần tính điểm buổi đó (hỗ trợ chọn bài từ nhiều khóa học). Điểm Webtest
                  tự đổ vào bảng; bài Dịch/Vocab click vào ô để xem file/link và chấm nhanh 10/10.
                </li>
                <li>
                  Bấm <strong>Tự sinh nhận xét</strong> → rà nhanh và sửa tay nếu cần → bấm{' '}
                  <strong>Lưu toàn bộ bảng điểm</strong>.
                </li>
                <li>
                  Bấm <strong>Gửi báo cáo hàng loạt</strong> cho nhóm đã đủ Email PH; với học sinh thiếu Email
                  PH, bấm nút <strong>Copy tin nhắn Zalo</strong> gửi trực tiếp.
                </li>
                <li>
                  Kiểm tra mục <strong>Hỏi đáp &amp; Báo lỗi (/admin/qa)</strong> cuối buổi để trả lời các câu
                  học sinh hỏi trong phòng thi.
                </li>
              </ol>
            </article>

            {/* Student 1-page Guide */}
            <article className="bg-white rounded-2xl border-2 border-[#c9ddf4] p-6 space-y-3">
              <span className="inline-block px-2.5 py-0.5 rounded bg-[#FFD700] text-[#003366] text-[11px] font-extrabold uppercase">
                Hướng dẫn Học viên
              </span>
              <h2 className="text-lg font-black text-[#003366]">4 Bước học hiệu quả trên SAT LMS</h2>
              <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-700">
                <li>
                  <strong>Đăng nhập &amp; Đổi mật khẩu:</strong> Vào mục <em>Đăng nhập học sinh</em> bằng email
                  được cấp, đổi mật khẩu riêng ở góc trên bên phải.
                </li>
                <li>
                  <strong>Làm bài đúng hạn trên Trang chủ:</strong> Ưu tiên các bài ở thẻ <em>Cần làm</em>.
                  Trong phòng thi Bluebook có sẵn <strong>Máy tính đồ thị Desmos</strong>, tô sáng và nút{' '}
                  <strong>Hỏi thầy / Báo lỗi câu</strong> khi gặp câu khó.
                </li>
                <li>
                  <strong>Học Video / Tài liệu &amp; Nộp BTVN:</strong> Vào mục <em>Khóa học</em> để học theo
                  lộ trình, bấm <em>Đánh dấu hoàn thành</em> sau mỗi bài và nộp file PDF/DOCX/link Drive cho
                  bài Dịch &amp; Vocab.
                </li>
                <li>
                  <strong>Ôn Kho lỗi sai &amp; Từ vựng mỗi ngày:</strong> Vào <em>Kho lỗi sai</em> luyện lại
                  các câu đến hạn theo lịch SM-2 và học <em>Bộ Từ Vựng SAT</em> thầy giao để giữ chuỗi ngày học
                  liên tiếp!
                </li>
              </ol>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
