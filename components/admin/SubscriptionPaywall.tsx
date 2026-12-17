'use client';

import { HostkeyMark } from '@/components/HostkeyLogo';
import { upper } from '@/lib/greek';
import { useState } from 'react';
import { Check, CreditCard, Loader2, Minus, Plus, ShieldCheck, Tag } from 'lucide-react';
import {
  MAX_PROPERTY_QUANTITY,
  PRICE_PER_PROPERTY_CENTS,
  formatEuro,
  totalCents,
  type BillingInterval,
} from '@/lib/billing';

interface SubscriptionPaywallProps {
  /** Καταλύματα που ήδη ανήκουν στον οικοδεσπότη (ελάχιστη ποσότητα). */
  ownedProperties: number;
  /** Κατάσταση προηγούμενης συνδρομής, αν υπάρχει (π.χ. past_due, canceled). */
  previousStatus?: string | null;
  redirecting: boolean;
  onCheckout: (interval: BillingInterval, quantity: number) => void;
}

const INCLUDED_FEATURES = [
  'Ψηφιακός οδηγός επισκεπτών σε 4 γλώσσες (EL, EN, FR, DE)',
  'Άφιξη, check-in/out, Wi-Fi & οδηγός σπιτιού με φωτογραφίες',
  'Παραλίες, προτάσεις & σημεία ενδιαφέροντος με καιρό/άνεμο',
  'Ενοικιάσεις αυτοκινήτων & transfers με δικά σας links',
  'AI Βοηθός Επισκεπτών 24/7',
  'Αυτόματη μετάφραση όλων των κειμένων',
];

function statusMessage(status?: string | null): string | null {
  switch (status) {
    case 'past_due':
    case 'unpaid':
      return 'Η τελευταία πληρωμή της συνδρομής σας απέτυχε. Ενημερώστε τον τρόπο πληρωμής ή ξεκινήστε νέα συνδρομή.';
    case 'canceled':
    case 'incomplete_expired':
      return 'Η συνδρομή σας έχει λήξει. Ανανεώστε τη για να ενεργοποιηθούν ξανά οι οδηγοί σας.';
    case 'incomplete':
      return 'Η πληρωμή της συνδρομής δεν ολοκληρώθηκε. Δοκιμάστε ξανά.';
    case 'paused':
      return 'Η συνδρομή σας είναι σε παύση (π.χ. έληξε η δωρεάν περίοδος χωρίς τρόπο πληρωμής).';
    default:
      return null;
  }
}

export default function SubscriptionPaywall({
  ownedProperties,
  previousStatus,
  redirecting,
  onCheckout,
}: SubscriptionPaywallProps) {
  const minQuantity = Math.max(1, ownedProperties);
  const [interval, setBillingInterval] = useState<BillingInterval>('year');
  const [requestedQuantity, setQuantity] = useState<number>(minQuantity);
  // Ποτέ λιγότερα από τα καταλύματα που ήδη υπάρχουν.
  const quantity = Math.max(requestedQuantity, minQuantity);

  const monthlyTotal = totalCents('month', quantity);
  const yearlyTotal = totalCents('year', quantity);
  const yearlySavings = monthlyTotal * 12 - yearlyTotal;
  const selectedTotal = interval === 'year' ? yearlyTotal : monthlyTotal;
  const perLabel = interval === 'year' ? 'έτος' : 'μήνα';
  const warning = statusMessage(previousStatus);

  const setQty = (value: number) => setQuantity(Math.min(Math.max(value, minQuantity), MAX_PROPERTY_QUANTITY));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8">
      <div className="overflow-hidden rounded-3xl border border-stone-200/70 bg-white shadow-xl shadow-stone-900/5">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-100">
            <HostkeyMark className="h-5 w-5 text-white" />
            <span>{upper('Συνδρομή Hostkey')}</span>
          </div>
          <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Ενεργοποιήστε τους οδηγούς σας</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-emerald-50/90">
            Μία απλή συνδρομή ανά κατάλυμα — όλες οι λειτουργίες περιλαμβάνονται, χωρίς έξτρα χρεώσεις ή πρόσθετα.
          </p>
        </div>

        <div className="flex flex-col gap-6 p-6 sm:p-8">
          {warning && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              {warning}
            </div>
          )}

          {/* Επιλογή πλάνου */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setBillingInterval('month')}
              aria-pressed={interval === 'month'}
              className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                interval === 'month'
                  ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-600/20'
                  : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              <span className="text-xs font-semibold text-stone-500">Μηνιαίο</span>
              <span className="mt-1 text-2xl font-bold text-stone-900">
                {formatEuro(PRICE_PER_PROPERTY_CENTS.month)}
                <span className="text-xs font-normal text-stone-500"> / κατάλυμα / μήνα</span>
              </span>
              <span className="mt-1 text-xs text-stone-500">Ακύρωση οποιαδήποτε στιγμή</span>
            </button>

            <button
              type="button"
              onClick={() => setBillingInterval('year')}
              aria-pressed={interval === 'year'}
              className={`relative flex flex-col rounded-2xl border p-4 text-left transition-all ${
                interval === 'year'
                  ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-600/20'
                  : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              <span className="absolute -top-2.5 right-3 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                2 μήνες δώρο
              </span>
              <span className="text-xs font-semibold text-stone-500">Ετήσιο</span>
              <span className="mt-1 text-2xl font-bold text-stone-900">
                {formatEuro(PRICE_PER_PROPERTY_CENTS.year)}
                <span className="text-xs font-normal text-stone-500"> / κατάλυμα / έτος</span>
              </span>
              <span className="mt-1 text-xs text-stone-500">
                Εξοικονομείτε {formatEuro(PRICE_PER_PROPERTY_CENTS.month * 12 - PRICE_PER_PROPERTY_CENTS.year)} ανά κατάλυμα
              </span>
            </button>
          </div>

          {/* Πλήθος καταλυμάτων */}
          <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/80 bg-stone-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-stone-900">Αριθμός καταλυμάτων</p>
              <p className="text-xs text-stone-500">
                {ownedProperties > 0
                  ? `Έχετε ήδη ${ownedProperties} ${ownedProperties === 1 ? 'κατάλυμα' : 'καταλύματα'} — η συνδρομή πρέπει να τα καλύπτει όλα.`
                  : 'Πόσα καταλύματα θέλετε να καταχωρήσετε;'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQty(quantity - 1)}
                disabled={quantity <= minQuantity}
                aria-label="Λιγότερα καταλύματα"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={minQuantity}
                max={MAX_PROPERTY_QUANTITY}
                value={quantity}
                onChange={(e) => setQty(parseInt(e.target.value, 10) || minQuantity)}
                aria-label="Αριθμός καταλυμάτων"
                className="h-9 w-16 rounded-xl border border-stone-200 bg-white text-center text-sm font-bold text-stone-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => setQty(quantity + 1)}
                disabled={quantity >= MAX_PROPERTY_QUANTITY}
                aria-label="Περισσότερα καταλύματα"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Υπολογισμός */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-emerald-950">
                {quantity} {quantity === 1 ? 'κατάλυμα' : 'καταλύματα'} × {formatEuro(PRICE_PER_PROPERTY_CENTS[interval])} / {perLabel}
              </span>
              <span className="text-2xl font-black text-emerald-900">
                {formatEuro(selectedTotal)}
                <span className="text-xs font-semibold text-emerald-800"> / {perLabel}</span>
              </span>
            </div>
            {interval === 'year' && yearlySavings > 0 && (
              <p className="mt-1 text-xs font-medium text-emerald-800">
                Εξοικονόμηση {formatEuro(yearlySavings)} τον χρόνο σε σχέση με το μηνιαίο πλάνο ({formatEuro(monthlyTotal * 12)}).
              </p>
            )}
            <p className="mt-1 text-[11px] text-emerald-900/70">
              Χωρίς αυτόματη δωρεάν δοκιμή — η χρέωση ξεκινά άμεσα, εκτός αν χρησιμοποιήσετε κωδικό προσφοράς.
            </p>
          </div>

          {/* Κωδικός προσφοράς — εισάγεται στη σελίδα πληρωμής του Stripe */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <Tag className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs leading-relaxed text-amber-950">
              <span className="font-bold">Έχετε κωδικό προσφοράς;</span> Πατήστε «Προσθήκη κωδικού προσφοράς» στη σελίδα
              πληρωμής του Stripe. Με κωδικό 1 μήνα δωρεάν, ο δωρεάν μήνας ξεκινά από τη δημοσίευση και το κατάλυμα γίνεται
              live αμέσως. Η κάρτα σας χρεώνεται μόνο μετά το τέλος του δωρεάν μήνα.
            </p>
          </div>

          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {INCLUDED_FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-xs font-medium text-stone-700">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onCheckout(interval, quantity)}
            disabled={redirecting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white shadow-md transition-opacity disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #10B981, #047857)' }}
          >
            {redirecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            {redirecting ? 'Μετάβαση στο Stripe…' : `Συνέχεια στην πληρωμή — ${formatEuro(selectedTotal)} / ${perLabel}`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Ασφαλής πληρωμή μέσω Stripe. Μπορείτε να ακυρώσετε οποιαδήποτε στιγμή.
          </p>
        </div>
      </div>
    </div>
  );
}
