-- Hostkey: ενιαία συνδρομή ανά κατάλυμα (χωρίς δωρεάν δοκιμή)
-- Εκτελέστε στο Supabase SQL Editor. Είναι ασφαλές να εκτελεστεί ξανά (idempotent).

create table if not exists public.host_subscriptions (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  subscription_status    text        not null default 'incomplete',  -- active | past_due | canceled | unpaid | incomplete | ...
  plan_tier              text        not null default 'free',        -- 'pro' όταν η συνδρομή είναι active ή trialing (δωρεάν μήνας με κωδικό)
  billing_interval       text        check (billing_interval in ('month', 'year')),
  quantity               integer     check (quantity is null or quantity >= 0),  -- πλήθος καταλυμάτων που καλύπτονται
  stripe_customer_id     text,
  stripe_subscription_id text unique,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean     not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists host_subscriptions_customer_idx
  on public.host_subscriptions (stripe_customer_id);

-- Οι εγγραφές γράφονται ΜΟΝΟ από τον server (service role: webhook / API routes).
-- Ο οικοδεσπότης μπορεί μόνο να διαβάσει τη δική του εγγραφή.
alter table public.host_subscriptions enable row level security;

drop policy if exists "Hosts can read own subscription" on public.host_subscriptions;
create policy "Hosts can read own subscription"
  on public.host_subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Δεν δημιουργούνται policies insert/update/delete για authenticated/anon,
-- άρα οι οικοδεσπότες δεν μπορούν να ενεργοποιήσουν μόνοι τους συνδρομή.
