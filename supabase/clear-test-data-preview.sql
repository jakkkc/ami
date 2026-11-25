-- STEP 1 OF 2: PREVIEW. Read-only. Changes nothing.
-- Run this in the Supabase SQL editor to see exactly what clear-test-data.sql would delete.
-- If anything here is a REAL purchase, do not run step 2. Tell me and we will keep those.

select 'tickets (total)' as what, count(*)::text as value from public.tickets
union all
select 'tickets: ' || status, count(*)::text from public.tickets group by status
union all
select 'KES in valid + used tickets', coalesce(sum(price_paid), 0)::text from public.tickets where status in ('valid', 'used')
union all
select 'earliest ticket created', coalesce(min(created_at)::text, '-') from public.tickets
union all
select 'latest ticket created', coalesce(max(created_at)::text, '-') from public.tickets
union all
select 'M-Pesa STK transactions', count(*)::text from public.mpesa_transactions
union all
select 'ticket types (kept)', count(*)::text from public.ticket_types
union all
select 'events/brands (kept)', count(*)::text from public.brands;

-- Optional: to see each ticket row by row, run this on its own instead:
--   select code, buyer_name, buyer_whatsapp, status, price_paid, payment_method, mpesa_code, created_at
--   from public.tickets order by created_at;
