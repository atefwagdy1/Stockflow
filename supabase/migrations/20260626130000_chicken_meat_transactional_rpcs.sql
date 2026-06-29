-- ============================================================================
-- CHICKEN & MEAT — Transactional RPCs (Migration 002)
-- ============================================================================
-- Why RPCs instead of direct table writes from the client:
--   Migration 001's RLS policies answer "is this role allowed to touch this
--   row" — they do NOT answer "is this price correct" or "is there enough
--   stock to sell." Those are business-logic checks that have to run inside
--   one atomic transaction, so they belong in the database, not scattered
--   across client code that could be bypassed or duplicated incorrectly.
--
--   Each function below is SECURITY DEFINER (it bypasses RLS) but re-derives
--   shop_id from current_shop_id()/auth.uid() and manually checks role, so it
--   is just as tenant-safe as RLS — it just also enforces business rules that
--   RLS can't express. At the bottom, we REVOKE the direct write grants that
--   001 gave to `authenticated` on the tables these functions own, so the RPC
--   becomes the only write path.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Internal counter for human-readable, per-shop daily receipt numbers.
-- No grants/policies for `authenticated` at all — only the SECURITY DEFINER
-- functions below ever touch this table.
-- ----------------------------------------------------------------------------
create table public.shop_daily_counters (
  shop_id      uuid not null references public.shops(id) on delete cascade,
  counter_date date not null,
  last_number  bigint not null default 0,
  primary key (shop_id, counter_date)
);
alter table public.shop_daily_counters enable row level security;
-- Intentionally no policies created — default-deny for every client role.

-- ----------------------------------------------------------------------------
-- create_sale(payload)
-- Dual-pricing logic lives here: price is computed server-side from
-- products.pricing_type, never trusted from the client payload.
--
-- payload shape:
-- {
--   "payment_method": "cash" | "card" | "mobile_wallet" | "other",
--   "discount": 0,
--   "items": [
--     { "product_id": "...", "fridge_id": "...", "quantity": 1.250 }
--   ]
-- }
-- ----------------------------------------------------------------------------
create or replace function public.create_sale(payload jsonb)
returns table (transaction_id uuid, transaction_number text, total numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id     uuid := public.current_shop_id();
  v_role        public.user_role := public.current_role();
  v_txn_id      uuid;
  v_txn_number  text;
  v_item        jsonb;
  v_product     public.products;
  v_fridge      public.fridges;
  v_unit_price  numeric(10,2);
  v_qty         numeric(10,3);
  v_available   numeric(10,3);
  v_subtotal    numeric(12,2) := 0;
  v_discount    numeric(12,2) := coalesce((payload->>'discount')::numeric, 0);
  v_payment     public.payment_method := (payload->>'payment_method')::public.payment_method;
  v_counter     bigint;
begin
  if v_shop_id is null then
    raise exception 'No shop associated with the current user';
  end if;

  if v_role not in ('cashier', 'manager', 'owner') then
    raise exception 'Role % is not permitted to create sales', v_role;
  end if;

  if payload->'items' is null or jsonb_array_length(payload->'items') = 0 then
    raise exception 'Cart must contain at least one item';
  end if;

  -- Per-shop, per-day receipt counter: 20260626-0001, 20260626-0002, ...
  insert into public.shop_daily_counters (shop_id, counter_date, last_number)
  values (v_shop_id, current_date, 1)
  on conflict (shop_id, counter_date)
  do update set last_number = public.shop_daily_counters.last_number + 1
  returning last_number into v_counter;

  v_txn_number := to_char(current_date, 'YYYYMMDD') || '-' || lpad(v_counter::text, 4, '0');

  insert into public.transactions (shop_id, transaction_number, cashier_id, payment_method, subtotal, discount, total)
  values (v_shop_id, v_txn_number, auth.uid(), v_payment, 0, v_discount, 0)
  returning id into v_txn_id;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    select * into v_product from public.products
    where id = (v_item->>'product_id')::uuid and shop_id = v_shop_id and is_active;

    if v_product.id is null then
      raise exception 'Product % not found, inactive, or not in this shop', v_item->>'product_id';
    end if;

    select * into v_fridge from public.fridges
    where id = (v_item->>'fridge_id')::uuid and shop_id = v_shop_id and tier = 'display' and is_active;

    if v_fridge.id is null then
      raise exception 'Fridge % not found, inactive, or not a Tier 2 display fridge for this shop', v_item->>'fridge_id';
    end if;

    v_qty := (v_item->>'quantity')::numeric;
    if v_qty <= 0 then
      raise exception 'Quantity must be positive for product %', v_product.code;
    end if;

    -- Dual-pricing rule enforcement: per-unit products can't be sold in fractional quantities.
    if v_product.pricing_type = 'per_unit' and v_qty <> trunc(v_qty) then
      raise exception 'Product % is sold per unit — quantity must be a whole number', v_product.code;
    end if;

    -- Price is always computed here from the authoritative column, never from the client.
    v_unit_price := case v_product.pricing_type
      when 'per_kg' then v_product.price_per_kg
      else v_product.price_per_unit
    end;

    select coalesce(quantity, 0) into v_available
    from public.fridge_stock
    where fridge_id = v_fridge.id and product_id = v_product.id;

    if coalesce(v_available, 0) < v_qty then
      raise exception 'Insufficient stock for % in this fridge (available %, requested %)',
        v_product.code, coalesce(v_available, 0), v_qty;
    end if;

    insert into public.transaction_items
      (transaction_id, shop_id, product_id, fridge_id, pricing_type, unit_price, quantity)
    values
      (v_txn_id, v_shop_id, v_product.id, v_fridge.id, v_product.pricing_type, v_unit_price, v_qty);
    -- ^ this insert fires trg_sale_item_insert (001), which writes the sale_out
    --   inventory_log, which in turn fires the fridge_stock balance update.

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  end loop;

  update public.transactions
  set subtotal = v_subtotal,
      total = v_subtotal - v_discount
  where id = v_txn_id;

  return query select v_txn_id, v_txn_number, (v_subtotal - v_discount);
end;
$$;

grant execute on function public.create_sale(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- record_purchase(payload) — Tier 1 intake, manager/owner only.
-- Also updates products.cost_per_kg / cost_per_unit using a moving weighted
-- average against current on-hand stock — this is the real "cost controlling"
-- mechanism, not just "last purchase price."
-- ----------------------------------------------------------------------------
create or replace function public.record_purchase(payload jsonb)
returns table (purchase_id uuid, total_cost numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id     uuid := public.current_shop_id();
  v_role        public.user_role := public.current_role();
  v_fridge      public.fridges;
  v_product     public.products;
  v_qty         numeric(10,3) := (payload->>'quantity')::numeric;
  v_unit_cost   numeric(10,2) := (payload->>'unit_cost')::numeric;
  v_on_hand     numeric(10,3);
  v_new_cost    numeric(10,2);
  v_purchase_id uuid;
begin
  if v_role not in ('manager', 'owner') then
    raise exception 'Only managers or owners can record purchases';
  end if;

  select * into v_fridge from public.fridges
  where id = (payload->>'fridge_id')::uuid and shop_id = v_shop_id and tier = 'main' and is_active;
  if v_fridge.id is null then
    raise exception 'Fridge not found, inactive, or not a Tier 1 main fridge for this shop';
  end if;

  select * into v_product from public.products
  where id = (payload->>'product_id')::uuid and shop_id = v_shop_id;
  if v_product.id is null then
    raise exception 'Product not found for this shop';
  end if;

  if v_qty <= 0 or v_unit_cost < 0 then
    raise exception 'Quantity must be positive and unit cost cannot be negative';
  end if;

  select coalesce(quantity, 0) into v_on_hand
  from public.fridge_stock
  where fridge_id = v_fridge.id and product_id = v_product.id;

  insert into public.purchases
    (shop_id, fridge_id, product_id, supplier_id, quantity, unit_cost, invoice_number, purchased_by)
  values
    (v_shop_id, v_fridge.id, v_product.id, (payload->>'supplier_id')::uuid, v_qty, v_unit_cost, payload->>'invoice_number', auth.uid())
  returning id into v_purchase_id;
  -- ^ fires trg_purchase_insert (001) -> inventory_logs 'purchase_in' -> fridge_stock += qty

  if v_product.pricing_type = 'per_kg' then
    v_new_cost := round(
      ((coalesce(v_on_hand, 0) * coalesce(v_product.cost_per_kg, 0)) + (v_qty * v_unit_cost))
      / nullif(coalesce(v_on_hand, 0) + v_qty, 0), 2);
    update public.products set cost_per_kg = v_new_cost where id = v_product.id;
  else
    v_new_cost := round(
      ((coalesce(v_on_hand, 0) * coalesce(v_product.cost_per_unit, 0)) + (v_qty * v_unit_cost))
      / nullif(coalesce(v_on_hand, 0) + v_qty, 0), 2);
    update public.products set cost_per_unit = v_new_cost where id = v_product.id;
  end if;

  return query select v_purchase_id, (v_qty * v_unit_cost);
end;
$$;

grant execute on function public.record_purchase(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- transfer_stock(payload) — Tier 1 -> Tier 2 restock, manager/owner only.
-- ----------------------------------------------------------------------------
create or replace function public.transfer_stock(payload jsonb)
returns table (transfer_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id     uuid := public.current_shop_id();
  v_role        public.user_role := public.current_role();
  v_from        public.fridges;
  v_to          public.fridges;
  v_product     public.products;
  v_qty         numeric(10,3) := (payload->>'quantity')::numeric;
  v_available   numeric(10,3);
  v_transfer_id uuid;
begin
  if v_role not in ('manager', 'owner') then
    raise exception 'Only managers or owners can transfer stock between fridges';
  end if;

  select * into v_from from public.fridges where id = (payload->>'from_fridge_id')::uuid and shop_id = v_shop_id;
  select * into v_to   from public.fridges where id = (payload->>'to_fridge_id')::uuid   and shop_id = v_shop_id;
  select * into v_product from public.products where id = (payload->>'product_id')::uuid and shop_id = v_shop_id;

  if v_from.id is null or v_to.id is null or v_product.id is null then
    raise exception 'Fridge or product not found for this shop';
  end if;

  if v_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  select coalesce(quantity, 0) into v_available
  from public.fridge_stock where fridge_id = v_from.id and product_id = v_product.id;

  if coalesce(v_available, 0) < v_qty then
    raise exception 'Insufficient stock in source fridge (available %, requested %)', coalesce(v_available, 0), v_qty;
  end if;

  insert into public.inventory_transfers (shop_id, product_id, from_fridge_id, to_fridge_id, quantity, transferred_by)
  values (v_shop_id, v_product.id, v_from.id, v_to.id, v_qty, auth.uid())
  returning id into v_transfer_id;
  -- ^ fires trg_transfer_insert (001) -> two inventory_logs rows -> fridge_stock adjusted both sides

  return query select v_transfer_id;
end;
$$;

grant execute on function public.transfer_stock(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- void_transaction(id, reason) — manager/owner only.
-- Reverses stock via compensating 'return_in' ledger entries rather than
-- deleting rows, so inventory_logs stays a true, append-only audit trail.
-- ----------------------------------------------------------------------------
create or replace function public.void_transaction(p_transaction_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id uuid := public.current_shop_id();
  v_role    public.user_role := public.current_role();
  v_txn     public.transactions;
  v_item    record;
begin
  if v_role not in ('manager', 'owner') then
    raise exception 'Only managers or owners can void transactions';
  end if;

  select * into v_txn from public.transactions where id = p_transaction_id and shop_id = v_shop_id;
  if v_txn.id is null then
    raise exception 'Transaction not found for this shop';
  end if;
  if v_txn.status = 'voided' then
    raise exception 'Transaction is already voided';
  end if;

  for v_item in select * from public.transaction_items where transaction_id = p_transaction_id loop
    insert into public.inventory_logs
      (shop_id, product_id, fridge_id, movement_type, quantity, reference_table, reference_id, note, created_by)
    values
      (v_shop_id, v_item.product_id, v_item.fridge_id, 'return_in', v_item.quantity,
       'transaction_items', v_item.id, coalesce(p_reason, 'voided'), auth.uid());
  end loop;

  update public.transactions set status = 'voided' where id = p_transaction_id;
end;
$$;

grant execute on function public.void_transaction(uuid, text) to authenticated;

-- ============================================================================
-- TIGHTEN 001's GRANTS — these tables are now written to ONLY via the RPCs
-- above. Direct client writes are revoked; SELECT (gated by 001's RLS) stays.
-- ============================================================================
revoke insert, update, delete on public.transactions        from authenticated;
revoke insert, update, delete on public.transaction_items   from authenticated;
revoke insert, update, delete on public.purchases           from authenticated;
revoke insert, update, delete on public.inventory_transfers from authenticated;
