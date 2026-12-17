import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { isActiveSubscriptionStatus } from '@/lib/billing';
import DashboardGrid from '@/components/DashboardGrid';
import { HostkeyBadge } from '@/components/HostkeyLogo';

// Απενεργοποίηση στατικού cache ώστε κάθε αλλαγή στο Admin να φαίνεται ΑΜΕΣΩΣ στο live
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Ο οδηγός ενός καταλύματος οικοδεσπότη είναι διαθέσιμος μόνο με ενεργή συνδρομή.
 * Καταλύματα χωρίς ιδιοκτήτη (δημιουργημένα από τον Master Admin) είναι πάντα διαθέσιμα.
 */
async function isGuideActive(ownerId: string | null | undefined): Promise<boolean> {
  if (!ownerId) return true;
  const admin = getSupabaseAdmin();
  if (!admin) {
    console.error('[guide] SUPABASE_SERVICE_ROLE_KEY missing — cannot verify subscription; serving guide.');
    return true;
  }
  const { data, error } = await admin
    .from('host_subscriptions')
    .select('subscription_status')
    .eq('user_id', ownerId)
    .maybeSingle();
  if (error) {
    // π.χ. ο πίνακας δεν έχει δημιουργηθεί ακόμη — δεν κλείνουμε τους οδηγούς λόγω σφάλματος ρύθμισης.
    console.error('[guide] Subscription lookup failed; serving guide.', error.message);
    return true;
  }
  return isActiveSubscriptionStatus(data?.subscription_status as string | null);
}

function InactiveGuide({ name }: { name: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EC] px-5">
      <div className="w-full max-w-md rounded-3xl border border-stone-200/70 bg-white p-8 text-center shadow-xl shadow-stone-900/5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-2xl">🔒</div>
        <h1 className="mt-4 text-lg font-bold text-stone-900">{name}</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Ο ψηφιακός οδηγός αυτού του καταλύματος δεν είναι διαθέσιμος αυτή τη στιγμή. Επικοινωνήστε με τον οικοδεσπότη σας.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-stone-400">
          This guest guide is currently unavailable. Please contact your host.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 border-t border-stone-100 pt-5 text-[11px] text-stone-400">
          <HostkeyBadge size="xs" />
          <span>
            Powered by <span className="font-semibold text-stone-600">Hostkey</span>
          </span>
        </div>
      </div>
    </main>
  );
}

export default async function PropertyPage({ params }: PageProps) {
  const { slug } = await params;

  // 1. Φόρτωση του διαμερίσματος
  const { data: property, error: propError } = await supabase
    .from('properties')
    .select('*')
    .eq('slug', slug)
    .single();

  if (propError || !property) {
    notFound();
  }

  // 2. Έλεγχος ενιαίας συνδρομής του οικοδεσπότη
  if (!(await isGuideActive(property.user_id as string | null))) {
    return <InactiveGuide name={String(property.name ?? 'Hostkey')} />;
  }

  // 3. Φόρτωση ΜΟΝΟ των προτάσεων του συγκεκριμένου καταλύματος
  const { data: places } = await supabase
    .from('places')
    .select('*')
    .eq('property_id', property.id)
    .order('name', { ascending: true });

  return (
    <main className="min-h-screen bg-[#F7F4EC]">
      <DashboardGrid property={property} places={places || []} />
    </main>
  );
}
