import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import type { SwapConfig } from '@/lib/types';

export async function GET() {
  const { session } = await readSession();
  const res = NextResponse.json({ config: session.swapConfig });
  return attachSessionCookie(res, session);
}

export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const patch = (await req.json().catch(() => ({}))) as Partial<SwapConfig>;
  session.swapConfig = {
    ...session.swapConfig,
    ...patch,
    modeA: { ...session.swapConfig.modeA, ...(patch.modeA ?? {}) },
    modeB: { ...session.swapConfig.modeB, ...(patch.modeB ?? {}) },
    thresholds: { ...session.swapConfig.thresholds, ...(patch.thresholds ?? {}) },
    weights: { ...session.swapConfig.weights, ...(patch.weights ?? {}) },
  };
  const res = NextResponse.json({ ok: true, config: session.swapConfig });
  return attachSessionCookie(res, session);
}
