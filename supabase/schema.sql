-- Aurevial Supabase schema. Safe to re-run; all user-owned rows are protected by RLS.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  theme_preference text check (theme_preference in ('system', 'light', 'dark')),
  language_preference text not null default 'de' check (language_preference in ('de', 'en', 'ru')),
  default_currency text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ticker text not null,
  note text,
  created_at timestamptz not null default now(),
  constraint watchlist_items_user_ticker_unique unique (user_id, ticker)
);

create index if not exists watchlist_items_user_created_idx
  on public.watchlist_items (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.watchlist_items enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "watchlist_select_own" on public.watchlist_items;
create policy "watchlist_select_own" on public.watchlist_items
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "watchlist_insert_own" on public.watchlist_items;
create policy "watchlist_insert_own" on public.watchlist_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "watchlist_update_own" on public.watchlist_items;
create policy "watchlist_update_own" on public.watchlist_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "watchlist_delete_own" on public.watchlist_items;
create policy "watchlist_delete_own" on public.watchlist_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep profile queries valid after email-confirmation sign-ups too.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Modular personalized News-Hub subscriptions (DE / EN / RU + topics). Safe to re-run.
create table if not exists public.user_news_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  subscribed_topics text[] not null default array['macro', 'equities', 'tech_ai', 'dach_eu', 'us_markets']::text[],
  subscribed_languages text[] not null default array['de', 'en']::text[],
  updated_at timestamptz not null default now(),
  constraint user_news_preferences_languages_nonempty check (cardinality(subscribed_languages) >= 1),
  constraint user_news_preferences_languages_allowed check (
    subscribed_languages <@ array['de', 'en', 'ru']::text[]
  ),
  constraint user_news_preferences_topics_allowed check (
    subscribed_topics <@ array[
      'macro',
      'equities',
      'tech_ai',
      'crypto',
      'energy_commodities',
      'dach_eu',
      'us_markets',
      'geopolitics'
    ]::text[]
  )
);

grant select, insert, update, delete on table public.user_news_preferences to authenticated;

alter table public.user_news_preferences enable row level security;

drop policy if exists "news_preferences_select_own" on public.user_news_preferences;
create policy "news_preferences_select_own" on public.user_news_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "news_preferences_insert_own" on public.user_news_preferences;
create policy "news_preferences_insert_own" on public.user_news_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "news_preferences_update_own" on public.user_news_preferences;
create policy "news_preferences_update_own" on public.user_news_preferences
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "news_preferences_delete_own" on public.user_news_preferences;
create policy "news_preferences_delete_own" on public.user_news_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);

-- UI language preference migration for existing profiles tables. Safe to re-run.
alter table public.profiles
  add column if not exists language_preference text not null default 'de';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_language_preference_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_language_preference_check
      check (language_preference in ('de', 'en', 'ru'));
  end if;
end
$$;

grant select, insert, update on table public.profiles to authenticated;

-- Server-side input limits (mirror backend/core/security.py). NOT VALID: enforced for new writes
-- without failing on legacy rows; run `alter table ... validate constraint ...` once data is clean.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'watchlist_items_ticker_format_check'
      and conrelid = 'public.watchlist_items'::regclass
  ) then
    alter table public.watchlist_items
      add constraint watchlist_items_ticker_format_check
      check (ticker ~ '^[A-Z0-9^][A-Z0-9.^=-]{0,14}$' and position('..' in ticker) = 0)
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'watchlist_items_note_length_check'
      and conrelid = 'public.watchlist_items'::regclass
  ) then
    alter table public.watchlist_items
      add constraint watchlist_items_note_length_check
      check (note is null or char_length(note) <= 500)
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_display_name_length_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_display_name_length_check
      check (display_name is null or char_length(display_name) <= 80)
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_default_currency_format_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_default_currency_format_check
      check (default_currency is null or default_currency ~ '^[A-Z]{3}$')
      not valid;
  end if;
end
$$;

