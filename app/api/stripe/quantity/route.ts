import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { countHostProperties, getSupabaseAdmin, getUserFromRequest } from '@/lib/supabaseAdmin';
import { isActiveSubscriptionStatus, MAX_PROPERTY_QUANTITY } from '@/lib/billing';
import { syncSubscriptionToSupabase } from '@/lib/subscriptionSync';

export const dynamic = 'force-dynamic';

/**
 * POST /api/stripe/quantity
 * Αυξάνει την ποσότητα της συνδρομής ώστε να καλύπτει όλα τα καταλύματα του οικοδεσπότη
 * (με αναλογική χρέωση). Δεν μειώνει ποτέ την ποσότητα αυτόματα.
 */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: 'Not configured' }, { status: 500 });

    const { data: row } = await admin
      .from('host_subscriptions')
      .select('stripe_subscription_id, subscription_status')
      .eq('user_id', user.id)
      .maybeSingle();

    const subscriptionId = row?.stripe_subscription_id as string | undefined;
    if (!subscriptionId || !isActiveSubscriptionStatus(row?.subscription_status as string)) {
      return NextResponse.json({ error: 'Δεν υπάρχει ενεργή συνδρομή.' }, { status: 402 });
    }

    const owned = await countHostProperties(user.id);
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const item = subscription.items.data[0];
    if (!item) return NextResponse.json({ error: 'Subscription has no items' }, { status: 500 });

    const current = item.quantity ?? 1;
    const target = Math.min(Math.max(current, owned, 1), MAX_PROPERTY_QUANTITY);

    if (target !== current) {
      await stripe.subscriptions.update(subscriptionId, {
        items: [{ id: item.id, quantity: target }],
        proration_behavior: 'always_invoice',
        metadata: { ...subscription.metadata, propertyCount: String(target) },
      });
    }

    await syncSubscriptionToSupabase(subscriptionId, user.id);
    return NextResponse.json({ quantity: target, changed: target !== current });
  } catch (error: unknown) {
    console.error('Stripe quantity update error:', error);
    const message = error instanceof Error ? error.message : 'Quantity update failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
