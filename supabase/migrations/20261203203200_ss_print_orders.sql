create sequence public.rep_print_order_number_seq start 100;
grant usage on sequence public.rep_print_order_number_seq to service_role;

create table public.rep_print_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('SS-ORD-' || lpad(nextval('public.rep_print_order_number_seq')::text, 6, '0')),
  rep_id uuid not null references public.reps(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'paid', 'checkout_failed', 'expired')),
  livemode boolean not null,
  amount_cents integer not null check (amount_cents > 0),
  item_count integer not null check (item_count > 0),
  cart_version jsonb not null,
  ship_address jsonb not null,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  paid_at timestamptz,
  paid_via text check (paid_via in ('webhook','success_page')),
  created_at timestamptz not null default now(),
  approver_email_claimed_at timestamptz,
  approver_email_status text check (approver_email_status in ('claimed','sent','failed')),
  approver_email_attempts integer not null default 0,
  fulfillment_email_sent_at timestamptz,
  fulfillment_email_error text,
  printer_approved_at timestamptz,
  printer_approved_by text,
  printer_email_claimed_at timestamptz,
  printer_email_status text check (printer_email_status in ('claimed','sent','failed')),
  printer_email_sent_at timestamptz,
  printer_email_to text,
  printer_email_error text
);

alter table public.rep_print_orders enable row level security;
revoke all on public.rep_print_orders from public, anon, authenticated;
grant select, insert, update on public.rep_print_orders to service_role;
create unique index rep_print_orders_pending_rep_idx
  on public.rep_print_orders (rep_id, livemode) where status = 'pending';
create index rep_print_orders_approval_queue_idx
  on public.rep_print_orders (paid_at) where status = 'paid' and fulfillment_email_sent_at is null;
