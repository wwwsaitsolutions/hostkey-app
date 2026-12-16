import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import {
  ACTIVE_PLAN_TIER,
  INACTIVE_PLAN_TIER,
  isActiveSubscriptionStatus,
  isBillingInterval,
  type BillingInterval,
} from '@/lib/billing';

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

/** Βρίσκει τον Supabase user_id για μια συνδρομή Stripe (metadata → υπάρχουσα εγγραφή). */
async function resolveUserId(subscription: Stripe.Subscription, hintUserId?: string | null): Promise<string | null> {
  if (hintUserId) return hintUserId;
  const fromMeta = subscription.metadata?.userId;
  if (fromMeta) return fromMeta;

  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const { data: bySub } = await admin
    .from('host_subscriptions')
    .select('user_id')
    .eq('stripe_subscription_id', subscription.id)
    .maybeSingle();
  if (bySub?.user_id) return bySub.user_id as string;

  const customerId = idOf(subscription.customer);
  if (customerId) {
    const { data: byCustomer } = await admin
      .from('host_subscriptions')
      .select('user_id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();
    if (byCustomer?.user_id) return byCustomer.user_id as string;
  }
  return null;
}

/**
 * Συγχρονίζει την κατάσταση μιας συνδρομής Stripe στον πίνακα `host_subscriptions`.
 * Η συνδρομή διαβάζεται πάντα ξανά από το Stripe, ώστε η Supabase να ακολουθεί την πραγματική κατάσταση
 * ανεξάρτητα από τη σειρά άφιξης των webhooks.
 */
export async function syncSubscriptionToSupabase(
  subscriptionId: string,
  hintUserId?: string | null,
): Promise<{ userId: string | null; status: string }> {
  const admin = getSupabaseAdmin();
  if (!admin) throw new Error('Supabase service role is not configured');

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = await resolveUserId(subscription, hintUserId);
  if (!userId) {
    console.warn(`[billing] No Supabase user found for subscription ${subscription.id}`);
    return { userId: null, status: subscription.status };
  }

  const { data: existing } = await admin
    .from('host_subscriptions')
    .select('stripe_subscription_id, subscription_status')
    .eq('user_id', userId)
    .maybeSingle();
  if (
    existing?.stripe_subscription_id &&
    existing.stripe_subscription_id !== subscription.id &&
    isActiveSubscriptionStatus(existing.subscription_status as string) &&
    !isActiveSubscriptionStatus(subscription.status)
  ) {
    // Παλαιά/ακυρωμένη συνδρομή — δεν αντικαθιστά τη νεότερη ενεργή.
    return { userId, status: existing.subscription_status as string };
  }

  const item = subscription.items.data[0];
  const recurringInterval = item?.price?.recurring?.interval;
  const metaInterval = subscription.metadata?.billingInterval;
  const interval: BillingInterval | null = isBillingInterval(recurringInterval)
    ? recurringInterval
    : isBillingInterval(metaInterval)
      ? metaInterval
      : null;

  const periodEnd = item?.current_period_end ?? null;
  const active = isActiveSubscriptionStatus(subscription.status);

  const row = {
    user_id: userId,
    subscription_status: subscription.status,
    plan_tier: active ? ACTIVE_PLAN_TIER : INACTIVE_PLAN_TIER,
    billing_interval: interval,
    quantity: item?.quantity ?? null,
    stripe_customer_id: idOf(subscription.customer),
    stripe_subscription_id: subscription.id,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end ?? false,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin.from('host_subscriptions').upsert(row, { onConflict: 'user_id' });
  if (error) throw new Error(`Supabase upsert failed: ${error.message}`);

  return { userId, status: subscription.status };
}

/** Το subscription id ενός invoice (υποστηρίζει νέο και παλαιό σχήμα API). */
export function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const fromParent = invoice.parent?.subscription_details?.subscription;
  if (fromParent) return idOf(fromParent);
  const legacy = (invoice as unknown as { subscription?: string | { id: string } | null }).subscription;
  return idOf(legacy ?? null);
}

export { idOf };
