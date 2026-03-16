export interface Company {
  id: string;
  name: string;
  phone?: string;
  license_expiry: string;
  active: boolean;
  created_at: string;
}

export interface User {
  id: string;
  company_id: string;
  name: string;
  username: string;
  role: 'app_manager' | 'general_manager' | 'inventory_manager' | 'seller';
  active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  company_id: string;
  name: string;
  category: string;
  unit: string;
  buy_price: number;
  sell_price: number;
  wholesale_price?: number;
  barcode?: string;
  created_at: string;
  warehouse_qty: number;
  warehouse_min: number;
  car_qty: number;
  car_min: number;
}

export interface StockLevel {
  product_id: string;
  company_id: string;
  warehouse_qty: number;
  warehouse_min: number;
  car_qty: number;
  car_min: number;
}

export interface Supplier {
  id: string;
  company_id: string;
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  total_debt: number;
  status: 'paid' | 'partial' | 'credit';
  active: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  company_id: string;
  name: string;
  phone?: string;
  email?: string;
  total_debt: number;
  created_at: string;
}

export interface Sale {
  id: string;
  company_id: string;
  seller_id: string;
  customer_id?: string;
  customer_name?: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_method: 'cash' | 'wallet' | 'bank';
  status: string;
  created_at: string;
  items?: SaleItem[];
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  qty: number;
  unit_price: number;
}

export interface Shift {
  id: string;
  company_id: string;
  seller_id: string;
  start_time: string;
  end_time?: string;
  start_car_qty: number; // Total units in car at start
  end_car_qty?: number;   // Total units in car at end (reported)
  expected_end_qty?: number; // Total units expected in car at end
  total_sales_amount: number;
  total_sold_qty?: number;
  status: 'active' | 'completed';
}

export interface ShiftStock {
  shift_id: string;
  product_id: string;
  start_qty: number;
  end_qty?: number;
  sold_qty: number;
}

export interface PriceHistory {
  id: string;
  product_id: string;
  company_id: string;
  price: number;
  type: 'buy' | 'sell';
  changed_at: string;
}
