import { NextResponse } from 'next/server';
import { stripe, buildLineItem } from '@/lib/stripe';
import { getSupabaseAdmin, getUserFromRequest, countHostProperties } from '@/lib/supabaseAdmin';
import { clampQuantity, isActiveSubscriptionStatus, isBillingInterval } from '@/lib/billing';

export const dynamic = 'force-dynamic';

/**
 * POST /api/stripe/checkout
 * Body: { billingInterval: 'month' | 'year', propertyCount?: number, propertyId?: string }
 * Headers: Authorization: Bearer <Supabase access token>
 *
 * Δημιουργεί Stripe Checkout για την ενιαία συνδρομή ανά κατάλυμα, όταν ο οικοδεσπότης πατά «Δημοσίευση καταλύματος».
 * - Τιμή: €5/μήνα ή €50/έτος ανά κατάλυμα. Χωρίς αυτόματη δωρεάν δοκιμή όταν δεν χρησιμοποιείται κωδικός.
 * - Κωδικοί προσφοράς: ενεργοί (allow_promotion_codes). Ένα coupon 100% με διάρκεια «once» στο Stripe
 *   δίνει δωρεάν τον πρώτο μήνα, που ξεκινά τη στιγμή ολοκλήρωσης του Checkout (η συνδρομή γίνεται αμέσως `active`).
 * - Η κάρτα ζητείται πάντα (payment_method_collection: 'always'), ακόμη κι αν το πρώτο τιμολόγιο είναι €0,
 *   ώστε η χρέωση να συνεχίσει αυτόματα μετά τον δωρεάν μήνα — αλλιώς η συνδρομή γίνεται past_due/canceled και κλειδώνει.
 */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Απαιτείται σύνδεση για την αγορά συνδρομής.' }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const rawInterval = body.billingInterval ?? body.interval ?? body.plan;
    const billingInterval =
      rawInterval === 'yearly' ? 'year' : rawInterval === 'monthly' ? 'month' : rawInterval;
    if (!isBillingInterval(billingInterval)) {
      return NextResponse.json({ error: 'Μη έγκυρο πλάνο. Επιλέξτε μηνιαίο ή ετήσιο.' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Η υπηρεσία πληρωμών δεν έχει ρυθμιστεί.' }, { status: 500 });
    }

    const { data: existing } = await admin
      .from('host_subscriptions')
      .select('subscription_status, stripe_customer_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (isActiveSubscriptionStatus(existing?.subscription_status as string | null)) {
      return NextResponse.json({ error: 'Έχετε ήδη ενεργή συνδρομή.' }, { status: 409 });
    }

    // Η ποσότητα δεν μπορεί να είναι μικρότερη από τα καταλύματα που ήδη έχει ο οικοδεσπότης.
    const ownedProperties = await countHostProperties(user.id);
    const quantity = clampQuantity(body.propertyCount, ownedProperties);

    let propertyId = typeof body.propertyId === 'string' ? body.propertyId : '';
    if (propertyId) {
      const { data: owned } = await admin
        .from('properties')
        .select('id')
        .eq('id', propertyId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!owned) propertyId = '';
    }

    const metadata = {
      userId: user.id,
      propertyId,
      propertyCount: String(quantity),
      billingInterval,
    };

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, '');
    const lineItem = await buildLineItem(billingInterval, quantity);
    const customerId = (existing?.stripe_customer_id as string | null) || null;

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [lineItem],
      client_reference_id: user.id,
      ...(customerId ? { customer: customerId } : { customer_email: user.email ?? undefined }),
      metadata,
      subscription_data: { metadata },
      // Κωδικοί προσφοράς (π.χ. 1 μήνας δωρεάν) εισάγονται απευθείας στη σελίδα του Stripe Checkout.
      allow_promotion_codes: true,
      payment_method_collection: 'always',
      locale: 'el',
      success_url: `${appUrl}/admin?session_id={CHECKOUT_SESSION_ID}&upgraded=true`,
      cancel_url: `${appUrl}/admin?canceled=true`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error: unknown) {
    console.error('Stripe Checkout Error:', error);
    const message = error instanceof Error ? error.message : 'Σφάλμα δημιουργίας πληρωμής.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
