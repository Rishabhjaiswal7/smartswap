import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, readSession } from '@/lib/server/api-session';
import { pushAnalyticsEvent } from '@/lib/server/session-store';
import type { AnalyticsEventType, SwapMode, UserGoal } from '@/lib/types';

export async function GET() {
  const { session } = await readSession();
  const events = session.analyticsEvents;
  const counts = {
    card_impression: 0,
    compare_open: 0,
    swap_confirm: 0,
    swap_cancel: 0,
    keep_original: 0,
    no_alternative: 0,
  };
  for (const e of events) {
    if (e.type in counts) counts[e.type]++;
  }
  const res = NextResponse.json({
    events,
    counts,
    ctr:
      counts.card_impression > 0
        ? Math.round((counts.compare_open / counts.card_impression) * 100)
        : 0,
    swapRate:
      counts.card_impression > 0
        ? Math.round((counts.swap_confirm / counts.card_impression) * 100)
        : 0,
  });
  return attachSessionCookie(res, session);
}

export async function POST(req: NextRequest) {
  const { session } = await readSession();
  const body = (await req.json().catch(() => ({}))) as {
    type?: AnalyticsEventType;
    mode?: SwapMode;
    goal?: UserGoal;
    originalItemName?: string;
    alternativeItemName?: string;
    priceDelta?: number;
    etaDelta?: number;
    isCrossRestaurant?: boolean;
  };

  if (!body.type) {
    return NextResponse.json({ error: 'Missing event type' }, { status: 400 });
  }

  const event = pushAnalyticsEvent(session, {
    type: body.type,
    mode: body.mode ?? session.swapConfig.mode,
    goal: body.goal ?? session.swapConfig.goal,
    originalItemName: body.originalItemName,
    alternativeItemName: body.alternativeItemName,
    priceDelta: body.priceDelta,
    etaDelta: body.etaDelta,
    isCrossRestaurant: body.isCrossRestaurant,
    provider: session.providerMode,
  });

  const res = NextResponse.json({ ok: true, event });
  return attachSessionCookie(res, session);
}
