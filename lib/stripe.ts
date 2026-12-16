import Stripe from 'stripe';
import { BILLING_CURRENCY, PRICE_PER_PROPERTY_CENTS, type BillingInterval } from '@/lib/billing';

const apiKey = process.env.STRIPE_SECRET_KEY || 'sk_test_dummy_key_for_build';

// Χρησιμοποιείται η έκδοση API που συνοδεύει το εγκατεστημένο Stripe SDK,
// ώστε οι τύποι TypeScript να ταιριάζουν με τις πραγματικές απαντήσεις.
export const stripe = new Stripe(apiKey, {
  appInfo: {
    name: 'Hostkey Platform',
    version: '1.0.0',
  },
});

export const PRODUCT_NAME = 'Hostkey — Συνδρομή ανά κατάλυμα';

/**
 * Επιστρέφει το line item για το Checkout.
 * Αν έχει οριστεί Price ID (STRIPE_PRICE_MONTHLY_ID / STRIPE_PRICE_YEARLY_ID) και ταιριάζει
 * με την τιμή του ενιαίου πλάνου (€5/μήνα ή €50/έτος σε EUR), χρησιμοποιείται αυτό.
 * Διαφορετικά δημιουργείται inline τιμή με `price_data`, ώστε να μη χρεωθεί ποτέ λάθος ποσό.
 */
export async function buildLineItem(
  interval: BillingInterval,
  quantity: number,
): Promise<Stripe.Checkout.SessionCreateParams.LineItem> {
  const expected = PRICE_PER_PROPERTY_CENTS[interval];
  const priceId =
    interval === 'year' ? process.env.STRIPE_PRICE_YEARLY_ID : process.env.STRIPE_PRICE_MONTHLY_ID;

  if (priceId) {
    try {
      const price = await stripe.prices.retrieve(priceId);
      const matches =
        price.active &&
        price.currency === BILLING_CURRENCY &&
        price.unit_amount === expected &&
        price.recurring?.interval === interval &&
        (price.recurring?.interval_count ?? 1) === 1;
      if (matches) {
        return { price: price.id, quantity };
      }
      console.warn(
        `[stripe] Price ${priceId} does not match the ${interval} plan (${expected} ${BILLING_CURRENCY}); falling back to price_data.`,
      );
    } catch (err) {
      console.warn(`[stripe] Could not retrieve price ${priceId}; falling back to price_data.`, err);
    }
  }

  return {
    quantity,
    price_data: {
      currency: BILLING_CURRENCY,
      unit_amount: expected,
      recurring: { interval },
      product_data: {
        name: PRODUCT_NAME,
        description:
          interval === 'year'
            ? '€50 ανά κατάλυμα / έτος — πλήρης πρόσβαση σε όλες τις λειτουργίες'
            : '€5 ανά κατάλυμα / μήνα — πλήρης πρόσβαση σε όλες τις λειτουργίες',
      },
    },
  };
}
