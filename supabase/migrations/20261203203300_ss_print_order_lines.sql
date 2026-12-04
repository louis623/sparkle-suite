alter table public.rep_card_print_orders
  add column print_order_id uuid references public.rep_print_orders(id) on delete restrict,
  add column line_no integer check (line_no > 0),
  add constraint rep_card_print_orders_parent_line_check
    check ((print_order_id is null) = (line_no is null)),
  add constraint rep_card_print_orders_parent_line_key unique (print_order_id, line_no);

alter table public.rep_card_print_orders drop constraint rep_card_print_orders_status_check;
alter table public.rep_card_print_orders add constraint rep_card_print_orders_status_check
  check (status in ('pending','paid','received','checkout_failed') or
    (status = 'expired' and print_order_id is not null));
