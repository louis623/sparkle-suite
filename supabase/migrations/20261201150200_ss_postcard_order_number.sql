-- M3: preserve the existing business-card default and sequence. Postcard inserts
-- explicitly pass NULL to bypass the card default and receive a postcard number.
CREATE SEQUENCE public.rep_postcard_order_number_seq START 100 MAXVALUE 999999;
REVOKE ALL ON SEQUENCE public.rep_postcard_order_number_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.rep_postcard_order_number_seq TO service_role;

CREATE FUNCTION public.ss_assign_postcard_order_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.order_number := 'SS-POST-' || lpad(nextval('public.rep_postcard_order_number_seq')::text, 6, '0');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.ss_assign_postcard_order_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ss_assign_postcard_order_number() TO service_role;

CREATE TRIGGER ss_assign_postcard_order_number
BEFORE INSERT ON public.rep_card_print_orders
FOR EACH ROW WHEN (NEW.product_type = 'postcards' AND NEW.order_number IS NULL)
EXECUTE FUNCTION public.ss_assign_postcard_order_number();

ALTER TABLE public.rep_card_print_orders
  ADD CONSTRAINT rep_card_print_orders_number_product_check
  CHECK ((product_type = 'postcards') = (order_number ~ '^SS-POST-[0-9]{6}$'));
NOTIFY pgrst, 'reload schema';
