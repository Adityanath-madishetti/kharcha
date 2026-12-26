-- Kharcha schema. Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Every table is owned by one user and locked down with RLS: a signed-in user
-- reads and writes only their own rows. The anon role gets nothing.
-- "Grant API access automatically" was left off for this project, so the
-- grants to `authenticated` below are what expose these tables to the API.

-- ── profiles ────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  preferred_language text not null default 'te-IN',
  show_english       boolean not null default false,
  created_at         timestamptz not null default now()
);

-- ── budgets: one amount per user per month ──────────────────────────────────
create table if not exists public.budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month      date not null check (month = date_trunc('month', month)::date),
  amount     numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, month)
);

-- ── receipts: one row per confirmed expense, however it was captured ───────
create table if not exists public.receipts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source       text not null check (source in ('photo', 'voice', 'manual')),
  source_type  text,                    -- Doc AI's guess: handwritten_slip, printed_receipt, …
  merchant     text,
  merchant_en  text,                    -- Sarvam Translate; original never overwritten
  receipt_date date,
  total        numeric(12, 2) not null check (total >= 0),
  image_path   text,                    -- Supabase Storage path, when kept
  raw          jsonb,                   -- the draft as confirmed by the user, for debugging
  created_at   timestamptz not null default now()
);
create index if not exists receipts_user_date_idx on public.receipts (user_id, receipt_date desc);

-- ── line_items: user_id is copied in so RLS and price queries skip a join ──
create table if not exists public.line_items (
  id              uuid primary key default gen_random_uuid(),
  receipt_id      uuid not null references public.receipts (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position        int  not null default 0,
  description     text not null,        -- as written, original script
  description_en  text,                 -- Sarvam Translate
  normalized_name text,                 -- price-memory key, derived from description_en
  quantity        text,
  unit_price      numeric(12, 2),
  amount          numeric(12, 2),
  category        text,
  is_corrected    boolean not null default false
);
create index if not exists line_items_receipt_idx on public.line_items (receipt_id);
create index if not exists line_items_price_idx on public.line_items (user_id, normalized_name);

-- ── knowledge: commitments, goals, context and targets in one table ────────
create table if not exists public.knowledge (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('commitment', 'goal', 'context', 'target')),
  raw_text     text not null,           -- what the user actually said
  label        text,
  amount       numeric(12, 2),
  due_day      int check (due_day between 1 and 31),
  target_date  date,
  category     text,                    -- targets only
  is_suggested boolean not null default false,
  active       boolean not null default true,
  source       text check (source in ('voice', 'text')),
  created_at   timestamptz not null default now()
);
create index if not exists knowledge_user_idx on public.knowledge (user_id) where active;

-- ── RLS: own rows only ──────────────────────────────────────────────────────
alter table public.profiles   enable row level security;
alter table public.budgets    enable row level security;
alter table public.receipts   enable row level security;
alter table public.line_items enable row level security;
alter table public.knowledge  enable row level security;

-- profiles is keyed by id rather than user_id.
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['budgets', 'receipts', 'line_items', 'knowledge'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- A line item may only point at a receipt the same user owns.
drop policy if exists "item belongs to own receipt" on public.line_items;
create policy "item belongs to own receipt" on public.line_items
  as restrictive for insert to authenticated
  with check (exists (
    select 1 from public.receipts r
    where r.id = receipt_id and r.user_id = (select auth.uid())
  ));

-- ── API access: signed-in users only ────────────────────────────────────────
revoke all on public.profiles, public.budgets, public.receipts,
              public.line_items, public.knowledge from anon;
grant select, insert, update, delete
  on public.profiles, public.budgets, public.receipts,
     public.line_items, public.knowledge
  to authenticated;

-- ── Dec 26: categories (D26) ─────────────────────────────────────────────────
-- One fixed list, shared by line items (assigned by Doc AI, editable) and
-- receipts (the main category; chosen by hand for total-only entries).
alter table public.receipts add column if not exists category text;
comment on column public.receipts.category is 'Main category: chosen by the user for total-only entries, else the category with the most spend among the items';
alter table public.receipts drop constraint if exists receipts_category_check;
alter table public.receipts add constraint receipts_category_check check (category is null or category in ('groceries','vegetables','dining','transport','fuel','bills','rent','shopping','health','education','entertainment','other'));
alter table public.line_items drop constraint if exists line_items_category_check;
alter table public.line_items add constraint line_items_category_check check (category is null or category in ('groceries','vegetables','dining','transport','fuel','bills','rent','shopping','health','education','entertainment','other'));

-- ── Dec 26: the knowledge layer ("Knows you") ────────────────────────────────
-- paid_month: the month a payment was last marked paid (first of the month), so
-- it stops counting against "left to spend" until next month.
alter table public.knowledge add column if not exists paid_month date;
alter table public.knowledge drop constraint if exists knowledge_paid_month_check;
alter table public.knowledge add constraint knowledge_paid_month_check check (paid_month is null or paid_month = date_trunc('month', paid_month)::date);
alter table public.knowledge drop constraint if exists knowledge_amount_check;
alter table public.knowledge add constraint knowledge_amount_check check (amount is null or (amount > 0 and amount <= 1000000000));
alter table public.knowledge drop constraint if exists knowledge_category_check;
alter table public.knowledge add constraint knowledge_category_check check (category is null or category in ('groceries','vegetables','dining','transport','fuel','bills','rent','shopping','health','education','entertainment','other'));
alter table public.knowledge drop constraint if exists knowledge_text_length_check;
alter table public.knowledge add constraint knowledge_text_length_check check (char_length(raw_text) <= 1000 and char_length(coalesce(label, '')) <= 120);
