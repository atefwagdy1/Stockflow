-- StockFlow: per-seller car stock + idempotent sales + atomic refill/sale
-- Safe to re-run: uses IF NOT EXISTS where possible.

-- 1) Customers: add debt_balance (separate from legacy total_debt)
alter table if exists public.customers
  add column if not exists debt_balance numeric not null default 0;

-- 2) Sales: add local_uuid for idempotency (offline sync)
alter table if exists public.sales
  add column if not exists local_uuid uuid;

create unique index if not exists sales_company_local_uuid_uniq
  on public.sales(company_id, local_uuid)
  where local_uuid is not null;

-- 3) Per-seller car stock table
create table if not exists public.car_stock (
  company_id uuid not null,
  seller_id uuid not null,
  product_id uuid not null,
  qty integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (company_id, seller_id, product_id)
);

alter table public.car_stock
  add constraint if not exists car_stock_company_fk
    foreign key (company_id) references public.companies(id) on delete cascade;

alter table public.car_stock
  add constraint if not exists car_stock_product_fk
    foreign key (product_id) references public.products(id) on delete cascade;

-- 4) RPC: atomic warehouse -> car transfer
create or replace function public.transfer_stock_to_car(
  p_company_id uuid,
  p_seller_id uuid,
  p_product_id uuid,
  p_qty integer
) returns void
language plpgsql
security definer
as $$
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'qty must be > 0';
  end if;

  -- Lock and decrement warehouse stock only if sufficient
  update public.products
    set warehouse_qty = warehouse_qty - p_qty,
        updated_at = now()
  where id = p_product_id
    and company_id = p_company_id
    and warehouse_qty >= p_qty;

  if not found then
    raise exception 'INSUFFICIENT_WAREHOUSE_STOCK';
  end if;

  insert into public.car_stock(company_id, seller_id, product_id, qty, updated_at)
    values (p_company_id, p_seller_id, p_product_id, p_qty, now())
  on conflict (company_id, seller_id, product_id) do update
    set qty = public.car_stock.qty + excluded.qty,
        updated_at = now();
end;
$$;

-- 5) RPC: record sale (idempotent + atomic)
-- p_items: JSON array of { "product_id": uuid, "qty": int, "unit_price": numeric }
create or replace function public.record_sale(
  p_company_id uuid,
  p_seller_id uuid,
  p_local_uuid uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_paid_amount numeric,
  p_payment_method text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
as $$
declare
  v_sale_id uuid;
  v_total numeric := 0;
  v_remaining numeric := 0;
  v_status text := 'completed';
  v_item jsonb;
  v_product_id uuid;
  v_qty integer;
  v_unit_price numeric;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;
  if p_paid_amount is null or p_paid_amount < 0 then
    raise exception 'paid_amount must be >= 0';
  end if;

  -- Idempotency: if already inserted, return existing id
  if p_local_uuid is not null then
    select id into v_sale_id
    from public.sales
    where company_id = p_company_id and local_uuid = p_local_uuid;
    if v_sale_id is not null then
      return v_sale_id;
    end if;
  end if;

  -- Compute total as Σ(qty * unit_price)
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_qty := (v_item ->> 'qty')::integer;
    v_unit_price := (v_item ->> 'unit_price')::numeric;

    if v_qty is null or v_qty <= 0 then
      raise exception 'qty must be > 0';
    end if;
    if v_unit_price is null or v_unit_price < 0 then
      raise exception 'unit_price must be >= 0';
    end if;

    v_total := v_total + (v_qty * v_unit_price);
  end loop;

  v_remaining := greatest(0, v_total - p_paid_amount);
  if v_remaining > 0 then
    v_status := 'partial';
  end if;

  insert into public.sales (
    company_id,
    seller_id,
    customer_id,
    customer_name,
    total_amount,
    paid_amount,
    remaining_amount,
    payment_method,
    status,
    created_at,
    local_uuid
  ) values (
    p_company_id,
    p_seller_id,
    p_customer_id,
    coalesce(nullif(p_customer_name, ''), 'عميل نقدي'),
    v_total,
    p_paid_amount,
    v_remaining,
    coalesce(nullif(p_payment_method, ''), 'cash'),
    v_status,
    now(),
    p_local_uuid
  )
  returning id into v_sale_id;

  -- Insert items and decrement car stock atomically
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_qty := (v_item ->> 'qty')::integer;
    v_unit_price := (v_item ->> 'unit_price')::numeric;

    insert into public.sale_items (sale_id, product_id, qty, unit_price)
      values (v_sale_id, v_product_id, v_qty, v_unit_price);

    update public.car_stock
      set qty = qty - v_qty,
          updated_at = now()
    where company_id = p_company_id
      and seller_id = p_seller_id
      and product_id = v_product_id
      and qty >= v_qty;

    if not found then
      raise exception 'INSUFFICIENT_CAR_STOCK';
    end if;
  end loop;

  -- Debt tracking
  if v_remaining > 0 and p_customer_id is not null then
    update public.customers
      set debt_balance = debt_balance + v_remaining
    where id = p_customer_id and company_id = p_company_id;
  end if;

  return v_sale_id;
end;
$$;

-- 6) RLS baseline (enable; policies must be tailored to your auth model)
alter table if exists public.car_stock enable row level security;
alter table if exists public.sales enable row level security;
alter table if exists public.sale_items enable row level security;
alter table if exists public.customers enable row level security;
alter table if exists public.products enable row level security;

