-- New plans: Free / Pro (BND 15) / Business (BND 45), a 14-day Pro trial for
-- new sellers, and the admin seller list. Safe to run more than once.

begin;

-- 1. Plan names. Old names map to the new plans.
alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
update public.subscriptions set plan = 'pro', updated_at = now() where plan = 'starter';
update public.subscriptions set plan = 'business', updated_at = now() where plan in ('professional', 'enterprise');
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan in ('free', 'pro', 'business'));

-- 2. Allow 'expired' (the daily plan check sets it when a plan ends).
alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check
  check (status in ('active', 'expired', 'canceled', 'past_due'));

-- 3. Trials, and sellers who keep free order alerts.
alter table public.subscriptions add column if not exists is_trial boolean not null default false;
alter table public.subscriptions add column if not exists free_alerts boolean not null default false;

-- Order alerts are now a paid feature. Sellers who already turned them on keep them.
update public.subscriptions s set free_alerts = true
where not s.free_alerts and exists (select 1 from public.push_subscriptions p where p.user_id = s.user_id);

-- 4. New sellers start with a 14-day Pro trial, which ends by itself.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status, start_date, end_date, is_trial)
  values (new.id, 'pro', 'active', now(), now() + interval '14 days', true)
  on conflict (user_id) do nothing;

  return new;
end $$;

-- 5. activate_plan: new plan names (old names still accepted); a paid
-- activation ends any trial.
create or replace function public.activate_plan(p_email text, p_plan text, p_months int)
returns table(email text, plan text, status text, end_date timestamptz)
language plpgsql security definer set search_path = public, auth as $$
declare
  v_user uuid;
  v_sub record;
  v_plan text;
  v_from timestamptz;
  v_end timestamptz;
begin
  v_plan := case lower(trim(p_plan))
    when 'starter' then 'pro'
    when 'professional' then 'business'
    when 'enterprise' then 'business'
    else lower(trim(p_plan)) end;
  if v_plan not in ('free', 'pro', 'business') then
    raise exception 'Unknown plan "%". Use free, pro or business.', p_plan;
  end if;
  if v_plan <> 'free' and (p_months is null or p_months < 1) then
    raise exception 'Give the number of months (1 or more) for a paid plan.';
  end if;

  select id into v_user from auth.users where lower(auth.users.email) = lower(trim(p_email));
  if v_user is null then raise exception 'No seller account with email %', p_email; end if;

  select * into v_sub from subscriptions s where s.user_id = v_user
  order by s.updated_at desc nulls last limit 1;

  if v_plan = 'free' then
    v_end := null;
  else
    -- Renewing the same, still-running paid plan extends it; otherwise
    -- (new plan, or ending a trial) it starts today.
    v_from := now();
    if v_sub.user_id is not null and v_sub.plan = v_plan and v_sub.status = 'active'
       and not coalesce(v_sub.is_trial, false)
       and v_sub.end_date is not null and v_sub.end_date > now() then
      v_from := v_sub.end_date;
    end if;
    v_end := v_from + make_interval(months => p_months);
  end if;

  if v_sub.user_id is null then
    insert into subscriptions (user_id, plan, status, start_date, end_date, is_trial, created_at, updated_at)
    values (v_user, v_plan, 'active', now(), v_end, false, now(), now());
  else
    update subscriptions s set
      plan = v_plan,
      status = 'active',
      is_trial = false,
      start_date = case when v_sub.plan = v_plan and v_sub.status = 'active' and not coalesce(v_sub.is_trial, false)
                        then s.start_date else now() end,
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

-- 6. Seller list for the admin page (server only).
create or replace function public.admin_seller_list()
returns table(
  user_id uuid, email text, signed_up timestamptz,
  store_name text, store_slug text,
  plan text, status text, end_date timestamptz, is_trial boolean, free_alerts boolean,
  products bigint, orders_30d bigint, last_order timestamptz
)
language sql stable security definer set search_path = public, auth as $$
  select u.id, u.email::text, u.created_at,
         st.name, st.slug,
         coalesce(s.plan, 'free'), coalesce(s.status, 'active'), s.end_date,
         coalesce(s.is_trial, false), coalesce(s.free_alerts, false),
         (select count(*) from products p where p.store_id = st.id),
         (select count(*) from orders o where o.store_id = st.id and o.created_at > now() - interval '30 days'),
         (select max(o.created_at) from orders o where o.store_id = st.id)
  from auth.users u
  left join lateral (select * from stores x where x.owner_id = u.id order by x.created_at limit 1) st on true
  left join subscriptions s on s.user_id = u.id
  order by u.created_at desc
$$;

revoke execute on function public.admin_seller_list() from public, anon, authenticated;
grant execute on function public.admin_seller_list() to service_role;

commit;
