import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

let cached: SupabaseClient | null | undefined;

/**
 * Supabase client με service role — ΜΟΝΟ για κώδικα server (API routes, server components).
 * Επιστρέφει null αν λείπουν οι μεταβλητές περιβάλλοντος.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  cached =
    url && serviceKey
      ? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  return cached;
}

/** Επαληθεύει το Supabase access token (Authorization: Bearer …) και επιστρέφει τον χρήστη. */
export async function getUserFromRequest(req: Request): Promise<User | null> {
  const header = req.headers.get('authorization') || '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

/** Πλήθος καταλυμάτων που ανήκουν στον οικοδεσπότη. */
export async function countHostProperties(userId: string): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin) return 0;
  const { count, error } = await admin
    .from('properties')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw new Error(`Αδυναμία καταμέτρησης καταλυμάτων: ${error.message}`);
  return count ?? 0;
}
