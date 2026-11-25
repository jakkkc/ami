-- STEP 2 OF 2: CLEAR ALL TEST PURCHASES. DESTRUCTIVE AND CANNOT BE UNDONE.
-- Run clear-test-data-preview.sql first and check that every row is a test purchase.
-- Optional safety net: in the admin, open Ticketing > All Tickets > Export CSV to keep a copy first.
--
-- DELETES: every ticket (pending, valid, used, rejected) and every M-Pesa STK transaction record.
-- KEEPS:   events (brands), ticket types and prices, gallery, products, inquiries, admin accounts.
-- RESETS:  each ticket type's "sold" counter, so every ticket type shows full availability again.
--
-- TRUNCATE on both tables in one statement works even if they reference each other.
-- It will stop with an error (and delete nothing) if some other table depends on them.

begin;

truncate table public.mpesa_transactions, public.tickets;

-- Recount sold tickets from what remains (nothing, after the truncate) so availability is correct.
update public.ticket_types tt
set quantity_sold = (
  select count(*)
  from public.tickets t
  where t.ticket_type_id = tt.id
    and t.status in ('valid', 'used')
);

commit;

-- AFTER RUNNING: run clear-test-data-preview.sql again. Tickets and transactions should both show 0,
-- and ticket types and events should still show their counts.
