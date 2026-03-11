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
  barcode?: string;
  created_at: string;
  stock_levels?: StockLevel;
}

export interface StockLevel {
  product_id: string;
  company_id: string;
  warehouse_qty: number;
  warehouse_min: number;
  car_qty: number;
  car_min: number;
}

export interface Sale {
  id: string;
  company_id: string;
  seller_id: string;
  customer_id: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_method: 'cash' | 'wallet' | 'bank';
  status: string;
  created_at: string;
}
