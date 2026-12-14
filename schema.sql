-- Recordatorios: esquema para Supabase
-- Pega todo este archivo en Supabase > SQL Editor > New query y ejecútalo una vez.

create table if not exists public.reminders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  amount       numeric(12, 2),
  due_date     date not null,
  recurrence   text not null default 'none'
               check (recurrence in ('none', 'weekly', 'monthly', 'yearly')),
  category     text,
  notes        text,
  is_done      boolean not null default false,
  last_paid_at timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists reminders_user_due_idx
  on public.reminders (user_id, due_date);

-- Seguridad: cada usuario solo ve y modifica sus propios recordatorios
alter table public.reminders enable row level security;

drop policy if exists "reminders_select_own" on public.reminders;
drop policy if exists "reminders_insert_own" on public.reminders;
drop policy if exists "reminders_update_own" on public.reminders;
drop policy if exists "reminders_delete_own" on public.reminders;

create policy "reminders_select_own" on public.reminders
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "reminders_insert_own" on public.reminders
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "reminders_update_own" on public.reminders
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "reminders_delete_own" on public.reminders
  for delete to authenticated using ((select auth.uid()) = user_id);
