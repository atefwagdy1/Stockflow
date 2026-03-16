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
  Loader2,
  Smartphone,
  ClipboardCheck,
  History,
  UserCheck,
  Trash2,
  QrCode,
  X,
  Copy,
  Check,
  ExternalLink,
  Edit2,
  Bell,
  Settings2
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Product, Shift } from '../types';
import { cn } from '../lib/utils';
import POS from './POS';
import Logo from './Logo';
import CSVImport from './CSVImport';
import Reports from './Reports';
import Suppliers from './Suppliers';
import Customers from './Customers';

export default function Dashboard({ session }: { session?: any }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(session?.user || null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: keyof Product; direction: 'asc' | 'desc' } | null>(null);

  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'low_warehouse' | 'low_car'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ isOpen: boolean, type: 'product' | 'seller' | 'sale', id: string, name: string }>({ isOpen: false, type: 'product', id: '', name: '' });

  const categories = React.useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return Array.from(cats);
  }, [products]);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (p.barcode && p.barcode.includes(searchTerm));
    
    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    
    if (!matchesCategory) return false;

    if (inventoryFilter === 'all') return matchesSearch;
    if (inventoryFilter === 'low_warehouse') return matchesSearch && (p.warehouse_qty || 0) < (p.warehouse_min || 5);
    if (inventoryFilter === 'low_car') return matchesSearch && (p.car_qty || 0) < (p.car_min || 3);
    
    return matchesSearch;
  });

  const handleSort = (key: keyof Product) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedProducts = React.useMemo(() => {
    let sortableProducts = [...filteredProducts];
    if (sortConfig !== null) {
      sortableProducts.sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];
        if (aVal === undefined || bVal === undefined) return 0;
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableProducts;
  }, [filteredProducts, sortConfig]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventory' | 'sales' | 'reconciliation' | 'sellers' | 'debtors' | 'refill_requests' | 'reports' | 'suppliers' | 'customers'>('dashboard');
  const [showPOS, setShowPOS] = useState(session?.isSeller || false);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);

  const debtorsList = React.useMemo(() => {
    const debtorsMap = new Map<string, { customer_name: string, total_debt: number, sales: any[] }>();
    sales.forEach(sale => {
      if (sale.remaining_amount > 0) {
        const key = sale.customer_name || 'عميل غير مسجل';
        if (!debtorsMap.has(key)) {
          debtorsMap.set(key, { customer_name: key, total_debt: 0, sales: [] });
        }
        const debtor = debtorsMap.get(key)!;
        debtor.total_debt += sale.remaining_amount;
        debtor.sales.push(sale);
      }
    });
    return Array.from(debtorsMap.values()).sort((a, b) => b.total_debt - a.total_debt);
  }, [sales]);
  const [refillRequests, setRefillRequests] = useState<any[]>([]);
  const [selectedSellerForQR, setSelectedSellerForQR] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState<string>('');
  const [editingPriceType, setEditingPriceType] = useState<'buy' | 'sell'>('sell');
  const [sellerToDelete, setSellerToDelete] = useState<any>(null);
  const [saleToDelete, setSaleToDelete] = useState<any>(null);
  const [showAddSellerModal, setShowAddSellerModal] = useState(false);
  const [newSellerName, setNewSellerName] = useState('');
  const [loadCarProduct, setLoadCarProduct] = useState<any>(null);
  const [addStockProduct, setAddStockProduct] = useState<any>(null);
  const [stockAmount, setStockAmount] = useState('1');
  const [settleDebtCustomer, setSettleDebtCustomer] = useState<any>(null);
  const [settleAmount, setSettleAmount] = useState('');

  const [selectedProductDetails, setSelectedProductDetails] = useState<Product | null>(null);
  const [priceHistory, setPriceHistory] = useState<any[]>([]);

  // --- Data Fetchers ---
  const fetchUser = async () => {
    if (session?.user) {
      setUser(session.user);
      return session.user;
    }
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    setUser(data.user);
    return data.user;
  };

  const fetchProducts = async (companyIdOverride?: string) => {
    setLoading(true);
    try {
      const companyId = companyIdOverride ?? user?.user_metadata?.company_id ?? 'default';
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', companyId);
        
      if (error) throw error;
      
      const mappedProducts = data.map((doc: any) => ({
        id: doc.id,
        ...doc,
        warehouse_qty: doc.warehouse_qty || 0,
        warehouse_min: doc.warehouse_min || 0,
        car_qty: doc.car_qty || 0,
        car_min: doc.car_min || 0
      }));
      setProducts(mappedProducts);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
    setLoading(false);
  };

  const fetchPriceHistory = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('price_history')
        .select('*')
        .eq('product_id', productId)
        .order('changed_at', { ascending: false });
      if (error) throw error;
      setPriceHistory(data || []);
    } catch (error) {
      console.error('Error fetching price history:', error);
    }
  };

  const fetchShifts = async (companyIdOverride?: string) => {
    try {
      const companyId = companyIdOverride ?? user?.user_metadata?.company_id ?? 'default';
      const { data, error } = await supabase
        .from('shifts')
        .select('*')
        .eq('company_id', companyId)
        .order('start_time', { ascending: false });
        
      if (error) throw error;
      setShifts(data || []);
    } catch (error) {
      console.error('Error fetching shifts:', error);
    }
  };

  const [reportColumns, setReportColumns] = useState({
    start_car_qty: true,
    total_sales_amount: true,
    expected_end_qty: true,
    end_car_qty: true,
    difference: true
  });
  const [notifications, setNotifications] = useState<{id: string, message: string, time: Date, read: boolean}[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [newNotificationToast, setNewNotificationToast] = useState<{message: string} | null>(null);

  const comingSoon = () => toast.info('هذه الميزة ستكون متوفرة قريباً');

  useEffect(() => {
    // Fetch initial partial sales as notifications
    const fetchInitialNotifications = async () => {
      try {
        const companyId = user?.user_metadata?.company_id || 'default';
        const { data, error } = await supabase
          .from('sales')
          .select('*')
          .eq('company_id', companyId)
          .eq('status', 'partial')
          .order('created_at', { ascending: false })
          .limit(10);

        if (error) throw error;

        if (data) {
          const initialNotifications = data.map((sale: any) => ({
            id: sale.id,
            message: `بيع آجل: ${sale.customer_name} - ${sale.remaining_amount} ج.م`,
            time: new Date(sale.created_at),
            read: true // Assume old ones are read
          }));
          setNotifications(initialNotifications);
        }
      } catch (error) {
        console.error('Error fetching initial notifications:', error);
      }
    };

    fetchInitialNotifications();

    const channel = supabase
      .channel('partial-sales')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'sales',
          filter: 'status=eq.partial'
        },
        (payload) => {
          const newSale = payload.new as any;
          const notification = {
            id: newSale.id || crypto.randomUUID(),
            message: `بيع جديد آجل: ${newSale.customer_name} - ${newSale.remaining_amount} ج.م`,
            time: new Date(),
            read: false
          };
          setNotifications(prev => [notification, ...prev]);
          setNewNotificationToast({ message: notification.message });
          
          // Auto-hide toast
          setTimeout(() => {
            setNewNotificationToast(null);
          }, 5000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchSellers = async (companyIdOverride?: string) => {
    try {
      const companyId = companyIdOverride ?? user?.user_metadata?.company_id ?? 'default';
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('company_id', companyId)
        .eq('role', 'seller');
        
      if (error) throw error;
      setSellers(data || []);
    } catch (error) {
      console.error('Error fetching sellers:', error);
    }
  };

  const fetchSales = async (companyIdOverride?: string) => {
    try {
      const companyId = companyIdOverride ?? user?.user_metadata?.company_id ?? 'default';
      const { data, error } = await supabase
        .from('sales')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setSales(data || []);
    } catch (error) {
      console.error('Error fetching sales:', error);
    }
  };

  const fetchRefillRequests = async (companyIdOverride?: string) => {
    try {
      const companyId = companyIdOverride ?? user?.user_metadata?.company_id ?? 'default';
      const { data, error } = await supabase
        .from('refill_requests')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setRefillRequests(data || []);
    } catch (error) {
      console.error('Error fetching refill requests:', error);
    }
  };
  // --- End Data Fetchers ---

  // --- Action Handlers ---
  const handleSettleDebt = async () => {
    if (!settleDebtCustomer) return;
    const amount = parseFloat(settleAmount);
    
    // Validation
    if (isNaN(amount) || amount <= 0) {
      alert('يرجى إدخال مبلغ صحيح');
      return;
    }
    
    if (amount > settleDebtCustomer.total_debt) {
      alert('المبلغ المدفوع يتجاوز إجمالي الدين');
      return;
    }
    
    let remainingToSettle = amount;
    const customerSales = [...settleDebtCustomer.sales].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    
    try {
      for (const sale of customerSales) {
        if (remainingToSettle <= 0) break;
        
        const amountToPayForSale = Math.min(remainingToSettle, sale.remaining_amount);
        const newRemaining = sale.remaining_amount - amountToPayForSale;
        const newPaid = sale.paid_amount + amountToPayForSale;
        
        await supabase
          .from('sales')
          .update({
            paid_amount: newPaid,
            remaining_amount: newRemaining,
            status: newRemaining === 0 ? 'completed' : 'debt'
          })
          .eq('id', sale.id);
        
        remainingToSettle -= amountToPayForSale;
      }
      
      // Success: Clear state and close modal
      setSettleDebtCustomer(null);
      setSettleAmount('');
      fetchSales();
    } catch (e) {
      console.error('Error settling debt:', e);
      alert('حدث خطأ أثناء تسديد الدين');
    }
  };

  const updateStock = async (productId: string, currentQty: number, delta: number, context: 'warehouse' | 'car') => {
    const newQty = Math.max(0, currentQty + delta);
    
    // Optimistic Update
    setProducts(prev => prev.map(p => {
      if (p.id === productId) {
        return {
          ...p,
          [context === 'warehouse' ? 'warehouse_qty' : 'car_qty']: newQty
        };
      }
      return p;
    }));

    if (user?.uid === 'demo-user-id' || user?.id === 'demo-user-id') return;

    try {
      await supabase
        .from('products')
        .update({ [context === 'warehouse' ? 'warehouse_qty' : 'car_qty']: newQty })
        .eq('id', productId);
    } catch (error) {
      console.error('Error updating stock:', error);
      fetchProducts();
    }
  };

  const handleSavePrice = async (productId: string) => {
    const newPrice = parseFloat(editingPriceValue);
    if (isNaN(newPrice) || newPrice < 0) {
      setEditingPriceId(null);
      return;
    }

    const product = products.find(p => p.id === productId);

    // Optimistic Update
    setProducts(prev => prev.map(p => {
      if (p.id === productId) {
        return { ...p, [editingPriceType === 'buy' ? 'buy_price' : 'sell_price']: newPrice };
      }
      return p;
    }));

    setEditingPriceId(null);

    if (user?.uid === 'demo-user-id' || user?.id === 'demo-user-id') return;
    
    try {
      await supabase
        .from('products')
        .update({ [editingPriceType === 'buy' ? 'buy_price' : 'sell_price']: newPrice })
        .eq('id', productId);

      await supabase.from('price_history').insert({
        product_id: productId,
        company_id: product?.company_id || 'default',
        old_price: (editingPriceType === 'buy' ? product?.buy_price : product?.sell_price) || 0,
        new_price: newPrice,
        type: editingPriceType,
        changed_at: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error updating price:', error);
      fetchProducts();
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('seller_session');
    try {
      await supabase.auth.signOut();
    } finally {
      // Ensure QR seller sessions are cleared immediately and UI resets even if signOut fails.
      window.location.reload();
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { error } = await supabase.from('products').delete().eq('id', id).eq('company_id', companyId);
      if (error) throw error;
      fetchProducts();
      setShowDeleteConfirm({ ...showDeleteConfirm, isOpen: false });
    } catch (error) {
      console.error('Error deleting product:', error);
      alert('حدث خطأ أثناء حذف الصنف');
    }
  };

  const handleDeleteSeller = async (id: string) => {
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { error } = await supabase.from('users').delete().eq('id', id).eq('company_id', companyId);
      if (error) throw error;
      fetchSellers();
      setShowDeleteConfirm({ ...showDeleteConfirm, isOpen: false });
    } catch (error) {
      console.error('Error deleting seller:', error);
      alert('حدث خطأ أثناء حذف المندوب');
    }
  };

  const handleDeleteSale = async (id: string) => {
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { error } = await supabase.from('sales').delete().eq('id', id).eq('company_id', companyId);
      if (error) throw error;
      fetchSales();
      setShowDeleteConfirm({ ...showDeleteConfirm, isOpen: false });
    } catch (error) {
      console.error('Error deleting sale:', error);
      alert('حدث خطأ أثناء حذف العملية');
    }
  };
  // --- End Action Handlers ---

  const handleProductImport = async (importedProducts: any[]) => {
    setLoading(true);
    const companyId = user?.user_metadata?.company_id;
    if (!companyId) {
      alert('خطأ: لم يتم العثور على معرف الشركة.');
      setLoading(false);
      return;
    }

    try {
      const productsToInsert = importedProducts.map(product => ({
        ...product,
        company_id: companyId,
        created_at: new Date().toISOString(),
      }));
      
      const { error } = await supabase.from('products').insert(productsToInsert);
      if (error) throw error;
      
      alert('تم استيراد الأصناف بنجاح!');
      fetchProducts();
    } catch (error) {
      console.error('Error importing products:', error);
      alert('حدث خطأ أثناء استيراد الأصناف.');
    } finally {
      setLoading(false);
    }
  };

  const isSeller = session?.isSeller || user?.user_metadata?.role === 'seller';


  useEffect(() => {
    let isMounted = true;
    let productsSubscription: any;
    let requestsSubscription: any;

    const init = async () => {
      try {
        const currentUser = await fetchUser();
        const companyId = currentUser?.user_metadata?.company_id;

        if (!companyId) {
          console.error('Missing company_id on user metadata');
          return;
        }

        // Fetch the company row (required for company-scoped initialization)
        const { error: companyError } = await supabase
          .from('companies')
          .select('*')
          .eq('id', companyId)
          .single();
        if (companyError) throw companyError;

        await Promise.all([
          fetchProducts(companyId),
          fetchShifts(companyId),
          fetchSellers(companyId),
          fetchSales(companyId),
          fetchRefillRequests(companyId),
        ]);

        if (!isMounted) return;

        // Subscribe to real-time updates for this company
        productsSubscription = supabase
          .channel('products_changes')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'products', filter: `company_id=eq.${companyId}` },
            () => {
              fetchProducts(companyId);
            }
          )
          .subscribe();

        requestsSubscription = supabase
          .channel('requests_changes')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'refill_requests', filter: `company_id=eq.${companyId}` },
            () => {
              fetchRefillRequests(companyId);
            }
          )
          .subscribe();
      } catch (e) {
        console.error('Error initializing dashboard data:', e);
      }
    };

    init();

    return () => {
      isMounted = false;
      if (productsSubscription) supabase.removeChannel(productsSubscription);
      if (requestsSubscription) supabase.removeChannel(requestsSubscription);
    };
  }, []);





  const generateShiftPDF = async (shift: Shift) => {
    const doc = new jsPDF();
    
    // Add title
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); // Brand color
    doc.text('Shift Handover Report', 105, 20, { align: 'center' });
    
    doc.setDrawColor(79, 70, 229);
    doc.line(20, 25, 190, 25);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 190, 32, { align: 'right' });

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Shift ID: ${shift.id.slice(0, 8)}`, 20, 45);
    doc.text(`Seller ID: ${shift.seller_id}`, 20, 55);
    doc.text(`Start Time: ${new Date(shift.start_time).toLocaleString()}`, 20, 65);
    doc.text(`End Time: ${shift.end_time ? new Date(shift.end_time).toLocaleString() : 'N/A'}`, 20, 75);
    
    // Summary Data
    const expectedEndQty = shift.start_car_qty - (shift.total_sales_amount / 10); // Simplified logic
    const actualEndQty = shift.end_car_qty || 0;
    const difference = actualEndQty - expectedEndQty;

    const body = [];
    if (reportColumns.start_car_qty) body.push(['Initial Car Stock', `${shift.start_car_qty} units`]);
    if (reportColumns.total_sales_amount) body.push(['Total Sales Amount', `${shift.total_sales_amount.toLocaleString()} EGP`]);
    if (reportColumns.expected_end_qty) body.push(['Expected End Stock', `${expectedEndQty.toFixed(0)} units`]);
    if (reportColumns.end_car_qty) body.push(['Actual End Stock', `${actualEndQty} units`]);
    if (reportColumns.difference) body.push(['Difference (Loss/Gain)', `${difference.toFixed(0)} units`]);

    autoTable(doc, {
      startY: 85,
      head: [['Metric', 'Value']],
      body: body,
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255] },
      styles: { fontSize: 11, cellPadding: 5 },
    });

    // Add footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.setTextColor(150);
      doc.text(`StockFlow Logistics - Page ${i} of ${pageCount}`, 105, 285, { align: 'center' });
    }

    doc.save(`shift-report-${shift.id.slice(0, 8)}.pdf`);
  };

  const generateToken = async (sellerId: string) => {
    const newToken = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 3600000).toISOString(); // 1 hour from now

    try {
      await supabase
        .from('users')
        .update({
          login_token: newToken,
          token_expires_at: expiresAt
        })
        .eq('id', sellerId);
        
      fetchSellers();
      setSelectedSellerForQR({ id: sellerId, login_token: newToken, token_expires_at: expiresAt });
    } catch (error) {
      console.error('Error generating token:', error);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


  const totalSalesAmount = React.useMemo(() => {
    return sales.reduce((acc, sale) => acc + sale.total_amount, 0);
  }, [sales]);

  const activeCustomersCount = React.useMemo(() => {
    const uniqueCustomers = new Set(sales.filter(s => s.customer_name).map(s => s.customer_name));
    return uniqueCustomers.size;
  }, [sales]);

  const recentSales = React.useMemo(() => {
    return [...sales].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5);
  }, [sales]);

  const lowStockItems = products.filter(p => (p.warehouse_qty || 0) < (p.warehouse_min || 5));
  const carLowStockItems = products.filter(p => (p.car_qty || 0) < (p.car_min || 3));
  const totalValue = products.reduce((acc, p) => acc + (p.buy_price * (p.warehouse_qty || 0)), 0);

  return (
    <div className="flex h-screen bg-dark-bg overflow-hidden relative">
      {/* Sidebar - Hidden for sellers */}
      {!isSeller && (
        <>
          {/* Mobile Overlay */}
          {showSidebar && (
            <div 
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] md:hidden"
              onClick={() => setShowSidebar(false)}
            />
          )}
          
          <aside className={cn(
            "w-64 bg-dark-card border-r border-dark-border flex flex-col transition-transform duration-300 z-[100]",
            "fixed inset-y-0 right-0 md:relative md:translate-x-0",
            showSidebar ? "translate-x-0" : "translate-x-full md:translate-x-0"
          )}>
            <div className="p-6 flex justify-between items-center border-b border-white/5">
              <Logo size="sm" animate={false} />
              <button onClick={() => setShowSidebar(false)} className="md:hidden p-2 hover:bg-white/5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <nav className="flex-1 px-4 space-y-2 mt-4">
              <button onClick={() => { setActiveTab('dashboard'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<LayoutDashboard />} label="الكنترول" active={activeTab === 'dashboard'} />
              </button>
              <button onClick={() => { setActiveTab('inventory'); setInventoryFilter('all'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<Package />} label="المخزن" active={activeTab === 'inventory' && inventoryFilter === 'all'} />
              </button>
              <button onClick={() => { setActiveTab('inventory'); setInventoryFilter('low_warehouse'); setShowSidebar(false); }} className="w-full relative">
                <NavItem icon={<AlertTriangle className="text-amber-500" />} label="نواقص المخزن" active={activeTab === 'inventory' && inventoryFilter === 'low_warehouse'} />
                {lowStockItems.length > 0 && (
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                    {lowStockItems.length}
                  </span>
                )}
              </button>
              <button onClick={() => { setActiveTab('inventory'); setInventoryFilter('low_car'); setShowSidebar(false); }} className="w-full relative">
                <NavItem icon={<Smartphone className="text-brand-500" />} label="نواقص العربية" active={activeTab === 'inventory' && inventoryFilter === 'low_car'} />
                {carLowStockItems.length > 0 && (
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 bg-brand-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                    {carLowStockItems.length}
                  </span>
                )}
              </button>
              <button onClick={() => { setActiveTab('sales'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<ShoppingCart />} label="المبيعات" active={activeTab === 'sales'} />
              </button>
              <button onClick={() => { setActiveTab('reports'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<TrendingUp />} label="التقارير" active={activeTab === 'reports'} />
              </button>
              <button onClick={() => { setActiveTab('reconciliation'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<ClipboardCheck />} label="تقفيل الوردية" active={activeTab === 'reconciliation'} />
              </button>
              <button onClick={() => { setActiveTab('debtors'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<Users />} label="الديون (الآجل)" active={activeTab === 'debtors'} />
              </button>
              <button onClick={() => { setActiveTab('customers'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<UserCheck />} label="العملاء" active={activeTab === 'customers'} />
              </button>
              <button onClick={() => { setActiveTab('suppliers'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<Package />} label="الموردين" active={activeTab === 'suppliers'} />
              </button>
              <button onClick={() => { setActiveTab('sellers'); setShowSidebar(false); }} className="w-full">
                <NavItem icon={<UserCheck />} label="المندوبين" active={activeTab === 'sellers'} />
              </button>
              <button onClick={() => { setActiveTab('refill_requests'); setShowSidebar(false); }} className="w-full relative">
                <NavItem icon={<Package />} label="طلبات التعبئة" active={activeTab === 'refill_requests'} />
                {refillRequests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {refillRequests.filter(r => r.status === 'pending').length}
                  </span>
                )}
              </button>
            </nav>

          <div className="p-4 border-t border-dark-border">
            <div className="flex items-center gap-3 mb-4 px-2">
              <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-xs font-bold">
                {user?.email?.[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0 text-right">
                <p className="text-sm font-medium truncate">{user?.email}</p>
                <p className="text-xs text-gray-500">مدير النظام</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-gray-400 hover:text-white hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </aside>
      </>
    )}

      {/* Main Content */}
      <main className={cn("flex-1 overflow-y-auto p-4 md:p-8", isSeller && "p-0")}>
        {isSeller ? (
          <POS user={user} onClose={() => {}} />
        ) : (
          <>
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <button 
                  onClick={() => setShowSidebar(true)}
                  className="md:hidden p-2 bg-white/5 rounded-lg border border-white/10"
                >
                  <LayoutDashboard className="w-6 h-6 text-brand-500" />
                </button>
                <div>
                  <h2 className="text-2xl font-bold">أهلاً بك!</h2>
                  <p className="text-gray-400">إليك ملخص حالة المخزن اليوم.</p>
                </div>
              </div>
            <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative">
                  <button 
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all relative"
                  >
                    <Bell className="w-5 h-5" />
                    {notifications.filter(n => !n.read).length > 0 && (
                      <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full border-2 border-dark-bg"></span>
                    )}
                  </button>

                  {showNotifications && (
                    <div className="absolute left-0 top-full mt-2 w-80 glass-card p-4 z-[100] shadow-2xl border border-white/10 animate-in fade-in slide-in-from-top-2">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-bold">التنبيهات</h4>
                        <button 
                          onClick={() => setNotifications(prev => prev.map(n => ({ ...n, read: true })))}
                          className="text-[10px] text-brand-500 hover:underline"
                        >
                          تحديد الكل كمقروء
                        </button>
                      </div>
                      <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                        {notifications.length === 0 ? (
                          <p className="text-center text-gray-500 text-sm py-4">لا توجد تنبيهات جديدة</p>
                        ) : (
                          notifications.map(n => (
                            <div key={n.id} className={cn(
                              "p-3 rounded-lg border transition-all",
                              n.read ? "bg-white/5 border-white/5" : "bg-brand-500/5 border-brand-500/20"
                            )}>
                              <p className="text-sm text-gray-200 mb-1">{n.message}</p>
                              <p className="text-[10px] text-gray-500">{n.time.toLocaleTimeString('ar-EG')}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* New Notification Toast */}
                {newNotificationToast && (
                  <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] bg-brand-600 text-white px-6 py-3 rounded-2xl shadow-2xl shadow-brand-500/20 flex items-center gap-3 animate-in fade-in slide-in-from-top-4">
                    <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs opacity-80">تنبيه جديد</p>
                      <p className="font-bold">{newNotificationToast.message}</p>
                    </div>
                    <button 
                      onClick={() => setNewNotificationToast(null)}
                      className="p-1 hover:bg-white/10 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <button 
                  onClick={() => setShowPOS(true)}
                  className="px-4 py-2 bg-brand-500/10 text-brand-500 border border-brand-500/20 rounded-xl flex items-center gap-2 hover:bg-brand-500/20 transition-all"
                >
                  <Smartphone className="w-4 h-4" />
                  نظام البيع (POS)
                </button>
                <button 
                  onClick={() => setShowAddProductModal(true)}
                  className="btn-primary flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  صنف جديد
                </button>
              </div>
            </header>

            {showPOS && <POS user={user} onClose={() => setShowPOS(false)} />}

            {activeTab === 'reconciliation' ? (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-xl font-bold">تقفيل الوردية</h3>
                    <p className="text-sm text-gray-500">متابعة جرد العربية ومطابقة المبيعات.</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="relative group">
                      <button
                        onClick={comingSoon}
                        className="p-2 bg-white/5 border border-white/10 rounded-lg text-gray-400 hover:text-white transition-all flex items-center gap-2 text-xs"
                        title="قريباً"
                      >
                        <Settings2 className="w-4 h-4" />
                        تخصيص تقرير PDF
                      </button>
                      <div className="absolute left-0 top-full mt-2 w-64 glass-card p-4 z-20 hidden group-hover:block shadow-2xl border border-white/10">
                        <h4 className="text-xs font-bold text-gray-500 uppercase mb-3">أعمدة التقرير</h4>
                        <div className="space-y-2">
                          {Object.entries(reportColumns).map(([key, value]) => (
                            <label key={key} className="flex items-center gap-2 cursor-pointer">
                              <input 
                                type="checkbox" 
                                checked={value}
                                onChange={() => setReportColumns(prev => ({ ...prev, [key]: !value }))}
                                className="rounded border-white/10 bg-dark-bg text-brand-500 focus:ring-brand-500"
                              />
                              <span className="text-sm text-gray-300">
                                {key === 'start_car_qty' ? 'تحميل العربية' :
                                 key === 'total_sales_amount' ? 'إجمالي المبيعات' :
                                 key === 'expected_end_qty' ? 'المخزن المتوقع' :
                                 key === 'end_car_qty' ? 'الجرد الفعلي' :
                                 'العجز/الزيادة'}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {shifts.map(shift => {
                    const currentCarQty = products.reduce((acc, p) => acc + (p.car_qty || 0), 0);
                    const expectedEndQty = shift.status === 'completed' 
                      ? (shift.expected_end_qty !== undefined ? shift.expected_end_qty : (shift.start_car_qty - (shift.total_sold_qty || 0)))
                      : currentCarQty;
                    const isLoss = shift.status === 'completed' && (shift.end_car_qty || 0) < expectedEndQty;
                    
                    return (
                      <div key={shift.id} className="glass-card p-6">
                        <div className="flex justify-between items-start mb-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                              <History className="w-6 h-6 text-gray-400" />
                            </div>
                            <div className="text-right">
                              <p className="font-bold">وردية #{shift.id.slice(0, 8)}</p>
                              <p className="text-xs text-gray-500">
                                {new Date(shift.start_time).toLocaleDateString()} - {shift.end_time ? new Date(shift.end_time).toLocaleDateString() : 'نشطة'}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            {shift.status === 'completed' && (
                              <button 
                                onClick={() => generateShiftPDF(shift)}
                                className="px-3 py-1.5 bg-brand-500/10 text-brand-500 border border-brand-500/20 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-brand-500/20 transition-all"
                              >
                                <ClipboardCheck className="w-3.5 h-3.5" />
                                تحميل التقرير (PDF)
                              </button>
                            )}
                            <span className={cn(
                              "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                              shift.status === 'active' ? "bg-emerald-500/10 text-emerald-500" : "bg-gray-500/10 text-gray-500"
                            )}>
                              {shift.status === 'active' ? 'نشطة' : 'مكتملة'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-right">
                          <div>
                            <p className="text-xs text-gray-500 uppercase mb-1">تحميل العربية</p>
                            <p className="text-xl font-bold">{shift.start_car_qty} قطعة</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 uppercase mb-1">إجمالي المبيعات</p>
                            <p className="text-xl font-bold text-brand-500">{shift.total_sales_amount.toLocaleString()} ج.م</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 uppercase mb-1">المخزن المتوقع</p>
                            <p className="text-xl font-bold">{expectedEndQty.toFixed(0)} قطعة</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 uppercase mb-1">الجرد الفعلي</p>
                            <p className={cn(
                              "text-xl font-bold",
                              isLoss ? "text-red-500" : "text-white"
                            )}>
                              {shift.end_car_qty || '---'} قطعة
                            </p>
                            {isLoss && (
                              <p className="text-[10px] text-red-500 mt-1 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                عجز مكتشف: {expectedEndQty - (shift.end_car_qty || 0)} قطعة
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : activeTab === 'refill_requests' ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">طلبات التعبئة</h2>
                    <p className="text-sm text-gray-400">مراجعة ومعالجة طلبات تعبئة سيارات المناديب</p>
                  </div>
                </div>
                <div className="glass-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-dark-bg/50 text-gray-400 text-sm uppercase tracking-wider">
                          <th className="px-6 py-4 font-medium">التاريخ</th>
                          <th className="px-6 py-4 font-medium">المندوب</th>
                          <th className="px-6 py-4 font-medium">الحالة</th>
                          <th className="px-6 py-4 font-medium">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-border">
                        {refillRequests.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                              لا توجد طلبات تعبئة حالياً
                            </td>
                          </tr>
                        ) : (
                          refillRequests.map((request) => (
                            <tr key={request.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-4 text-sm text-gray-300">
                                {new Date(request.created_at).toLocaleString('ar-EG')}
                              </td>
                              <td className="px-6 py-4 font-medium">
                                {request.seller_name}
                              </td>
                              <td className="px-6 py-4">
                                <span className={cn(
                                  "px-2.5 py-1 rounded-full text-xs font-medium",
                                  request.status === 'pending' ? "bg-amber-500/10 text-amber-500 border border-amber-500/20" :
                                  "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                                )}>
                                  {request.status === 'pending' ? 'قيد الانتظار' : 'مكتمل'}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                {request.status === 'pending' && (user?.user_metadata?.role === 'general_manager' || user?.user_metadata?.role === 'inventory_manager') && (
                                  <button 
                                    onClick={async () => {
                                      // Just mark as completed for now, and instruct the GM to use the inventory tab
                                      try {
                                        await supabase
                                          .from('refill_requests')
                                          .update({
                                            status: 'completed',
                                            completed_at: new Date().toISOString()
                                          })
                                          .eq('id', request.id);
                                        alert('تمت الموافقة على الطلب. يرجى التوجه للمخزن لتحميل الأصناف للعربية.');
                                        setActiveTab('inventory');
                                      } catch (error) {
                                        console.error('Error approving request:', error);
                                      }
                                    }}
                                    className="px-3 py-1.5 bg-brand-500 hover:bg-brand-600 text-white rounded-lg text-sm font-medium transition-colors"
                                  >
                                    معالجة الطلب
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : activeTab === 'sellers' ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">إدارة المندوبين</h2>
                    <p className="text-sm text-gray-400">تحكم في وصول مناديب السيارات للمنظومة</p>
                  </div>
                  <button 
                    onClick={() => setShowAddSellerModal(true)}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة مندوب جديد
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sellers.map((seller) => {
                    const partialInvoicesCount = sales.filter(s => s.seller_id === seller.id && s.status === 'partial').length;
                    
                    return (
                      <div key={seller.id} className="glass-card p-6 flex flex-col gap-4 relative group hover:border-brand-500/30 transition-all">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-brand-500/20 flex items-center justify-center text-brand-500 font-bold text-xl">
                              {seller.name.charAt(0)}
                            </div>
                            <div className="text-right">
                              <h3 className="font-bold text-white">{seller.name}</h3>
                              <p className="text-xs text-gray-500">تاريخ الإضافة: {new Date(seller.created_at).toLocaleDateString('ar-EG')}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => generateToken(seller.id)}
                              className="p-2.5 text-brand-500 hover:bg-brand-500/10 rounded-xl transition-all border border-brand-500/20"
                              title="توليد كود دخول سحري"
                            >
                              <QrCode className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => setShowDeleteConfirm({
                                isOpen: true,
                                type: 'seller',
                                id: seller.id,
                                name: seller.name
                              })}
                              className="p-2.5 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all border border-white/5"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 py-2">
                          <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                            <p className="text-[10px] text-gray-500 uppercase mb-1">فواتير آجلة</p>
                            <p className={cn(
                              "text-lg font-bold",
                              partialInvoicesCount > 0 ? "text-rose-500" : "text-white"
                            )}>
                              {partialInvoicesCount}
                            </p>
                          </div>
                          <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-center">
                            <p className="text-[10px] text-gray-500 uppercase mb-1">الحالة</p>
                            <div className="flex items-center justify-center gap-1.5">
                              {seller.token_expires_at && new Date(seller.token_expires_at) > new Date() ? (
                                <span className="text-emerald-500 text-xs font-medium flex items-center gap-1">
                                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  نشط
                                </span>
                              ) : (
                                <span className="text-gray-500 text-xs">خامل</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-gray-400 border-t border-white/5 pt-4">
                          <div className="flex items-center gap-1.5">
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>دخول بدون كلمة سر</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {sellers.length === 0 && (
                    <div className="col-span-full py-12 text-center glass-card">
                      <UserCheck className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-400">لا يوجد مناديب حالياً. ابدأ بإضافة أول مندوب.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === 'debtors' ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">الديون (الآجل)</h2>
                    <p className="text-sm text-gray-400">متابعة المبالغ المتبقية على العملاء</p>
                  </div>
                </div>
                <div className="glass-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-dark-bg/50 text-gray-400 text-sm uppercase tracking-wider">
                          <th className="px-6 py-4 font-medium">العميل</th>
                          <th className="px-6 py-4 font-medium">إجمالي الديون</th>
                          <th className="px-6 py-4 font-medium">عدد الفواتير الآجلة</th>
                          <th className="px-6 py-4 font-medium">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-border">
                        {debtorsList.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                              لا توجد ديون مسجلة حالياً.
                            </td>
                          </tr>
                        ) : (
                          debtorsList.map((debtor, idx) => (
                            <tr key={idx} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-4 font-medium">{debtor.customer_name}</td>
                              <td className="px-6 py-4 text-amber-500 font-bold">{debtor.total_debt.toLocaleString()} ج.م</td>
                              <td className="px-6 py-4 text-gray-400">{debtor.sales.length} فواتير</td>
                              <td className="px-6 py-4">
                                <button 
                                  onClick={() => {
                                    setSettleDebtCustomer(debtor);
                                    setSettleAmount(debtor.total_debt.toString());
                                  }}
                                  className="px-4 py-2 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 rounded-lg text-sm font-bold transition-colors"
                                >
                                  تسديد دفعة
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : activeTab === 'sales' ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">سجل المبيعات</h2>
                    <p className="text-sm text-gray-400">جميع عمليات البيع التي تمت</p>
                  </div>
                </div>
                <div className="glass-card overflow-hidden">
                  {/* Desktop/tablet table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-dark-bg/50 text-gray-400 text-sm uppercase tracking-wider">
                          <th className="px-6 py-4 font-medium">رقم العملية</th>
                          <th className="px-6 py-4 font-medium">التاريخ</th>
                          <th className="px-6 py-4 font-medium">العميل</th>
                          <th className="px-6 py-4 font-medium">الإجمالي</th>
                          <th className="px-6 py-4 font-medium">الحالة</th>
                          {user?.user_metadata?.role === 'general_manager' && (
                            <th className="px-6 py-4 font-medium">إجراءات</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-border">
                        {sales.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                              لا توجد مبيعات مسجلة حالياً.
                            </td>
                          </tr>
                        ) : (
                          sales.map((sale) => (
                            <tr key={sale.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-4 text-sm font-mono text-gray-400">#{sale.id.slice(0, 8)}</td>
                              <td className="px-6 py-4 text-sm text-gray-400">{new Date(sale.created_at).toLocaleString('ar-EG')}</td>
                              <td className="px-6 py-4 font-medium">{sale.customer_name || 'عميل نقدي'}</td>
                              <td className="px-6 py-4 font-bold text-brand-500">{sale.total_amount.toLocaleString()} ج.م</td>
                              <td className="px-6 py-4">
                                {sale.remaining_amount > 0 ? (
                                  <span className="px-3 py-1 bg-rose-500/10 text-rose-500 rounded-full text-xs font-bold border border-rose-500/20">
                                    آجل ({sale.remaining_amount.toLocaleString()} ج.م)
                                  </span>
                                ) : (
                                  <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-full text-xs font-bold border border-emerald-500/20">
                                    مكتملة
                                  </span>
                                )}
                              </td>
                              {user?.user_metadata?.role === 'general_manager' && (
                                <td className="px-6 py-4">
                                  <button 
                                    onClick={() => setShowDeleteConfirm({
                                      isOpen: true,
                                      type: 'sale',
                                      id: sale.id,
                                      name: `عملية رقم #${sale.id.slice(0, 8)}`
                                    })}
                                    className="p-1.5 hover:bg-red-500/20 hover:text-red-500 rounded-md transition-colors"
                                    title="حذف العملية"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile card layout */}
                  <div className="md:hidden divide-y divide-dark-border">
                    {sales.length === 0 ? (
                      <div className="px-6 py-12 text-center text-gray-500">
                        لا توجد مبيعات مسجلة حالياً.
                      </div>
                    ) : (
                      sales.map((sale) => (
                        <div key={sale.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-mono text-gray-400">#{sale.id.slice(0, 8)}</span>
                            <span className="text-xs text-gray-400">{new Date(sale.created_at).toLocaleString('ar-EG')}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-bold truncate">{sale.customer_name || 'عميل نقدي'}</span>
                            <span className="font-bold text-brand-500 whitespace-nowrap">{sale.total_amount.toLocaleString()} ج.م</span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              {sale.remaining_amount > 0 ? (
                                <span className="px-3 py-1 bg-rose-500/10 text-rose-500 rounded-full text-xs font-bold border border-rose-500/20">
                                  آجل ({sale.remaining_amount.toLocaleString()} ج.م)
                                </span>
                              ) : (
                                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-full text-xs font-bold border border-emerald-500/20">
                                  مكتملة
                                </span>
                              )}
                            </div>
                            {user?.user_metadata?.role === 'general_manager' && (
                              <button
                                onClick={() => setShowDeleteConfirm({
                                  isOpen: true,
                                  type: 'sale',
                                  id: sale.id,
                                  name: `عملية رقم #${sale.id.slice(0, 8)}`
                                })}
                                className="p-2 -m-2 hover:bg-red-500/20 hover:text-red-500 rounded-lg transition-colors"
                                title="حذف العملية"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : activeTab === 'reports' ? (
              <Reports user={user} />
            ) : activeTab === 'suppliers' ? (
              <Suppliers user={user} />
            ) : activeTab === 'customers' ? (
              <Customers user={user} />
            ) : (
              <>
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                  <StatCard 
                    icon={<TrendingUp className="text-emerald-500" />} 
                    label="إجمالي المبيعات" 
                    value={`${totalSalesAmount.toLocaleString()} ج.م`} 
                    trend="إجمالي مبيعات المنظومة"
                  />
                  <StatCard 
                    icon={<Users className="text-blue-500" />} 
                    label="عملاء نشطون" 
                    value={activeCustomersCount} 
                    trend="عملاء قاموا بعمليات شراء"
                  />
                  <StatCard 
                    icon={<AlertTriangle className="text-amber-500" />} 
                    label="نواقص المخزن" 
                    value={lowStockItems.length} 
                    trend="أصناف تحت حد الطلب"
                    warning={lowStockItems.length > 0}
                  />
                  <StatCard 
                    icon={<Smartphone className="text-brand-500" />} 
                    label="نواقص العربية" 
                    value={carLowStockItems.length} 
                    trend="أصناف تحتاج تعبئة"
                    warning={carLowStockItems.length > 0}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                  {/* Recent Sales Summary */}
                  <div className="lg:col-span-2 glass-card overflow-hidden">
                    <div className="p-6 border-b border-dark-border flex justify-between items-center">
                      <h3 className="text-lg font-semibold">آخر العمليات</h3>
                      <button 
                        onClick={() => setActiveTab('sales')}
                        className="text-brand-500 hover:text-brand-400 text-sm font-bold flex items-center gap-1"
                      >
                        عرض الكل
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-right">
                        <thead>
                          <tr className="bg-dark-bg/50 text-gray-400 text-xs uppercase tracking-wider">
                            <th className="px-6 py-3 font-medium">العميل</th>
                            <th className="px-6 py-3 font-medium">الإجمالي</th>
                            <th className="px-6 py-3 font-medium">الحالة</th>
                            <th className="px-6 py-3 font-medium">التاريخ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-dark-border">
                          {recentSales.map((sale) => (
                            <tr key={sale.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-4 text-sm font-medium">{sale.customer_name || 'عميل نقدي'}</td>
                              <td className="px-6 py-4 text-sm font-bold text-brand-500">{sale.total_amount.toLocaleString()} ج.م</td>
                              <td className="px-6 py-4">
                                {sale.remaining_amount > 0 ? (
                                  <span className="px-2 py-0.5 bg-amber-500/10 text-amber-500 rounded-full text-[10px] font-bold">آجل</span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 rounded-full text-[10px] font-bold">مكتمل</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-xs text-gray-500">{new Date(sale.created_at).toLocaleDateString('ar-EG')}</td>
                            </tr>
                          ))}
                          {recentSales.length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-6 py-8 text-center text-gray-500">لا توجد مبيعات مؤخراً</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Quick Actions or more stats */}
                  <div className="glass-card p-6">
                    <h3 className="text-lg font-semibold mb-6">إحصائيات سريعة</h3>
                    <div className="space-y-6">
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-sm">إجمالي الأصناف</span>
                        <span className="font-bold">{products.length}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-sm">إجمالي المخزون</span>
                        <span className="font-bold">{products.reduce((acc, p) => acc + (p.warehouse_qty || 0), 0)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-sm">إجمالي المديونيات</span>
                        <span className="font-bold text-red-500">{debtorsList.reduce((acc, d) => acc + d.total_debt, 0).toLocaleString()} ج.م</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Inventory Table */}
                <div className="glass-card overflow-hidden">
                  <div className="p-6 border-b border-dark-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold">إدارة المخزن</h3>
                      <div className="flex bg-white/5 rounded-lg p-1 border border-white/10 mr-4">
                        <button
                          onClick={() => setInventoryFilter('all')}
                          className={cn(
                            "px-3 py-1 rounded-md text-xs font-medium transition-all",
                            inventoryFilter === 'all' ? "bg-brand-500 text-white" : "text-gray-400 hover:text-white"
                          )}
                        >
                          الكل
                        </button>
                        <button
                          onClick={() => setInventoryFilter('low_warehouse')}
                          className={cn(
                            "px-3 py-1 rounded-md text-xs font-medium transition-all",
                            inventoryFilter === 'low_warehouse' ? "bg-amber-500 text-white" : "text-gray-400 hover:text-white"
                          )}
                        >
                          نواقص المخزن
                        </button>
                        <button
                          onClick={() => setInventoryFilter('low_car')}
                          className={cn(
                            "px-3 py-1 rounded-md text-xs font-medium transition-all",
                            inventoryFilter === 'low_car' ? "bg-brand-500 text-white" : "text-gray-400 hover:text-white"
                          )}
                        >
                          نواقص العربية
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                      <select 
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-dark-bg border border-dark-border rounded-xl px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        <option value="all">كل التصنيفات</option>
                        {categories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                      <CSVImport type="product" onImport={handleProductImport} />
                      <div className="relative">
                        <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
                        <input 
                          type="text" 
                          placeholder="بحث عن صنف..." 
                          className="input-field pr-10 py-1.5 text-sm w-64"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="bg-dark-bg/50 text-gray-400 text-sm uppercase tracking-wider">
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('name')}>الصنف</th>
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('category')}>التصنيف</th>
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('sell_price')}>السعر (شراء/بيع)</th>
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('wholesale_price')}>سعر الجملة</th>
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('warehouse_qty')}>رصيد المخزن</th>
                          <th className="px-6 py-4 font-medium cursor-pointer hover:text-white" onClick={() => handleSort('car_qty')}>رصيد العربية</th>
                          <th className="px-6 py-4 font-medium text-left">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-border">
                        {loading ? (
                          <tr>
                            <td colSpan={5} className="px-6 py-12 text-center">
                              <Loader2 className="w-8 h-8 animate-spin mx-auto text-brand-500 mb-2" />
                              <p className="text-gray-500">جاري تحميل المخزن...</p>
                            </td>
                          </tr>
                        ) : sortedProducts.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                              لا توجد أصناف.
                            </td>
                          </tr>
                        ) : (
                          sortedProducts.map((product) => (
                            <tr key={product.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-4">
                                <div 
                                  className="font-medium cursor-pointer hover:text-brand-500 transition-colors"
                                  onClick={() => {
                                    setSelectedProductDetails(product);
                                    fetchPriceHistory(product.id);
                                  }}
                                >
                                  {product.name}
                                </div>
                                <div className="text-xs text-gray-500">باركود: {product.barcode || 'غير متوفر'}</div>
                              </td>
                              <td className="px-6 py-4">
                                <span className="px-2 py-1 bg-dark-border rounded-md text-xs">
                                  {product.category}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                {editingPriceId === product.id ? (
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="number"
                                      value={editingPriceValue}
                                      onChange={(e) => setEditingPriceValue(e.target.value)}
                                      className="w-20 bg-dark-bg border border-dark-border rounded px-2 py-1 text-sm focus:outline-none focus:border-brand-500"
                                      autoFocus
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSavePrice(product.id);
                                        if (e.key === 'Escape') setEditingPriceId(null);
                                      }}
                                    />
                                    <button onClick={() => handleSavePrice(product.id)} className="text-emerald-500 hover:text-emerald-400 p-1">
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => setEditingPriceId(null)} className="text-red-500 hover:text-red-400 p-1">
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <div 
                                      className="flex items-center gap-2 group cursor-pointer" 
                                      onClick={() => {
                                        setEditingPriceId(product.id);
                                        setEditingPriceValue(product.sell_price.toString());
                                        setEditingPriceType('sell');
                                      }}
                                    >
                                      <span className="font-bold text-brand-500">{product.sell_price} ج.م</span>
                                      <Edit2 className="w-3 h-3 text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                    <div 
                                      className="flex items-center gap-2 group cursor-pointer" 
                                      onClick={() => {
                                        setEditingPriceId(product.id);
                                        setEditingPriceValue(product.buy_price.toString());
                                        setEditingPriceType('buy');
                                      }}
                                    >
                                      <span className="text-xs text-gray-500">التكلفة: {product.buy_price} ج.م</span>
                                      <Edit2 className="w-2.5 h-2.5 text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <div className="text-sm text-purple-400">{product.wholesale_price ? `${product.wholesale_price} ج.م` : 'غير محدد'}</div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <span className={cn(
                                    "font-bold",
                                    (product.warehouse_qty || 0) < (product.warehouse_min || 5) 
                                      ? "text-amber-500" 
                                      : "text-white"
                                  )}>
                                    {product.warehouse_qty || 0}
                                  </span>
                                  <span className="text-xs text-gray-500">/ {product.unit}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <span className={cn(
                                    "font-bold",
                                    (product.car_qty || 0) < (product.car_min || 3) 
                                      ? "text-amber-500" 
                                      : "text-brand-500"
                                  )}>
                                    {product.car_qty || 0}
                                  </span>
                                  {(product.car_qty || 0) < (product.car_min || 3) && (
                                    <span className="text-[10px] bg-amber-500/10 text-amber-500 px-1.5 py-0.5 rounded-full">
                                      تحتاج تعبئة
                                    </span>
                                  )}
                                  <span className="text-xs text-gray-500">/ {product.unit}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-left">
                                <div className="flex justify-start gap-2">
                                  {(user?.user_metadata?.role === 'general_manager' || user?.user_metadata?.role === 'inventory_manager') && (
                                    <>
                                      <button 
                                        onClick={() => {
                                          setLoadCarProduct(product);
                                          setStockAmount('1');
                                        }}
                                        className="px-2 py-1 bg-brand-500/10 text-brand-500 hover:bg-brand-500/20 rounded-md transition-colors text-xs font-medium"
                                        title="تحميل للعربية"
                                      >
                                        تحميل للعربية
                                      </button>
                                      <button 
                                        onClick={() => {
                                          setAddStockProduct(product);
                                          setStockAmount('1');
                                        }}
                                        className="p-1.5 hover:bg-brand-500/20 hover:text-brand-500 rounded-md transition-colors"
                                      >
                                        <Plus className="w-4 h-4" />
                                      </button>
                                      <button 
                                        onClick={() => {
                                          setSelectedProductDetails(product);
                                          fetchPriceHistory(product.id);
                                        }}
                                        className="p-1.5 hover:bg-white/10 text-gray-400 hover:text-white rounded-md transition-colors"
                                        title="سجل الأسعار"
                                      >
                                        <History className="w-4 h-4" />
                                      </button>
                                      <button 
                                        onClick={() => setShowDeleteConfirm({
                                          isOpen: true,
                                          type: 'product',
                                          id: product.id,
                                          name: product.name
                                        })}
                                        className="p-1.5 hover:bg-red-500/20 hover:text-red-500 rounded-md transition-colors"
                                        title="حذف الصنف"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                      {user?.user_metadata?.role === 'general_manager' && (
                                        <button 
                                          onClick={() => updateStock(product.id, product.warehouse_qty || 0, -1, 'warehouse')}
                                          className="p-1.5 hover:bg-red-500/20 hover:text-red-500 rounded-md transition-colors"
                                        >
                                          <Minus className="w-4 h-4" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm.isOpen && (
        <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-card p-8 text-center relative">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-2xl font-bold mb-2">تأكيد الحذف</h3>
            <p className="text-gray-400 mb-8">
              هل أنت متأكد من رغبتك في حذف <span className="text-white font-bold">"{showDeleteConfirm.name}"</span>؟
              هذا الإجراء لا يمكن التراجع عنه.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowDeleteConfirm({ ...showDeleteConfirm, isOpen: false })}
                className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-all"
              >
                إلغاء
              </button>
              <button 
                onClick={() => {
                  if (showDeleteConfirm.type === 'product') handleDeleteProduct(showDeleteConfirm.id);
                  else if (showDeleteConfirm.type === 'seller') handleDeleteSeller(showDeleteConfirm.id);
                  else if (showDeleteConfirm.type === 'sale') handleDeleteSale(showDeleteConfirm.id);
                }}
                className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-500/20"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Details & Price History Modal */}
      {selectedProductDetails && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProductDetails(null);
          }}
        >
          <div className="w-full max-w-3xl glass-card p-8 relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setSelectedProductDetails(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-8">
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">{selectedProductDetails.name}</h3>
                <div className="flex flex-wrap gap-3">
                  <span className="px-3 py-1 bg-brand-500/10 text-brand-500 rounded-full text-xs font-bold">
                    {selectedProductDetails.category}
                  </span>
                  <span className="px-3 py-1 bg-white/5 text-gray-400 rounded-full text-xs">
                    باركود: {selectedProductDetails.barcode || 'غير متوفر'}
                  </span>
                  <span className="px-3 py-1 bg-white/5 text-gray-400 rounded-full text-xs">
                    الوحدة: {selectedProductDetails.unit}
                  </span>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4 w-full md:w-auto">
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                  <p className="text-xs text-gray-500 mb-1">رصيد المخزن</p>
                  <p className="text-xl font-bold text-white">{selectedProductDetails.warehouse_qty} {selectedProductDetails.unit}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                  <p className="text-xs text-gray-500 mb-1">رصيد العربية</p>
                  <p className="text-xl font-bold text-brand-500">{selectedProductDetails.car_qty} {selectedProductDetails.unit}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/20">
                <p className="text-xs text-emerald-500/70 mb-1">سعر الشراء</p>
                <p className="text-xl font-bold text-emerald-500">{selectedProductDetails.buy_price.toLocaleString()} ج.م</p>
              </div>
              <div className="bg-brand-500/10 p-4 rounded-2xl border border-brand-500/20">
                <p className="text-xs text-brand-500/70 mb-1">سعر البيع</p>
                <p className="text-xl font-bold text-brand-500">{selectedProductDetails.sell_price.toLocaleString()} ج.م</p>
              </div>
              <div className="bg-purple-500/10 p-4 rounded-2xl border border-purple-500/20">
                <p className="text-xs text-purple-500/70 mb-1">سعر الجملة</p>
                <p className="text-xl font-bold text-purple-500">{selectedProductDetails.wholesale_price?.toLocaleString() || '---'} ج.م</p>
              </div>
            </div>

            <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
              <History className="w-5 h-5 text-brand-500" />
              سجل تغيير الأسعار
            </h4>
            
            <div className="overflow-hidden rounded-xl border border-white/10">
              <table className="w-full text-right">
                <thead>
                  <tr className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                    <th className="px-6 py-3 font-medium">التاريخ</th>
                    <th className="px-6 py-3 font-medium">النوع</th>
                    <th className="px-6 py-3 font-medium">السعر القديم</th>
                    <th className="px-6 py-3 font-medium">السعر الجديد</th>
                    <th className="px-6 py-3 font-medium">الفرق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {priceHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500">لا يوجد سجل تغيير أسعار لهذا الصنف.</td>
                    </tr>
                  ) : (
                    priceHistory.map((history, idx) => {
                      const diff = history.new_price - history.old_price;
                      return (
                        <tr key={idx} className="hover:bg-white/5 transition-colors">
                          <td className="px-6 py-4 text-sm text-gray-400">{new Date(history.changed_at).toLocaleString('ar-EG')}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-bold",
                              history.type === 'buy' ? "bg-blue-500/10 text-blue-500" : "bg-purple-500/10 text-purple-500"
                            )}>
                              {history.type === 'buy' ? 'شراء' : 'بيع'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm">{history.old_price.toLocaleString()} ج.م</td>
                          <td className="px-6 py-4 text-sm font-bold text-white">{history.new_price.toLocaleString()} ج.م</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={cn(
                              "font-bold",
                              diff > 0 ? "text-emerald-500" : diff < 0 ? "text-red-500" : "text-gray-500"
                            )}>
                              {diff > 0 ? '+' : ''}{diff.toLocaleString()} ج.م
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Settle Debt Modal */}
      {settleDebtCustomer && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettleDebtCustomer(null);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setSettleDebtCustomer(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-center mb-6">تسديد دفعة من الدين</h3>
            <div className="space-y-4">
              <div className="text-center mb-4">
                <p className="text-gray-400">العميل: <span className="text-white font-bold">{settleDebtCustomer.customer_name}</span></p>
                <p className="text-gray-400">إجمالي الدين: <span className="text-amber-500 font-bold">{settleDebtCustomer.total_debt.toLocaleString()} ج.م</span></p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">المبلغ المراد تسديده</label>
                <input
                  type="number"
                  min="1"
                  max={settleDebtCustomer.total_debt}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full bg-dark-bg border border-dark-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-500"
                />
              </div>
              <button
                onClick={handleSettleDebt}
                className="w-full py-3 rounded-xl font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
              >
                تأكيد التسديد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Load Car Modal */}
      {loadCarProduct && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLoadCarProduct(null);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setLoadCarProduct(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-center mb-6">تحميل للعربية</h3>
            <div className="space-y-4">
              <div className="text-center mb-4">
                <p className="text-gray-400">الصنف: <span className="text-white font-bold">{loadCarProduct.name}</span></p>
                <p className="text-gray-400">الرصيد المتاح في المخزن: <span className="text-brand-500 font-bold">{loadCarProduct.warehouse_qty || 0}</span></p>
                <p className="text-gray-400">الرصيد الحالي في العربية: <span className="text-amber-500 font-bold">{loadCarProduct.car_qty || 0}</span> <span className="text-xs">(حد الطلب: {loadCarProduct.car_min || 3})</span></p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">الكمية المراد تحميلها</label>
                <input
                  type="number"
                  min="1"
                  max={loadCarProduct.warehouse_qty || 0}
                  value={stockAmount}
                  onChange={(e) => setStockAmount(e.target.value)}
                  className="w-full bg-dark-bg border border-dark-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-500"
                />
              </div>
              <button
                onClick={() => {
                  const amount = parseInt(stockAmount);
                  if (isNaN(amount) || amount <= 0) {
                    alert('يرجى إدخال كمية صحيحة');
                    return;
                  }
                  if (amount > (loadCarProduct.warehouse_qty || 0)) {
                    alert('الكمية تتجاوز الرصيد المتاح في المخزن');
                    return;
                  }
                  
                  updateStock(loadCarProduct.id, loadCarProduct.warehouse_qty || 0, -amount, 'warehouse');
                  updateStock(loadCarProduct.id, loadCarProduct.car_qty || 0, amount, 'car');
                  
                  // Success: Clear state and close modal
                  setStockAmount('');
                  setLoadCarProduct(null);
                }}
                className="w-full py-3 rounded-xl font-medium bg-brand-500 hover:bg-brand-600 text-white transition-colors"
              >
                تأكيد التحميل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Stock Modal */}
      {addStockProduct && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddStockProduct(null);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setAddStockProduct(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-center mb-6">إضافة رصيد للمخزن</h3>
            <div className="space-y-4">
              <div className="text-center mb-4">
                <p className="text-gray-400">الصنف: <span className="text-white font-bold">{addStockProduct.name}</span></p>
                <p className="text-gray-400">الرصيد الحالي: <span className="text-brand-500 font-bold">{addStockProduct.warehouse_qty || 0}</span></p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">الكمية المضافة</label>
                <input
                  type="number"
                  min="1"
                  value={stockAmount}
                  onChange={(e) => setStockAmount(e.target.value)}
                  className="w-full bg-dark-bg border border-dark-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-500"
                />
              </div>
              <button
                onClick={() => {
                  const amount = parseInt(stockAmount);
                  if (isNaN(amount) || amount <= 0) {
                    alert('يرجى إدخال كمية صحيحة');
                    return;
                  }
                  
                  updateStock(addStockProduct.id, addStockProduct.warehouse_qty || 0, amount, 'warehouse');
                  
                  // Success: Clear state and close modal
                  setStockAmount('');
                  setAddStockProduct(null);
                }}
                className="w-full py-3 rounded-xl font-medium bg-brand-500 hover:bg-brand-600 text-white transition-colors"
              >
                تأكيد الإضافة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProductModal && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddProductModal(false);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setShowAddProductModal(false)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-center mb-6">إضافة صنف جديد</h3>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const newProduct = {
                name: formData.get('name') as string,
                category: formData.get('category') as string,
                buy_price: Number(formData.get('buy_price')),
                sell_price: Number(formData.get('sell_price')),
                wholesale_price: Number(formData.get('wholesale_price')) || null,
                warehouse_qty: Number(formData.get('warehouse_qty')),
                warehouse_min: Number(formData.get('warehouse_min')),
                car_qty: Number(formData.get('car_qty')),
                car_min: Number(formData.get('car_min')),
                unit: formData.get('unit') as string,
                barcode: formData.get('barcode') as string,
                company_id: user?.user_metadata?.company_id || 'default',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              };
              
              try {
                const { data: insertedProduct, error: insertError } = await supabase
                  .from('products')
                  .insert(newProduct)
                  .select()
                  .single();

                if (insertError) throw insertError;

                if (insertedProduct) {
                  // Record initial prices in history
                  const { error: historyError } = await supabase.from('price_history').insert([
                    {
                      product_id: insertedProduct.id,
                      company_id: insertedProduct.company_id,
                      old_price: 0,
                      new_price: insertedProduct.buy_price,
                      type: 'buy',
                      changed_at: new Date().toISOString()
                    },
                    {
                      product_id: insertedProduct.id,
                      company_id: insertedProduct.company_id,
                      old_price: 0,
                      new_price: insertedProduct.sell_price,
                      type: 'sell',
                      changed_at: new Date().toISOString()
                    }
                  ]);
                  if (historyError) throw historyError;
                }

                setShowAddProductModal(false);
                fetchProducts();
              } catch (error) {
                console.error('Error adding product:', error);
                alert('حدث خطأ أثناء إضافة الصنف');
              }
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2 text-right">اسم الصنف</label>
                <input required name="name" type="text" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">التصنيف</label>
                  <input required name="category" type="text" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">الوحدة (مثال: كرتونة)</label>
                  <input required name="unit" type="text" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">تكلفة الشراء</label>
                  <input required name="buy_price" type="number" step="0.01" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">سعر البيع (قطاعي)</label>
                  <input required name="sell_price" type="number" step="0.01" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">سعر الجملة</label>
                  <input name="wholesale_price" type="number" step="0.01" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">الرصيد الافتتاحي (مخزن)</label>
                  <input required name="warehouse_qty" type="number" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">حد نواقص المخزن</label>
                  <input required name="warehouse_min" type="number" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">الرصيد الافتتاحي (عربية)</label>
                  <input required name="car_qty" type="number" defaultValue="0" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2 text-right">حد نواقص العربية</label>
                  <input required name="car_min" type="number" defaultValue="3" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2 text-right">الباركود (اختياري)</label>
                <input name="barcode" type="text" className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-white text-right focus:outline-none focus:border-brand-500" />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(false)}
                  className="flex-1 py-3 rounded-xl font-medium border border-white/10 hover:bg-white/5 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl font-medium bg-brand-500 hover:bg-brand-600 text-white transition-colors"
                >
                  حفظ الصنف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Seller Modal */}
      {showAddSellerModal && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddSellerModal(false);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setShowAddSellerModal(false)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-center mb-6">إضافة مندوب جديد</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2 text-right">اسم المندوب</label>
                <input
                  type="text"
                  value={newSellerName}
                  onChange={(e) => setNewSellerName(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white text-right focus:outline-none focus:border-brand-500 transition-colors"
                  placeholder="أدخل اسم المندوب..."
                  autoFocus
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setShowAddSellerModal(false);
                    setNewSellerName('');
                  }}
                  className="flex-1 py-3 rounded-xl font-medium border border-white/10 hover:bg-white/5 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  onClick={async () => {
                    if (newSellerName.trim()) {
                      try {
                        await supabase.from('users').insert({ 
                          name: newSellerName.trim(), 
                          username: newSellerName.trim().toLowerCase().replace(/\s+/g, '_') + '_' + Math.floor(Math.random() * 10000),
                          role: 'seller', 
                          active: true, 
                          created_at: new Date().toISOString(), 
                          company_id: user?.user_metadata?.company_id || 'default' 
                        });
                        fetchSellers();
                        setShowAddSellerModal(false);
                        setNewSellerName('');
                      } catch (e) {
                        console.error(e);
                      }
                    }
                  }}
                  disabled={!newSellerName.trim()}
                  className="flex-1 py-3 rounded-xl font-medium bg-brand-500 hover:bg-brand-600 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  إضافة المندوب
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Seller Modal */}
      {sellerToDelete && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSellerToDelete(null);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setSellerToDelete(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-500/20 text-red-500 mb-4 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-center mb-2">حذف المندوب</h3>
            <p className="text-gray-400 text-center mb-6">
              هل أنت متأكد من حذف المندوب <span className="text-white font-medium">{sellerToDelete.name}</span>؟ سيتم إلغاء وصوله فوراً.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setSellerToDelete(null)}
                className="flex-1 py-3 rounded-xl font-medium border border-white/10 hover:bg-white/5 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={async () => {
                  try {
                    await supabase.from('users').delete().eq('id', sellerToDelete.id);
                    fetchSellers();
                    setSellerToDelete(null);
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="flex-1 py-3 rounded-xl font-medium bg-red-500 hover:bg-red-600 text-white transition-colors"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Sale Modal */}
      {saleToDelete && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSaleToDelete(null);
          }}
        >
          <div className="bg-dark-card border border-white/10 rounded-2xl w-full max-w-md p-6 animate-in zoom-in-95 duration-200 relative">
            <button 
              onClick={() => setSaleToDelete(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-500/20 text-red-500 mb-4 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-center mb-2">حذف العملية</h3>
            <p className="text-gray-400 text-center mb-6">
              هل أنت متأكد من حذف هذه العملية؟ سيتم استرجاع الرصيد للعربية.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setSaleToDelete(null)}
                className="flex-1 py-3 rounded-xl font-medium border border-white/10 hover:bg-white/5 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={async () => {
                  try {
                    // Fetch sale items before deleting the sale (due to CASCADE delete)
                    const { data: saleItems } = await supabase.from('sale_items').select('*').eq('sale_id', saleToDelete.id);
                    
                    await supabase.from('sales').delete().eq('id', saleToDelete.id);
                    
                    if (saleItems) {
                      for (const item of saleItems) {
                        const { data: product } = await supabase.from('products').select('car_qty').eq('id', item.product_id).single();
                        if (product) {
                          await supabase.from('products').update({ car_qty: product.car_qty + item.qty }).eq('id', item.product_id);
                        }
                      }
                    }
                    
                    fetchSales();
                    setSaleToDelete(null);
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="flex-1 py-3 rounded-xl font-medium bg-red-500 hover:bg-red-600 text-white transition-colors"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {selectedSellerForQR && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedSellerForQR(null);
          }}
        >
          <div className="glass-card w-full max-w-md p-8 relative animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setSelectedSellerForQR(null)}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-full bg-brand-500/20 flex items-center justify-center text-brand-500 font-bold text-2xl mx-auto mb-4">
                {selectedSellerForQR.name.charAt(0)}
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">كود الدخول السحري</h3>
              <p className="text-gray-400">للمندوب: <span className="text-white font-medium">{selectedSellerForQR.name}</span></p>
            </div>

            <div className="bg-white p-6 rounded-3xl flex flex-col items-center gap-4 shadow-2xl shadow-brand-500/10 mb-8">
              <QRCodeSVG 
                value={`${window.location.origin}/login?token=${selectedSellerForQR.login_token}`}
                size={220}
                level="H"
                includeMargin={true}
              />
              <div className="text-center">
                <p className="text-xs font-bold text-black mb-1">امسح الكود للدخول الفوري</p>
                <p className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">STOCKFLOW MAGIC LOGIN</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <History className="w-4 h-4" />
                  <span>صالح حتى:</span>
                </div>
                <span className="text-xs font-bold text-emerald-500">
                  {new Date(selectedSellerForQR.token_expires_at).toLocaleTimeString('ar-EG')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => copyToClipboard(`${window.location.origin}/login?token=${selectedSellerForQR.login_token}`)}
                  className="flex items-center justify-center gap-2 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-all border border-white/10 text-sm"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'تم النسخ' : 'نسخ الرابط'}
                </button>
                <button 
                  onClick={() => window.open(`${window.location.origin}/login?token=${selectedSellerForQR.login_token}`, '_blank')}
                  className="flex items-center justify-center gap-2 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl transition-all shadow-lg shadow-brand-500/20 text-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  فتح الرابط
                </button>
              </div>

              <button 
                onClick={() => generateToken(selectedSellerForQR.id)}
                className="w-full py-3 text-gray-400 hover:text-white text-sm transition-colors flex items-center justify-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                توليد كود جديد (تحديث)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
);
}

function NavItem({ icon, label, active = false }: { icon: React.ReactNode, label: string, active?: boolean }) {
  return (
    <div className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
      active ? "bg-brand-600 text-white shadow-lg shadow-brand-600/20" : "text-gray-400 hover:text-white hover:bg-white/5"
    )}>
      {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: "w-5 h-5" })}
      <span className="font-medium">{label}</span>
    </div>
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
