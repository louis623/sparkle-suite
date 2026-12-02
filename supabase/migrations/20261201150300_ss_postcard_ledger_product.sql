-- M4: distinguish postcard revenue in the money-only ledger.
ALTER TABLE public.card_order_ledger
  ADD COLUMN product_type text NOT NULL DEFAULT 'business_cards',
  ADD CONSTRAINT card_order_ledger_product_type_check
    CHECK (product_type IN ('business_cards', 'postcards'));
NOTIFY pgrst, 'reload schema';
