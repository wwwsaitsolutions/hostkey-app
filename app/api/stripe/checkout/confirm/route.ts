import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getUserFromRequest } from '@/lib/supabaseAdmin';
import { idOf, syncSubscriptionToSupabase } from '@/lib/subscriptionSync';

export const dynamic = 'force-dynamic';

/**
 * POST /api/stripe/checkout/confirm
 * Body: { sessionId }
 * Καλείται μετά την επιστροφή από το Stripe Checkout ώστε η συνδρομή να ενεργοποιηθεί αμέσως,
 * χωρίς να περιμένουμε το webhook. Το webhook παραμένει η κύρια πηγή συγχρονισμού.
 */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { sessionId } = (await req.json().catch(() => ({}))) as { sessionId?: string };
    if (!sessionId) return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const owner = session.metadata?.userId || session.client_reference_id;
    if (owner !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const subscriptionId = idOf(session.subscription);
    if (session.status !== 'complete' || !subscriptionId) {
      return NextResponse.json({ status: session.status ?? 'open' });
    }

    const result = await syncSubscriptionToSupabase(subscriptionId, user.id);
    return NextResponse.json({ status: result.status });
  } catch (error: unknown) {
    console.error('Stripe confirm error:', error);
    const message = error instanceof Error ? error.message : 'Confirm failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
