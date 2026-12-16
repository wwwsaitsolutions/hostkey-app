import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getSupabaseAdmin, getUserFromRequest } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

/**
 * POST /api/stripe/portal
 * Ανοίγει το Stripe Customer Portal (κάρτα, τιμολόγια, ακύρωση συνδρομής).
 */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: 'Not configured' }, { status: 500 });

    const { data } = await admin
      .from('host_subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', user.id)
      .maybeSingle();

    const customerId = data?.stripe_customer_id as string | undefined;
    if (!customerId) {
      return NextResponse.json({ error: 'Δεν βρέθηκε λογαριασμός χρέωσης.' }, { status: 404 });
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, '');
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appUrl}/admin`,
      locale: 'el',
    });

    return NextResponse.json({ url: portal.url });
  } catch (error: unknown) {
    console.error('Stripe portal error:', error);
    const message = error instanceof Error ? error.message : 'Portal failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
