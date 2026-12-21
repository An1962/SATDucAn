// Local seed and Playwright fixtures only. Never import in the app.
export const DEMO_ACCOUNTS = [
  {
    email: 'admin@satducan.vn',
    password: 'Admin@123',
    fullName: 'Thầy Đức An (Admin)',
    role: 'admin',
    phone: '0901000001',
    parentPhone: null,
    parentEmail: null,
  },
  {
    email: 'ta@satducan.vn',
    password: 'Ta@12345',
    fullName: 'Nguyễn Minh (Trợ giảng)',
    role: 'ta',
    phone: '0901000002',
    parentPhone: null,
    parentEmail: null,
  },
  {
    email: 'student@satducan.vn',
    password: 'Student@123',
    fullName: 'Trần Bảo An (Học sinh)',
    role: 'student',
    phone: '0900000003',
    parentPhone: '0900000099',
    parentEmail: 'parent.sample@example.com',
  },
];
