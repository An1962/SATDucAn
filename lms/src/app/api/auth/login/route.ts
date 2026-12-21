import type { NextRequest } from 'next/server';
import { login } from '@/lib/login';

export function POST(req: NextRequest) {
  return login(req, 'student');
}
