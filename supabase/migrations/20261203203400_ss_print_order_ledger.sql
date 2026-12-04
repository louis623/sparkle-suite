alter table public.card_order_ledger
  add column print_order_id uuid references public.rep_print_orders(id) on delete restrict,
  add column print_order_number text;
create index card_order_ledger_print_order_idx on public.card_order_ledger(print_order_id)
  where print_order_id is not null;
