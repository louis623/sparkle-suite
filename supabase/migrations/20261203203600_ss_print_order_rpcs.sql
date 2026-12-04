create function public.card_qr_prepare_print_order(p_rep uuid, p_live boolean, p_address jsonb, p_cart jsonb)
returns public.rep_print_orders language plpgsql security invoker set search_path = '' as $$
declare
  parent public.rep_print_orders;
  cart_item public.rep_print_cart_items;
  total integer := 0;
  count_items integer := 0;
  version jsonb := '{}'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_rep::text, 0));
  select * into parent from public.rep_print_orders where rep_id = p_rep and livemode = p_live and status = 'pending';
  if found then return parent; end if;
  for cart_item in select * from public.rep_print_cart_items where rep_id = p_rep order by created_at, id for update loop
    version := version || jsonb_build_object(cart_item.id::text, cart_item.proof_pdf_path);
    count_items := count_items + 1;
    total := total + cart_item.amount_cents;
  end loop;
  if count_items = 0 or version is distinct from p_cart then
    raise exception 'PRINT_CART_CHANGED';
  end if;
  insert into public.rep_print_orders (rep_id, livemode, ship_address, amount_cents, item_count, cart_version)
  values (p_rep, p_live, p_address, total, count_items, version) returning * into parent;
  insert into public.rep_card_print_orders (
    rep_id, quantity, amount_cents, product_type, livemode, destination_url, design_snapshot,
    design_theme, ship_address, proof_pdf_path, proof_front_path, proof_back_path, proof_pdf_sha256,
    details_confirmed_at, qr_scan_confirmed_at, proof_approved_at, postcard_options, order_number, print_order_id, line_no
  )
  select item.rep_id, item.quantity, item.amount_cents, item.product_type, p_live, item.destination_url,
         item.design_snapshot, item.design_theme, p_address, item.proof_pdf_path, item.proof_front_path,
         item.proof_back_path, item.proof_pdf_sha256, item.details_confirmed_at, item.qr_scan_confirmed_at,
         item.proof_approved_at, item.postcard_options,
         case when item.product_type = 'postcards' then null
           else 'SS-CARD-' || lpad(nextval('public.rep_card_order_number_seq')::text, 6, '0') end,
         parent.id, row_number() over (order by item.created_at, item.id)::integer
  from public.rep_print_cart_items item where item.rep_id = p_rep
    and version ->> item.id::text = item.proof_pdf_path;
  return parent;
end;
$$;

create function public.card_qr_finish_print_order(
  p_order uuid, p_number text, p_rep uuid, p_live boolean, p_session text, p_total integer,
  p_items integer, p_intent text, p_via text, p_paid boolean
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  parent public.rep_print_orders;
  updated integer;
begin
  select * into parent from public.rep_print_orders where id = p_order for update;
  if not found or parent.rep_id <> p_rep or parent.order_number <> p_number
    or parent.livemode <> p_live or parent.amount_cents <> p_total or parent.item_count <> p_items
    or parent.stripe_checkout_session_id is distinct from p_session then
    return 'refused';
  end if;
  if parent.status = 'paid' then return 'already_paid'; end if;
  if parent.status <> 'pending' then return 'refused'; end if;
  if not p_paid then
    update public.rep_print_orders set status = 'expired' where id = p_order;
    update public.rep_card_print_orders set status = 'expired' where print_order_id = p_order and status = 'pending';
    return 'expired';
  end if;
  if (select coalesce(sum(amount_cents), 0) from public.rep_card_print_orders
      where print_order_id = p_order and rep_id = p_rep and status = 'pending' and livemode = p_live) <> p_total then
    return 'refused';
  end if;
  update public.rep_print_orders set status = 'paid', paid_at = now(), paid_via = p_via,
    stripe_payment_intent_id = p_intent where id = p_order returning * into parent;
  update public.rep_card_print_orders set status = 'paid', paid_at = parent.paid_at, paid_via = p_via,
    stripe_payment_intent_id = p_intent where print_order_id = p_order and status = 'pending';
  get diagnostics updated = row_count;
  if updated <> p_items then raise exception 'PRINT_ORDER_LINE_MISMATCH'; end if;
  insert into public.card_order_ledger (
    order_id, order_number, rep_id, paid_at, product_type, amount_cents, currency, quantity, livemode,
    stripe_checkout_session_id, stripe_payment_intent_id, print_order_id, print_order_number
  )
  select id, order_number, rep_id, paid_at, product_type, amount_cents, currency, quantity, livemode,
    p_session, p_intent, p_order, parent.order_number from public.rep_card_print_orders where print_order_id = p_order;
  delete from public.rep_print_cart_items where rep_id = p_rep
    and parent.cart_version ->> id::text = proof_pdf_path;
  return 'paid';
end;
$$;

create function public.card_qr_claim_print_order_email(p_order uuid, p_kind text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare updated integer;
begin
  if p_kind = 'approver' then
    update public.rep_print_orders set approver_email_status = 'claimed', approver_email_claimed_at = now(),
      approver_email_attempts = approver_email_attempts + 1
    where id = p_order and status = 'paid' and fulfillment_email_sent_at is null
      and (approver_email_status is distinct from 'claimed' or approver_email_claimed_at < now() - interval '15 minutes');
  elsif p_kind = 'printer' then
    update public.rep_print_orders set printer_email_status = 'claimed', printer_email_claimed_at = now()
    where id = p_order and status = 'paid' and printer_approved_at is not null and printer_email_sent_at is null
      and (printer_email_status is distinct from 'claimed' or printer_email_claimed_at < now() - interval '15 minutes');
  else
    return false;
  end if;
  get diagnostics updated = row_count;
  return updated = 1;
end;
$$;

revoke all on function public.card_qr_prepare_print_order(uuid, boolean, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.card_qr_finish_print_order(uuid, text, uuid, boolean, text, integer, integer, text, text, boolean) from public, anon, authenticated;
revoke all on function public.card_qr_claim_print_order_email(uuid, text) from public, anon, authenticated;
grant execute on function public.card_qr_prepare_print_order(uuid, boolean, jsonb, jsonb) to service_role;
grant execute on function public.card_qr_finish_print_order(uuid, text, uuid, boolean, text, integer, integer, text, text, boolean) to service_role;
grant execute on function public.card_qr_claim_print_order_email(uuid, text) to service_role;
