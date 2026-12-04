create table public.rep_print_cart_items (
  id uuid primary key default gen_random_uuid(),
  rep_id uuid not null references public.reps(id) on delete cascade,
  product_type text not null check (product_type in ('business_cards','postcards')),
  quantity integer not null check (quantity in (500,1000)),
  amount_cents integer generated always as (case
    when product_type = 'postcards' and quantity = 500 then 15000
    when product_type = 'postcards' then 23000
    when quantity = 500 then 10000
    else 12000 end) stored,
  theme_choice text not null,
  design_theme text not null,
  theme_label text not null,
  destination_url text not null,
  design_snapshot jsonb not null,
  postcard_options jsonb,
  details_confirmed_at timestamptz not null,
  qr_scan_confirmed_at timestamptz not null,
  proof_approved_at timestamptz not null,
  proof_pdf_path text not null,
  proof_front_path text not null,
  proof_back_path text not null,
  proof_pdf_sha256 text not null,
  created_at timestamptz not null default now(),
  check ((product_type = 'postcards') = (postcard_options is not null))
);
alter table public.rep_print_cart_items enable row level security;
revoke all on public.rep_print_cart_items from public, anon, authenticated;
grant select on public.rep_print_cart_items to authenticated;
grant select, insert, update, delete on public.rep_print_cart_items to service_role;
create policy rep_print_cart_items_own_read on public.rep_print_cart_items for select to authenticated
  using (rep_id in (select id from public.reps where auth_user_id = (select auth.uid())));
create index rep_print_cart_items_rep_idx on public.rep_print_cart_items(rep_id, created_at, id);
