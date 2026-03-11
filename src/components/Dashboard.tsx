import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  ShoppingCart, 
  LogOut, 
  Plus, 
  Minus,
  AlertTriangle,
  TrendingUp,
  Search,
  Loader2
} from 'lucide-react';
import { Product } from '../types';
import { cn } from '../lib/utils';

export default function Dashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!supabase) return;

    fetchUser();
    fetchProducts();

    // Subscribe to real-time updates for products and stock levels
    const productsChannel = supabase
      .channel('products-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => fetchProducts()
      )
      .subscribe();

    const stockChannel = supabase
      .channel('stock-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_levels' },
        () => fetchProducts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(productsChannel);
      supabase.removeChannel(stockChannel);
    };
  }, []);

  const fetchUser = async () => {
    if (!supabase) return;
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
  };

  const fetchProducts = async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select(`
        *,
        stock_levels (*)
      `);

    if (error) {
      console.error('Error fetching products:', error);
    } else {
      // Handle the case where stock_levels might be returned as an array
      const mappedProducts = (data || []).map((p: any) => ({
        ...p,
        stock_levels: Array.isArray(p.stock_levels) ? p.stock_levels[0] : p.stock_levels
      }));
      setProducts(mappedProducts);
    }
    setLoading(false);
  };

  const updateStock = async (productId: string, currentQty: number, delta: number) => {
    if (!supabase) return;
    const newQty = Math.max(0, currentQty + delta);
    
    // Use upsert to handle cases where the stock_levels record might not exist yet
    const { error } = await supabase
      .from('stock_levels')
      .upsert({ 
        product_id: productId, 
        warehouse_qty: newQty 
      }, { onConflict: 'product_id' });

    if (error) {
      console.error('Error updating stock:', error);
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const lowStockItems = products.filter(p => (p.stock_levels?.warehouse_qty || 0) < (p.stock_levels?.warehouse_min || 5));
  const totalValue = products.reduce((acc, p) => acc + (p.buy_price * (p.stock_levels?.warehouse_qty || 0)), 0);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-dark-bg overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-dark-card border-r border-dark-border flex flex-col">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-brand-500">StockFlow</h1>
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          <NavItem icon={<LayoutDashboard />} label="Dashboard" active />
          <NavItem icon={<Package />} label="Inventory" />
          <NavItem icon={<ShoppingCart />} label="Sales" />
          <NavItem icon={<Users />} label="Customers" />
        </nav>

        <div className="p-4 border-t border-dark-border">
          <div className="flex items-center gap-3 mb-4 px-2">
            <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-xs font-bold">
              {user?.email?.[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.email}</p>
              <p className="text-xs text-gray-500">Administrator</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-gray-400 hover:text-white hover:bg-red-500/10 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold">Welcome back!</h2>
            <p className="text-gray-400">Here's what's happening with your inventory today.</p>
          </div>
          <button className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard 
            icon={<Package className="text-blue-500" />} 
            label="Total Products" 
            value={products.length} 
            trend="+12% from last month"
          />
          <StatCard 
            icon={<TrendingUp className="text-emerald-500" />} 
            label="Total Value" 
            value={`EGP ${totalValue.toLocaleString()}`} 
            trend="Inventory asset value"
          />
          <StatCard 
            icon={<AlertTriangle className="text-amber-500" />} 
            label="Low Stock" 
            value={lowStockItems.length} 
            trend="Items below threshold"
            warning={lowStockItems.length > 0}
          />
          <StatCard 
            icon={<ShoppingCart className="text-purple-500" />} 
            label="Recent Sales" 
            value="24" 
            trend="+5 today"
          />
        </div>

        {/* Inventory Table */}
        <div className="glass-card overflow-hidden">
          <div className="p-6 border-b border-dark-border flex justify-between items-center">
            <h3 className="text-lg font-semibold">Inventory Management</h3>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input 
                type="text" 
                placeholder="Search products..." 
                className="input-field pl-10 py-1.5 text-sm w-64"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-dark-bg/50 text-gray-400 text-xs uppercase tracking-wider">
                  <th className="px-6 py-4 font-medium">Product</th>
                  <th className="px-6 py-4 font-medium">Category</th>
                  <th className="px-6 py-4 font-medium">Price (Buy/Sell)</th>
                  <th className="px-6 py-4 font-medium">Warehouse Stock</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto text-brand-500 mb-2" />
                      <p className="text-gray-500">Loading inventory...</p>
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                      No products found.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium">{product.name}</div>
                        <div className="text-xs text-gray-500">SKU: {product.barcode || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 bg-dark-border rounded-md text-xs">
                          {product.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">EGP {product.sell_price}</div>
                        <div className="text-xs text-gray-500">Cost: EGP {product.buy_price}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "font-bold",
                            (product.stock_levels?.warehouse_qty || 0) < (product.stock_levels?.warehouse_min || 5) 
                              ? "text-amber-500" 
                              : "text-white"
                          )}>
                            {product.stock_levels?.warehouse_qty || 0}
                          </span>
                          <span className="text-xs text-gray-500">/ {product.unit}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button 
                            onClick={() => updateStock(product.id, product.stock_levels?.warehouse_qty || 0, 1)}
                            className="p-1.5 hover:bg-brand-500/20 hover:text-brand-500 rounded-md transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => updateStock(product.id, product.stock_levels?.warehouse_qty || 0, -1)}
                            className="p-1.5 hover:bg-red-500/20 hover:text-red-500 rounded-md transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active = false }: { icon: React.ReactNode, label: string, active?: boolean }) {
  return (
    <a href="#" className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
      active ? "bg-brand-600 text-white shadow-lg shadow-brand-600/20" : "text-gray-400 hover:text-white hover:bg-white/5"
    )}>
      {React.cloneElement(icon as React.ReactElement, { className: "w-5 h-5" })}
      <span className="font-medium">{label}</span>
    </a>
  );
}

function StatCard({ icon, label, value, trend, warning = false }: { icon: React.ReactNode, label: string, value: string | number, trend: string, warning?: boolean }) {
  return (
    <div className={cn("glass-card p-6", warning && "border-amber-500/30 bg-amber-500/5")}>
      <div className="flex justify-between items-start mb-4">
        <div className="p-2 bg-dark-bg rounded-lg">
          {icon}
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-gray-400 text-sm">{label}</p>
        <h4 className="text-2xl font-bold">{value}</h4>
        <p className="text-xs text-gray-500">{trend}</p>
      </div>
    </div>
  );
}
