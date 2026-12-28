'use client';

import { useEffect, useState } from 'react';

interface ImportResult {
  summary: {
    totalRows: number;
    created: number;
    updated: number;
    errorCount: number;
  };
  errors: Array<{ row: number; email: string; message: string }>;
  credentials: Array<{ email: string; fullName: string; tempPassword: string; classCode: string }>;
  credentialsCsv: string;
}

const SAMPLE_CSV = `\uFEFFfull_name,email,phone,parent_phone,parent_email,class_code
Nguyễn Hoàng Nam,nam.nguyen@student.vn,0902000111,0912000111,phuhuynh.nam@gmail.com,SAT Target 1500+ (K27-A1)
Lê Thảo Vy,vy.le@student.vn,0902000222,0912000222,phuhuynh.vy@gmail.com,SAT Target 1500+ (K27-A1)
`;

export function StudentImportClient({ admin }: { admin: boolean }) {
  const [parents, mode] = useState(false),
    [preferLatestParent, setPreferLatestParent] = useState(false),
    [url, link] = useState(''),
    [auto, toggle] = useState(false),
    [connected, connect] = useState(false);
  const [tabs, setTabs] = useState<string[]>([]),
    [classes, setClasses] = useState<string[]>([]),
    [className, setClass] = useState('');
  const [dest, setDest] = useState(''),
    [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const path = '/api/admin/students/import';
  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then((d) => setGroups(d.classes || []))
      .catch(() => setGroups([]));
    fetch(path)
      .then((r) => r.json())
      .then((d) => {
        if (d.id) link('https://docs.google.com/spreadsheets/d/' + d.id + '/edit');
        toggle(!!d.auto);
        connect(d.connected);
      });
  }, []);
  async function sync(save: boolean, check = false) {
    if (
      !save &&
      !check &&
      !parents &&
      !confirm(
        'Tạo tài khoản cho học sinh hợp lệ trong ' +
          (className || 'tất cả các lớp') +
          (dest ? ' và thêm vào lớp ' + groups.find((g) => g.id === dest)?.name : '') +
          '? Hãy tải danh sách mật khẩu tạm sau khi nhập.',
      )
    )
      return;
    setUploading(true);
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          save,
          url,
          auto,
          preferLatestParent,
          sync: check ? 'check' : 'manual',
          className,
          targetClass: parents ? undefined : dest,
          parents,
        }),
      });
      const data = await res.json();
      if (!res.ok) return setStatusMsg(data.error);
      if (check) {
        setTabs(data.tabs);
        setClasses(data.classes);
        setClass('');
        toggle(data.auto);
        return setStatusMsg(
          `Đọc được cả hai tab (${data.studentRows} dòng HS, ${data.parentRows} dòng PH). ` +
            `Chỉ có ${data.identityConflicts ?? data.conflicts} dòng xung đột định danh HS` +
            (data.multiParentCount
              ? `; ${data.multiParentCount} học sinh có PH điền nhiều lượt (${
                  preferLatestParent ? 'sẽ tự lấy lượt điền mới nhất' : 'đang chặn để đối chiếu'
                }).`
              : '.') +
            ' Chưa nhập dữ liệu.',
        );
      }
      if (save) {
        connect(true);
        setTabs([]);
        setClasses([]);
        setClass('');
      } else setResult(data);
      setStatusMsg(save ? 'Đã lưu cấu hình.' : 'Đã xử lý. Kiểm tra các dòng cần đối chiếu.');
    } catch {
      setStatusMsg('Không đọc được dữ liệu. Hãy kiểm tra nguồn hoặc nhập Excel.');
    } finally {
      setUploading(false);
    }
  }
  const [result, setResult] = useState<ImportResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [uploading, setUploading] = useState(false);

  function downloadBlob(content: string, filename: string) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg('Đang xử lý file danh sách học viên...');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('parents', String(parents));
      const res = await fetch('/api/admin/students/import', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        setStatusMsg('Import hoàn tất!');
      } else {
        setStatusMsg(data.error || 'Lỗi import.');
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Import Học viên Hàng loạt (Excel / CSV)</h1>
          <p className="text-sm text-slate-500">
            Tự động tạo tài khoản, gán lớp và sinh mật khẩu tạm cho học viên mới.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadBlob(SAMPLE_CSV, 'mau_import_hoc_vien.csv')}
          className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-sm font-bold text-slate-800 cursor-pointer"
        >
          Tải file mẫu (.csv)
        </button>
      </div>

      <section className="panel space-y-3">
        <div className="bar">
          <select value={String(parents)} onChange={(e) => mode(e.target.value === 'true')}>
            <option value="false">Học sinh · tạo tài khoản</option>
            <option value="true">Phụ huynh · ghép vào học sinh</option>
          </select>
          <button
            className="quiet"
            onClick={async () => {
              const x = await import('xlsx'),
                book = x.utils.book_new();
              for (const title of ['Học sinh điền', 'Phụ huynh điền'])
                x.utils.book_append_sheet(
                  book,
                  x.utils.aoa_to_sheet([
                    [
                      'full_name',
                      'email',
                      'phone',
                      'parent_name',
                      'parent_phone',
                      'parent_email',
                      'class_code',
                    ],
                  ]),
                  title,
                );
              x.writeFile(book, 'Mau-lop-SAT.xlsx');
            }}
          >
            Mẫu Excel 2 tab
          </button>
        </div>
        <p>
          Nhập học sinh trước. Tab phụ huynh cần email hoặc SĐT của học sinh. Các trường mâu thuẫn được giữ
          lại để đối chiếu. Không ghép theo tên.
        </p>
        {admin && (
          <div className="bar">
            <input
              className="flex-1 border rounded-lg p-2"
              placeholder="Đường dẫn Google Sheet dùng chung 2 tab"
              value={url}
              onChange={(e) => link(e.target.value)}
            />
            <label>
              <input type="checkbox" checked={auto} onChange={(e) => toggle(e.target.checked)} /> Tự bổ sung
              PH mỗi giờ khi nhân viên mở LMS
            </label>
            <button className="quiet" disabled={uploading} onClick={() => sync(true)}>
              Lưu kết nối
            </button>
          </div>
        )}
        {connected && (
          <div className="bar">
            <button className="quiet" disabled={uploading} onClick={() => sync(false, true)}>
              Kiểm tra hai tab
            </button>
            {!parents && (
              <label>
                Lớp nhận học viên{' '}
                <select className="control" value={dest} onChange={(e) => setDest(e.target.value)}>
                  <option value="">Chỉ nhập hồ sơ</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tabs.map((t) => (
              <strong key={t}>✓ {t}</strong>
            ))}
            {!parents && classes.length > 0 && (
              <select
                aria-label="Lọc lớp trên Google Sheets"
                value={className}
                onChange={(e) => setClass(e.target.value)}
              >
                <option value="">Tất cả các lớp</option>
                {classes.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
        )}
        {connected && (
          <div className="bar flex-wrap">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={preferLatestParent}
                onChange={(e) => setPreferLatestParent(e.target.checked)}
              />
              Tự lấy lượt điền mới nhất nếu phụ huynh điền nhiều lần
            </label>
            <button disabled={uploading} className="action" onClick={() => sync(false)}>
              Nhập từ tab {parents ? 'Phụ huynh' : 'Học sinh'} điền
            </button>
          </div>
        )}
      </section>
      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="text-sm text-slate-700">
          Cột hỗ trợ: <code>full_name</code>, <code>email</code>, <code>phone</code>, <code>parent_name</code>
          , <code>parent_phone</code>, <code>parent_email</code>, <code>class_code</code>.
        </div>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          disabled={uploading}
          onChange={handleFileUpload}
          className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-bold file:bg-[#003366] file:text-white hover:file:bg-[#004488] cursor-pointer"
        />
      </div>

      {result && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-sm">
              <span className="px-3 py-1 rounded bg-emerald-50 text-emerald-800 font-bold">
                Tạo mới: {result.summary.created}
              </span>
              <span className="px-3 py-1 rounded bg-blue-50 text-blue-800 font-bold">
                Cập nhật / Gán lớp: {result.summary.updated}
              </span>
              <span className="px-3 py-1 rounded bg-red-50 text-red-700 font-bold">
                Lỗi: {result.summary.errorCount}
              </span>
            </div>

            {result.credentials.length > 0 && (
              <button
                type="button"
                onClick={() => downloadBlob(result.credentialsCsv, 'tai_khoan_hoc_vien_moi.csv')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
              >
                Tải CSV Email + Mật khẩu tạm ({result.credentials.length})
              </button>
            )}
          </div>

          {result.errors.length > 0 && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-1">
              <div className="font-bold">Chi tiết dòng lỗi:</div>
              {result.errors.map((err, i) => (
                <div key={i}>
                  Dòng {err.row} ({err.email || 'trống'}): {err.message}
                </div>
              ))}
            </div>
          )}

          {result.credentials.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border border-slate-200">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2.5">Họ tên</th>
                    <th className="p-2.5">Email</th>
                    <th className="p-2.5">Mật khẩu tạm</th>
                    <th className="p-2.5">Lớp</th>
                  </tr>
                </thead>
                <tbody>
                  {result.credentials.map((c) => (
                    <tr key={c.email} className="border-t border-slate-200">
                      <td className="p-2.5 font-semibold">{c.fullName}</td>
                      <td className="p-2.5 font-mono">{c.email}</td>
                      <td className="p-2.5 font-mono font-bold text-[#003366]">{c.tempPassword}</td>
                      <td className="p-2.5">{c.classCode || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
