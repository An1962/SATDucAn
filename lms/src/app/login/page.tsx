import { LoginForm } from '@/components/LoginForm';

export const metadata = { title: 'Đăng nhập học sinh | SAT Thủ Khoa Đức An' };

export default function LoginPage() {
  return (
    <LoginForm
      title="Đăng nhập học sinh"
      description="Dùng email đã đăng ký để vào lớp học của bạn."
      placeholder="hocvien@example.com"
      endpoint="/api/auth/login"
      destination="/student"
      allowRoleSwitch
    />
  );
}
