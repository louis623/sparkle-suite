-- M1: existing orders keep the business-card product.
ALTER TABLE public.rep_card_print_orders
  ADD COLUMN product_type text NOT NULL DEFAULT 'business_cards',
  ADD CONSTRAINT rep_card_print_orders_product_type_check
    CHECK (product_type IN ('business_cards', 'postcards'));
-- Keep the locked card prices in the database. Checkout and fulfillment enforce
-- the current postcard pack amounts from the postcard pricing module.
ALTER TABLE public.rep_card_print_orders
  DROP CONSTRAINT rep_card_print_orders_amount_check,
  ADD CONSTRAINT rep_card_print_orders_amount_check CHECK (
    (product_type = 'business_cards' AND
      ((quantity = 500 AND amount_cents = 10000) OR (quantity = 1000 AND amount_cents = 12000)))
    OR
    (product_type = 'postcards' AND amount_cents > 0)
  );
NOTIFY pgrst, 'reload schema';
