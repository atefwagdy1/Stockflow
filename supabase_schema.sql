-- Supabase SQL Schema for StockFlow

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Companies Table
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT,
  license_expiry TIMESTAMPTZ NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users Table (extends Supabase auth.users)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('app_manager', 'general_manager', 'inventory_manager', 'seller')),
  active BOOLEAN DEFAULT true,
  login_token TEXT,
  token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Products Table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  buy_price NUMERIC NOT NULL,
  sell_price NUMERIC NOT NULL,
  wholesale_price NUMERIC,
  barcode TEXT,
  warehouse_qty INTEGER DEFAULT 0,
  warehouse_min INTEGER DEFAULT 0,
  car_qty INTEGER DEFAULT 0,
  car_min INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Suppliers Table
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customers Table (Debtors)
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  total_debt NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sales Table
CREATE TABLE sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  seller_id UUID REFERENCES users(id) NOT NULL,
  customer_id UUID REFERENCES customers(id),
  customer_name TEXT,
  total_amount NUMERIC NOT NULL,
  paid_amount NUMERIC NOT NULL,
  remaining_amount NUMERIC DEFAULT 0,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'wallet', 'bank')),
  status TEXT DEFAULT 'completed',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sale Items Table
CREATE TABLE sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID REFERENCES sales(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES products(id) NOT NULL,
  qty INTEGER NOT NULL,
  unit_price NUMERIC NOT NULL
);

-- Shifts Table
CREATE TABLE shifts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  seller_id UUID REFERENCES users(id) NOT NULL,
  start_time TIMESTAMPTZ DEFAULT NOW(),
  end_time TIMESTAMPTZ,
  start_car_qty INTEGER DEFAULT 0,
  end_car_qty INTEGER,
  expected_end_qty INTEGER,
  total_sales_amount NUMERIC DEFAULT 0,
  total_sold_qty INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed'))
);

-- Shift Stock Table
CREATE TABLE shift_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES products(id) NOT NULL,
  start_qty INTEGER NOT NULL,
  end_qty INTEGER,
  sold_qty INTEGER DEFAULT 0
);

-- Price History Table
CREATE TABLE price_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  old_price NUMERIC NOT NULL,
  new_price NUMERIC NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('buy', 'sell')),
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Refill Requests Table
CREATE TABLE refill_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  seller_id UUID REFERENCES users(id) NOT NULL,
  seller_name TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- RLS Policies (Row Level Security)
-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shift_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE refill_requests ENABLE ROW LEVEL SECURITY;

-- Create basic policies (Allow all for authenticated users for now to match Firebase behavior)
-- In a production environment, you should restrict these based on company_id and role
CREATE POLICY "Allow all users" ON companies FOR ALL USING (true);
CREATE POLICY "Allow all users" ON users FOR ALL USING (true);
CREATE POLICY "Allow all users" ON products FOR ALL USING (true);
CREATE POLICY "Allow all users" ON suppliers FOR ALL USING (true);
CREATE POLICY "Allow all users" ON customers FOR ALL USING (true);
CREATE POLICY "Allow all users" ON sales FOR ALL USING (true);
CREATE POLICY "Allow all users" ON sale_items FOR ALL USING (true);
CREATE POLICY "Allow all users" ON shifts FOR ALL USING (true);
CREATE POLICY "Allow all users" ON shift_stock FOR ALL USING (true);
CREATE POLICY "Allow all users" ON price_history FOR ALL USING (true);
CREATE POLICY "Allow all users" ON refill_requests FOR ALL USING (true);
