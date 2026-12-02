-- M2: immutable portrait and front choices from the approved postcard.
ALTER TABLE public.rep_card_print_orders
  ADD COLUMN postcard_options jsonb,
  ADD CONSTRAINT rep_card_print_orders_postcard_options_check
    CHECK ((product_type = 'postcards' AND postcard_options IS NOT NULL)
        OR (product_type = 'business_cards' AND postcard_options IS NULL));
NOTIFY pgrst, 'reload schema';
