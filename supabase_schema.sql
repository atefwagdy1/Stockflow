-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Companies Table
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT,
  license_expiry DATE NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Products Table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id),
  name TEXT NOT NULL,
  category TEXT,
  unit TEXT DEFAULT 'Unit',
  buy_price DECIMAL(12,2) DEFAULT 0,
  sell_price DECIMAL(12,2) DEFAULT 0,
  barcode TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Inventory & Car Stock
CREATE TABLE stock_levels (
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  warehouse_qty INTEGER DEFAULT 0,
  warehouse_min INTEGER DEFAULT 20,
  car_qty INTEGER DEFAULT 0,
  car_min INTEGER DEFAULT 5,
  PRIMARY KEY (product_id)
);

-- 5. Customers Table
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Sales Table
CREATE TABLE sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id),
  seller_id UUID REFERENCES auth.users(id),
  customer_id UUID REFERENCES customers(id),
  total_amount DECIMAL(12,2) NOT NULL,
  paid_amount DECIMAL(12,2) NOT NULL,
  remaining_amount DECIMAL(12,2) NOT NULL,
  payment_method TEXT CHECK (payment_method IN ('cash', 'wallet', 'bank')),
  status TEXT DEFAULT 'completed',
  location_lat TEXT,
  location_lng TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Sale Items
CREATE TABLE sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID REFERENCES sales(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  qty INTEGER NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL
);

-- Enable RLS
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;

-- Basic Policies (For Demo: Allow all authenticated users)
CREATE POLICY "Allow authenticated read" ON products FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated read" ON stock_levels FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated update" ON stock_levels FOR UPDATE USING (auth.role() = 'authenticated');
-- Add more policies as needed for full multi-tenancy
