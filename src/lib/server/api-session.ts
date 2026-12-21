import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  generateSessionId,
  getOrCreateSession,
  SESSION_COOKIE_NAME,
  type ServerSessionState,
} from './session-store';

export async function readSession(): Promise<{
  session: ServerSessionState;
  isNew: boolean;
}> {
  const cookieStore = await cookies();
  const existingSid = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existingSid && existingSid.length >= 8) {
    return { session: getOrCreateSession(existingSid), isNew: false };
  }
  const newSid = generateSessionId();
  return { session: getOrCreateSession(newSid), isNew: true };
}

export function attachSessionCookie(
  res: NextResponse,
  session: ServerSessionState
): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, session.sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
