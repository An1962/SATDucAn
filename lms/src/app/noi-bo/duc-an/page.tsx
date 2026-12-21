import { LoginForm } from '@/components/LoginForm';

export const metadata = {
  title: 'Đăng nhập nội bộ | SAT Thủ Khoa Đức An',
  robots: { index: false, follow: false, nocache: true },
};

export default function StaffLoginPage() {
  return (
    <LoginForm
      title="Đăng nhập nội bộ"
      description="Dành cho quản trị viên và trợ giảng."
      placeholder="nhansu@example.com"
      endpoint="/noi-bo/duc-an/session"
      destination="/admin/classes"
    />
  );
}
