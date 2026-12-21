-- READ-ONLY security check. Safe to run at any time; it changes nothing.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.

-- 1. Row level security on/off for every table
select 'rls' as check, c.relname as name,
       case when c.relrowsecurity then 'on' else 'OFF' end as detail
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'

union all

-- 2. Every policy on the sensitive tables
select 'policy', tablename || ' / ' || policyname,
       cmd || ' to ' || array_to_string(roles, ',') ||
       ' using(' || coalesce(qual, '-') || ') check(' || coalesce(with_check, '-') || ')'
from pg_policies
where schemaname = 'public'
  and tablename in ('orders', 'order_items', 'subscriptions', 'seller_verification_tokens', 'payments', 'promo_codes')

union all

-- 3. Who can call the order and stock functions
select 'function', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
       case when p.prosecdef then 'SECURITY DEFINER' else 'invoker' end ||
       ' | anon can run: ' || has_function_privilege('anon', p.oid, 'execute') ||
       ' | logged-in can run: ' || has_function_privilege('authenticated', p.oid, 'execute')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('create_order_bypass_rls', 'decrement_product_stock', 'decrement_variant_stock',
                    'debug_decrement_variant_stock', 'decrement_scheduled_stock', 'expire_subscriptions')
order by 1, 2;
