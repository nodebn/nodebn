-- Plan expiry and reminders.
-- A paid plan counts while status = 'active' and end_date is empty or in the
-- future; after that the store is treated as Free. A daily job
-- (/api/cron/plans) sends reminders 7 days and 1 day before end_date, ends
-- expired plans and tells the seller. Safe to run more than once.

begin;

-- Each reminder is sent once per paid period.
alter table public.subscriptions add column if not exists reminder_7d_sent_at timestamptz;
alter table public.subscriptions add column if not exists reminder_1d_sent_at timestamptz;
alter table public.subscriptions add column if not exists ended_notice_sent_at timestamptz;

-- Activate or renew a seller's plan from the Supabase SQL editor:
--   select * from activate_plan('seller@example.com', 'starter', 1);   -- 1 month
--   select * from activate_plan('seller@example.com', 'professional', 12);
--   select * from activate_plan('seller@example.com', 'free', 0);      -- back to Free
-- Months are added to any time the seller has left on the same plan.
create or replace function public.activate_plan(p_email text, p_plan text, p_months int)
returns table(email text, plan text, status text, end_date timestamptz)
language plpgsql security definer set search_path = public, auth as $$
declare
  v_user uuid;
  v_sub record;
  v_from timestamptz;
  v_end timestamptz;
begin
  if p_plan not in ('free', 'starter', 'professional', 'enterprise') then
    raise exception 'Unknown plan "%". Use free, starter, professional or enterprise.', p_plan;
  end if;
  if p_plan <> 'free' and (p_months is null or p_months < 1) then
    raise exception 'Give the number of months (1 or more) for a paid plan.';
  end if;

  select id into v_user from auth.users where lower(auth.users.email) = lower(trim(p_email));
  if v_user is null then raise exception 'No seller account with email %', p_email; end if;

  select * into v_sub from subscriptions s where s.user_id = v_user
  order by s.updated_at desc nulls last limit 1;

  if p_plan = 'free' then
    v_end := null;
  else
    -- Renewing the same, still-running plan extends it; otherwise start today.
    v_from := now();
    if v_sub.user_id is not null and v_sub.plan = p_plan and v_sub.status = 'active'
       and v_sub.end_date is not null and v_sub.end_date > now() then
      v_from := v_sub.end_date;
    end if;
    v_end := v_from + make_interval(months => p_months);
  end if;

  if v_sub.user_id is null then
    insert into subscriptions (user_id, plan, status, start_date, end_date, created_at, updated_at)
    values (v_user, p_plan, 'active', now(), v_end, now(), now());
  else
    update subscriptions s set
      plan = p_plan,
      status = 'active',
      start_date = case when v_sub.plan = p_plan and v_sub.status = 'active' then s.start_date else now() end,
      end_date = v_end,
      reminder_7d_sent_at = null,
      reminder_1d_sent_at = null,
      ended_notice_sent_at = null,
      updated_at = now()
    where s.user_id = v_user;
  end if;

  return query
    select p_email, s.plan, s.status, s.end_date from subscriptions s where s.user_id = v_user
    order by s.updated_at desc nulls last limit 1;
end $$;

revoke execute on function public.activate_plan(text, text, int) from public, anon, authenticated;
grant execute on function public.activate_plan(text, text, int) to service_role;

commit;
