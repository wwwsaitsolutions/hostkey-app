/**
 * Ενιαίο μοντέλο συνδρομής Hostkey (ανά κατάλυμα, χωρίς αυτόματη δωρεάν δοκιμή).
 * Ένας μήνας δωρεάν δίνεται μόνο με κωδικό προσφοράς (promotion code) στο Stripe Checkout.
 * Αυτό το αρχείο δεν περιέχει μυστικά και χρησιμοποιείται τόσο στον client όσο και στον server.
 */

export type BillingInterval = 'month' | 'year';

/** Τιμή ανά κατάλυμα σε λεπτά του ευρώ. */
export const PRICE_PER_PROPERTY_CENTS: Record<BillingInterval, number> = {
  month: 500, // €5 / κατάλυμα / μήνα
  year: 5000, // €50 / κατάλυμα / έτος
};

export const BILLING_CURRENCY = 'eur';

/** Το plan_tier που αποθηκεύεται όταν η συνδρομή είναι ενεργή. */
export const ACTIVE_PLAN_TIER = 'pro';
export const INACTIVE_PLAN_TIER = 'free';

export const MAX_PROPERTY_QUANTITY = 200;

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'month' || value === 'year';
}

/**
 * Καταστάσεις Stripe που δίνουν πρόσβαση/δημοσίευση:
 * - `active`: πληρωμένη συνδρομή ή πρώτος μήνας με 100% έκπτωση από κωδικό προσφοράς (τιμολόγιο €0).
 * - `trialing`: δωρεάν περίοδος (π.χ. 30 ημέρες) που ξεκίνησε από τη «Δημοσίευση καταλύματος».
 * Όλες οι υπόλοιπες (past_due, unpaid, canceled, incomplete, incomplete_expired, paused) κλειδώνουν τη δημοσίευση.
 */
export const ACCESS_GRANTING_STATUSES = ['active', 'trialing'] as const;

export function isActiveSubscriptionStatus(status: string | null | undefined): boolean {
  return status === 'active' || status === 'trialing';
}

export function isTrialingStatus(status: string | null | undefined): boolean {
  return status === 'trialing';
}

export function formatEuro(cents: number): string {
  const value = cents / 100;
  return `€${Number.isInteger(value) ? value.toString() : value.toFixed(2)}`;
}

export function totalCents(interval: BillingInterval, quantity: number): number {
  return PRICE_PER_PROPERTY_CENTS[interval] * Math.max(1, quantity);
}

export function clampQuantity(requested: unknown, minimum: number): number {
  const min = Math.max(1, Math.floor(minimum));
  const n = typeof requested === 'number' ? requested : parseInt(String(requested ?? ''), 10);
  if (!Number.isFinite(n)) return Math.min(min, MAX_PROPERTY_QUANTITY);
  return Math.min(Math.max(Math.floor(n), min), MAX_PROPERTY_QUANTITY);
}

/** Γραμμή του πίνακα `host_subscriptions` στη Supabase. */
export interface HostSubscription {
  user_id: string;
  subscription_status: string | null;
  plan_tier: string | null;
  billing_interval: BillingInterval | null;
  quantity: number | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  updated_at?: string | null;
}
