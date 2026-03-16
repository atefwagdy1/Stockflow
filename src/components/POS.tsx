import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Search, 
  Check, 
  X, 
  Loader2, 
  History, 
  Play, 
  Square,
  ArrowRight,
  User as UserIcon,
  Package,
  CloudOff,
  LogOut,
  AlertTriangle,
  Bell
} from 'lucide-react';
import { Product, Shift, Sale } from '../types';
import { cn } from '../lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface POSProps {
  user: any;
  onClose: () => void;
}

export default function POS({ user, onClose }: POSProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState<{ product: Product, qty: number }[]>([]);
  const [activeShift, setActiveShift] = useState<Shift | null>(null);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showEndShiftModal, setShowEndShiftModal] = useState(false);
  const [showOfflineSuccess, setShowOfflineSuccess] = useState(false);
  const [initialStockCheck, setInitialStockCheck] = useState<Record<string, number>>({});
  const [endStockCheck, setEndStockCheck] = useState<Record<string, number>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [mobileTab, setMobileTab] = useState<'sales' | 'inventory' | 'history'>('sales');
  const [showCartMobile, setShowCartMobile] = useState(false);
  const [isWholesale, setIsWholesale] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showRefillModal, setShowRefillModal] = useState(false);
  const [showStockTransferModal, setShowStockTransferModal] = useState(false);
  const [selectedTransferProduct, setSelectedTransferProduct] = useState<Product | null>(null);
  const [transferQty, setTransferQty] = useState('1');
  const [customerName, setCustomerName] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);

  const [isPartialPayment, setIsPartialPayment] = useState(false);
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'low_car'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [notifications, setNotifications] = useState<{id: string, message: string, time: Date, read: boolean}[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [newNotificationToast, setNewNotificationToast] = useState<{message: string} | null>(null);

  const categories = React.useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return Array.from(cats);
  }, [products]);

  useEffect(() => {
    fetchProducts();
    checkActiveShift();
    
    // Check offline queue
    const pendingSales = JSON.parse(localStorage.getItem("pending_sales") || "[]");
    setOfflineQueueCount(pendingSales.length);

    // Real-time notifications for partial sales
    const channel = supabase
      .channel('pos-partial-sales')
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

  useEffect(() => {
    const savedCart = localStorage.getItem('active_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Failed to restore cart", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('active_cart', JSON.stringify(cart));
  }, [cart]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', companyId);
        
      if (error) throw error;
      
      // Merge per-seller car stock (car_stock) into product.car_qty for POS display.
      const sellerId = user?.uid || user?.id;
      let carStockByProductId: Record<string, number> = {};

      if (sellerId) {
        const { data: carStockRows, error: carStockError } = await supabase
          .from('car_stock')
          .select('product_id,qty')
          .eq('company_id', companyId)
          .eq('seller_id', sellerId);
        if (carStockError) throw carStockError;
        carStockByProductId = Object.fromEntries((carStockRows ?? []).map((r: any) => [r.product_id, r.qty]));
      }

      const mapped = data.map((doc: any) => ({
        id: doc.id,
        ...doc,
        warehouse_qty: doc.warehouse_qty || 0,
        warehouse_min: doc.warehouse_min || 0,
        car_qty: carStockByProductId[doc.id] ?? 0,
        car_min: doc.car_min || 0
      }));
      setProducts(mapped);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
    setLoading(false);
  };

  const checkActiveShift = async () => {
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { data, error } = await supabase
        .from('shifts')
        .select('*')
        .eq('company_id', companyId)
        .eq('seller_id', user.uid || user.id)
        .eq('status', 'active');
        
      if (error) throw error;
      
      if (data && data.length > 0) {
        setActiveShift(data[0]);
      } else {
        setShowShiftModal(true);
      }
    } catch (error) {
      console.error('Error checking active shift:', error);
      setShowShiftModal(true);
    }
  };

  // --- Data Handlers (Separated for Cursor Migration) ---
  const startShift = async () => {
    setIsProcessing(true);
    const totalQty = Object.values(initialStockCheck).reduce((a: number, b: number) => a + b, 0);
    
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const newShift = {
        seller_id: user.uid || user.id,
        start_time: new Date().toISOString(),
        start_car_qty: totalQty,
        status: 'active',
        total_sales_amount: 0,
        total_sold_qty: 0,
        company_id: companyId
      };
      const { data, error } = await supabase
        .from('shifts')
        .insert(newShift)
        .select()
        .single();
        
      if (error) throw error;
      
      setActiveShift(data);
      setShowShiftModal(false);
    } catch (error) {
      console.error('Error starting shift:', error);
      alert('حدث خطأ أثناء بدء الوردية');
    } finally {
      setIsProcessing(false);
    }
  };

  const endShift = async () => {
    if (!activeShift) return;
    setIsProcessing(true);

    const totalEndQty = Object.values(endStockCheck).reduce((a: number, b: number) => a + b, 0);
    const expectedEndQty = products.reduce((acc, p) => acc + (p.car_qty || 0), 0);

    try {
      const { error } = await supabase
        .from('shifts')
        .update({
          end_time: new Date().toISOString(),
          end_car_qty: totalEndQty,
          expected_end_qty: expectedEndQty,
          status: 'completed'
        })
        .eq('id', activeShift.id);
        
      if (error) throw error;

      // Success: Clear state and close modal
      setActiveShift(null);
      setEndStockCheck({});
      setShowEndShiftModal(false);
      onClose();
      alert('تم إنهاء الوردية بنجاح');
    } catch (error) {
      console.error('Error ending shift:', error);
      alert('حدث خطأ أثناء إنهاء الوردية');
    } finally {
      setIsProcessing(false);
    }
  };

  const processSale = async () => {
    if (cart.length === 0 || !activeShift) {
      alert('السلة فارغة أو لا توجد وردية نشطة');
      return;
    }
    
    const paid = isPartialPayment ? (parseFloat(paidAmount) || 0) : totalAmount;
    const remaining = Math.max(0, totalAmount - paid);

    if (isPartialPayment && paid > totalAmount) {
      alert('المبلغ المدفوع لا يمكن أن يكون أكبر من الإجمالي');
      return;
    }

    if (remaining > 0 && !customerName.trim()) {
      alert('يجب إدخال اسم العميل في حالة الدفع الآجل');
      return;
    }

    setIsProcessing(true);

    const companyId = user?.user_metadata?.company_id || 'default';
    let customerId = null;

    if (customerName.trim()) {
      try {
        // Check if customer exists
        const { data: existingCustomers, error: customerQueryError } = await supabase
          .from('customers')
          .select('*')
          .eq('company_id', companyId)
          .eq('name', customerName.trim());

        if (customerQueryError) throw customerQueryError;

        if (existingCustomers && existingCustomers.length > 0) {
          customerId = existingCustomers[0].id;
          // Debt is tracked atomically in `record_sale` (debt_balance), not client-side.
        } else {
          const { data: newCustomer, error: newCustomerError } = await supabase
            .from('customers')
            .insert({
              company_id: companyId,
              name: customerName.trim(),
              debt_balance: remaining,
              total_debt: remaining,
              created_at: new Date().toISOString()
            })
            .select()
            .single();
            
          if (newCustomerError) throw newCustomerError;
          customerId = newCustomer.id;
        }
      } catch (error) {
        console.error('Error handling customer:', error);
      }
    }

    const saleData = {
      seller_id: user.uid || user.id,
      company_id: companyId,
      customer_id: customerId,
      customer_name: customerName.trim() || 'عميل نقدي',
      total_amount: totalAmount,
      paid_amount: paid,
      remaining_amount: remaining,
      payment_method: 'cash',
      status: remaining > 0 ? 'partial' : 'completed',
      created_at: new Date().toISOString()
    };

    const itemsData = cart.map(item => ({
      product_id: item.product.id,
      qty: item.qty,
      unit_price: isWholesale && item.product.wholesale_price != null ? item.product.wholesale_price : item.product.sell_price
    }));

    const localUuid = crypto.randomUUID();

    const applyLocalCarStockDecrement = () => {
      setProducts(prev =>
        prev.map(p => {
          const cartItem = cart.find(ci => ci.product.id === p.id);
          if (!cartItem) return p;
          const nextQty = Math.max(0, (p.car_qty || 0) - cartItem.qty);
          return { ...p, car_qty: nextQty };
        })
      );
    };

    if (navigator.onLine) {
      try {
        const { data: saleId, error: saleError } = await supabase.rpc('record_sale', {
          p_company_id: companyId,
          p_seller_id: user.uid || user.id,
          p_local_uuid: localUuid,
          p_customer_id: customerId,
          p_customer_name: customerName.trim() || null,
          p_paid_amount: paid,
          p_payment_method: 'cash',
          p_items: itemsData,
        });
        if (saleError) throw saleError;
        void saleId;
      } catch (err) {
        saveOffline({ ...saleData, items: itemsData, local_uuid: localUuid });
        applyLocalCarStockDecrement();
      }
    } else {
      saveOffline({ ...saleData, items: itemsData, local_uuid: localUuid });
      applyLocalCarStockDecrement();
    }

    // Generate Invoice
    generateInvoice(saleData, itemsData, cart);

    // Success: Clear state and close modal
    setCart([]);
    setCustomerName('');
    setPaidAmount('');
    setShowCheckoutModal(false);
    localStorage.removeItem('active_cart');
    if (navigator.onLine) {
      fetchProducts();
    }
    
    // Update active shift total sales
    if (activeShift && navigator.onLine) {
      const totalQtySold = cart.reduce((acc, item) => acc + item.qty, 0);
      try {
        const { error: shiftError } = await supabase
          .from('shifts')
          .update({
            total_sales_amount: activeShift.total_sales_amount + totalAmount,
            total_sold_qty: (activeShift.total_sold_qty || 0) + totalQtySold
          })
          .eq('id', activeShift.id);
        if (shiftError) throw shiftError;
          
        setActiveShift(prev => prev ? { 
          ...prev, 
          total_sales_amount: prev.total_sales_amount + totalAmount,
          total_sold_qty: (prev.total_sold_qty || 0) + totalQtySold
        } : null);
      } catch (e) {
        console.error(e);
      }
    }
    setIsProcessing(false);
  };

  const submitRefill = async () => {
    setIsProcessing(true);
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const { error } = await supabase
        .from('refill_requests')
        .insert({
          seller_id: user.uid || user.id,
          seller_name: user?.user_metadata?.name || user.email,
          company_id: companyId,
          status: 'pending',
          created_at: new Date().toISOString(),
        });
      if (error) throw error;
      
      // Success: Close modal
      setShowRefillModal(false);
      alert('تم إرسال طلب التعبئة بنجاح!');
    } catch (error) {
      console.error('Error sending refill request:', error);
      alert('حدث خطأ أثناء إرسال الطلب');
    } finally {
      setIsProcessing(false);
    }
  };

  const submitStockTransfer = async () => {
    if (!selectedTransferProduct) return;
    const qty = parseInt(transferQty);
    
    // Validation
    if (isNaN(qty) || qty <= 0) {
      alert('يرجى إدخال كمية صحيحة');
      return;
    }
    
    if (qty > (selectedTransferProduct.warehouse_qty || 0)) {
      alert('الكمية تتجاوز المتاح في المخزن');
      return;
    }
    
    setIsProcessing(true);
    try {
      const companyId = user?.user_metadata?.company_id || 'default';
      const sellerId = user?.uid || user?.id;
      if (!sellerId) throw new Error('Missing seller id');

      const { error: rpcError } = await supabase.rpc('transfer_stock_to_car', {
        p_company_id: companyId,
        p_seller_id: sellerId,
        p_product_id: selectedTransferProduct.id,
        p_qty: qty,
      });
      if (rpcError) throw rpcError;

      // Success: Clear state and close modal
      setTransferQty('1');
      setSelectedTransferProduct(null);
      setShowStockTransferModal(false);
      fetchProducts();
      alert('تم التحميل بنجاح');
    } catch (error) {
      console.error('Error transferring stock:', error);
      alert('حدث خطأ أثناء التحميل');
    } finally {
      setIsProcessing(false);
    }
  };
  // --- End Data Handlers ---

  const addToCart = (product: Product) => {
    if ((product.car_qty || 0) <= 0) {
      alert('عذراً، هذا الصنف غير متوفر في العربية حالياً.');
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > (product.car_qty || 0)) {
          alert('عذراً، لا يمكنك تجاوز الكمية المتوفرة في العربية.');
          return prev;
        }
        return prev.map(item => 
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.qty + delta);
        if (newQty > (item.product.car_qty || 0)) {
          alert('عذراً، لا يمكنك تجاوز الكمية المتوفرة في العربية.');
          return item;
        }
        return { ...item, qty: newQty };
      }
      return item;
    }));
  };

  const totalAmount = cart.reduce((acc, item) => {
    const price = isWholesale && item.product.wholesale_price != null ? item.product.wholesale_price : item.product.sell_price;
    return acc + (price * item.qty);
  }, 0);


  const saveOffline = (sale: any) => {
    const pending = JSON.parse(localStorage.getItem('pending_sales') || '[]');
    const tempId = sale?.tempId ?? crypto.randomUUID();
    const local_uuid = sale?.local_uuid ?? crypto.randomUUID();
    const newPending = [...pending, { ...sale, tempId, local_uuid }];
    localStorage.setItem('pending_sales', JSON.stringify(newPending));
    setOfflineQueueCount(newPending.length);
    setShowOfflineSuccess(true);
    setTimeout(() => setShowOfflineSuccess(false), 3000);
  };

  const generateInvoice = (saleData: any, itemsData: any[], cartItems: any[]) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(20);
    doc.text('StockFlow Invoice', 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    doc.text(`Date: ${new Date().toLocaleString()}`, 20, 40);
    doc.text(`Customer: ${saleData.customer_name}`, 20, 50);
    doc.text(`Payment Method: ${saleData.payment_method}`, 20, 60);

    // Items Table
    const tableColumn = ["Product", "Qty", "Unit Price", "Total"];
    const tableRows = cartItems.map(item => {
      const price = isWholesale && item.product.wholesale_price != null ? item.product.wholesale_price : item.product.sell_price;
      return [
        item.product.name,
        item.qty.toString(),
        `${price} EGP`,
        `${price * item.qty} EGP`
      ];
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 70,
      theme: 'grid',
      styles: { font: 'helvetica', halign: 'right' },
      headStyles: { fillColor: [59, 130, 246] }
    });

    // Totals
    const finalY = (doc as any).lastAutoTable.finalY || 70;
    doc.text(`Total Amount: ${saleData.total_amount} EGP`, 20, finalY + 10);
    doc.text(`Paid Amount: ${saleData.paid_amount} EGP`, 20, finalY + 20);
    doc.text(`Remaining Amount: ${saleData.remaining_amount} EGP`, 20, finalY + 30);

    doc.save(`Invoice_${Date.now()}.pdf`);
  };

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (p.barcode && p.barcode.includes(searchTerm));
    
    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    const matchesInventory = inventoryFilter === 'all' || (p.car_qty || 0) <= (p.car_min || 3);
    
    return matchesSearch && matchesCategory && matchesInventory;
  });

  if (showShiftModal) {
    return (
      <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="w-full max-w-lg glass-card p-8 space-y-6 text-right relative">
          <button 
            onClick={onClose} 
            className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="text-center">
            <div className="w-16 h-16 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Play className="w-8 h-8 text-brand-500" />
            </div>
            <h2 className="text-2xl font-bold">بدء وردية جديدة</h2>
            <p className="text-gray-400">يرجى تأكيد الجرد الفعلي في العربية.</p>
          </div>

          <div className="max-h-[40vh] overflow-y-auto space-y-4 pr-2">
            {products.map(product => (
              <div key={product.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10">
                <div className="text-right">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-xs text-gray-500">المتوقع: {product.car_qty || 0}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setInitialStockCheck(prev => ({ ...prev, [product.id]: Math.max(0, (prev[product.id] || 0) - 1) }))}
                    className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="w-8 text-center font-bold text-lg">{initialStockCheck[product.id] || 0}</span>
                  <button 
                    onClick={() => setInitialStockCheck(prev => ({ ...prev, [product.id]: (prev[product.id] || 0) + 1 }))}
                    className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button 
            onClick={startShift}
            disabled={isProcessing}
            className="w-full btn-primary py-5 text-xl flex items-center justify-center gap-2 shadow-xl shadow-brand-600/20"
          >
            {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : 'تأكيد وبدء الوردية'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] bg-dark-bg flex flex-col md:flex-row text-right">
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

      {/* Products Side */}
      <div className={cn(
        "flex-1 flex flex-col h-full overflow-hidden border-l border-dark-border",
        mobileTab !== 'sales' && "hidden md:flex"
      )}>
        <div className="p-4 border-b border-dark-border flex items-center gap-4">
          <button onClick={async () => {
            localStorage.removeItem('seller_session');
            try {
              await supabase.auth.signOut();
            } catch {
              // ignore; seller session may be local-only
            }
            window.location.reload();
          }} className="p-2 hover:bg-red-500/10 text-red-500 rounded-lg min-h-[48px] min-w-[48px] transition-colors" title="تسجيل الخروج">
            <LogOut className="w-6 h-6" />
          </button>
          {offlineQueueCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 text-amber-500 rounded-xl text-sm font-medium border border-amber-500/20 whitespace-nowrap">
              <CloudOff className="w-4 h-4" />
              <span className="hidden sm:inline">{offlineQueueCount} قيد الانتظار</span>
              <span className="sm:hidden">{offlineQueueCount}</span>
            </div>
          )}
          <div className="flex-1 relative group">
            <Search className="w-5 h-5 absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-brand-500 transition-colors" />
            <input 
              type="text" 
              placeholder="ابحث بالاسم، التصنيف، أو الباركود..." 
              className="w-full bg-white/5 border border-white/10 rounded-2xl pr-12 pl-4 py-4 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white/10 transition-all text-lg placeholder:text-gray-600"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex items-center gap-2">
            <select 
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">كل التصنيفات</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
              <button
                onClick={() => setInventoryFilter('all')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                  inventoryFilter === 'all' ? "bg-brand-500 text-white shadow-md" : "text-gray-400 hover:text-white"
                )}
              >
                الكل
              </button>
              <button
                onClick={() => setInventoryFilter('low_car')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                  inventoryFilter === 'low_car' ? "bg-amber-500 text-white shadow-md" : "text-gray-400 hover:text-white"
                )}
              >
                نواقص
              </button>
            </div>
          </div>
          <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
            <button
              onClick={() => setIsWholesale(false)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                !isWholesale ? "bg-brand-500 text-white shadow-md" : "text-gray-400 hover:text-white"
              )}
            >
              قطاعي
            </button>
            <button
              onClick={() => setIsWholesale(true)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                isWholesale ? "bg-purple-500 text-white shadow-md" : "text-gray-400 hover:text-white"
              )}
            >
              جملة
            </button>
          </div>

          {/* Notifications Bell */}
          <div className="relative mr-2">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-3 bg-white/5 border border-white/10 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all relative"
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
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 pb-32 md:pb-4">
          {loading ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20">
              <Loader2 className="w-10 h-10 animate-spin text-brand-500 mb-4" />
              <p className="text-gray-500">جاري تحميل الأصناف...</p>
            </div>
          ) : filteredProducts.map(product => {
            const isLowStock = (product.car_qty || 0) <= (product.car_min || 3);
            return (
              <button 
                key={product.id}
                onClick={() => addToCart(product)}
                className={cn(
                  "glass-card p-4 text-right transition-all active:scale-95 group min-h-[140px] relative overflow-hidden",
                  isLowStock 
                    ? "border-amber-500/40 bg-amber-500/[0.03] shadow-[0_0_15px_rgba(245,158,11,0.1)] animate-pulse-subtle" 
                    : "hover:border-brand-500/50"
                )}
              >
                {isLowStock && (
                  <div className="absolute top-0 right-0 w-16 h-16 overflow-hidden pointer-events-none">
                    <div className="absolute top-2 -right-6 w-24 py-0.5 bg-amber-500 text-black text-[8px] font-black uppercase tracking-tighter rotate-45 text-center shadow-lg">
                      Low Stock
                    </div>
                  </div>
                )}
                <div className={cn(
                  "aspect-square rounded-lg mb-3 flex items-center justify-center transition-colors",
                  isLowStock ? "bg-amber-500/10 text-amber-500" : "bg-white/5 text-gray-600 group-hover:text-brand-500"
                )}>
                  <Package className="w-8 h-8" />
                </div>
                <p className="font-bold truncate">{product.name}</p>
                <p className="text-xs text-gray-500 mb-2">{product.category}</p>
                <div className="flex justify-between items-end">
                  <p className={cn("font-bold", isWholesale ? "text-purple-500" : "text-brand-500")}>
                    {isWholesale && product.wholesale_price != null ? product.wholesale_price : product.sell_price} ج.م
                  </p>
                  <div className="flex flex-col items-end gap-1">
                    <div className={cn(
                      "flex items-center gap-1.5 px-2 py-1 rounded-lg transition-all",
                      isLowStock 
                        ? "bg-amber-500/20 text-amber-500 border border-amber-500/30" 
                        : "text-gray-500"
                    )}>
                      <span className="text-[10px] font-bold">المتاح: {product.car_qty || 0}</span>
                      {isLowStock && <AlertTriangle className="w-3 h-3 animate-pulse" />}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inventory View (Mobile Only) */}
      <div className={cn(
        "flex-1 flex flex-col h-full overflow-hidden",
        mobileTab !== 'inventory' && "hidden"
      )}>
        <div className="p-6 border-b border-dark-border">
          <h3 className="text-xl font-bold">جرد العربية</h3>
          <p className="text-sm text-gray-400">الأصناف المحملة حالياً</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-32">
          {products.map(product => (
            <div key={product.id} className="glass-card p-4 flex justify-between items-center">
              <div className="text-right">
                <p className="font-bold">{product.name}</p>
                <p className="text-xs text-gray-500">{product.category}</p>
              </div>
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => {
                    setSelectedTransferProduct(product);
                    setTransferQty('1');
                    setShowStockTransferModal(true);
                  }}
                  className="p-2 bg-brand-500/10 text-brand-500 rounded-lg hover:bg-brand-500/20 transition-colors"
                  title="تحميل من المخزن"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <div className="text-left">
                  <p className="text-lg font-bold text-brand-500">{product.car_qty || 0}</p>
                  <p className="text-[10px] text-gray-400 uppercase">قطعة</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cart Side */}
      <div className={cn(
        "w-full md:w-96 bg-dark-card flex flex-col h-full shadow-2xl transition-transform duration-300 z-[80]",
        "fixed inset-y-0 left-0 md:relative md:translate-x-0",
        showCartMobile ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="p-6 border-b border-dark-border flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-brand-500" />
            <h3 className="text-xl font-bold">البيع الحالي</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-brand-500/20 text-brand-500 px-2 py-1 rounded text-xs font-bold">
              {cart.length} أصناف
            </span>
            <button onClick={() => setShowCartMobile(false)} className="md:hidden p-2 hover:bg-white/5 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-500 opacity-50">
              <ShoppingCart className="w-16 h-16 mb-4" />
              <p>السلة فارغة</p>
            </div>
          ) : cart.map(item => (
            <div key={item.product.id} className="flex gap-4 p-3 bg-white/5 rounded-xl border border-white/10">
              <div className="flex-1 min-w-0 text-right">
                <p className="font-medium truncate">{item.product.name}</p>
                <p className={cn("text-sm", isWholesale ? "text-purple-500" : "text-brand-500")}>
                  {isWholesale && item.product.wholesale_price != null ? item.product.wholesale_price : item.product.sell_price} ج.م
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => updateCartQty(item.product.id, -1)}
                  className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-6 text-center font-bold text-lg">{item.qty}</span>
                <button 
                  onClick={() => updateCartQty(item.product.id, 1)}
                  className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => removeFromCart(item.product.id)}
                  className="w-10 h-10 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center hover:bg-red-500/20 mr-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 bg-dark-bg/50 border-t border-dark-border space-y-4">
          <div className="flex justify-between items-center text-lg">
            <span className="text-gray-400">الإجمالي</span>
            <span className="font-bold text-2xl text-brand-500">{totalAmount.toLocaleString()} ج.م</span>
          </div>
          
          <button 
            onClick={() => {
              setPaidAmount(totalAmount.toString());
              setShowCheckoutModal(true);
            }}
            disabled={cart.length === 0 || isProcessing}
            className="w-full btn-primary py-5 text-xl font-bold flex items-center justify-center gap-3 shadow-xl shadow-brand-600/20"
          >
            {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : (
              <>
                <Check className="w-6 h-6" />
                الدفع والتقفيل
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <button 
              onClick={() => setShowRefillModal(true)}
              className="flex items-center justify-center gap-2 py-4 bg-white/5 rounded-xl text-sm font-medium hover:bg-white/10 transition-colors min-h-[48px]"
            >
              <Package className="w-4 h-4" />
              طلب تعبئة
            </button>
            <button 
              onClick={() => setShowEndShiftModal(true)}
              className="flex items-center justify-center gap-2 py-4 bg-red-500/10 text-red-500 rounded-xl text-sm font-medium hover:bg-red-500/20 transition-colors min-h-[48px]"
            >
              <Square className="w-4 h-4" />
              تقفيل الوردية
            </button>
          </div>
        </div>
      </div>

      {/* Offline Success Toast */}
      {showOfflineSuccess && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-emerald-500 text-white px-6 py-3 rounded-full shadow-lg shadow-emerald-500/20 flex items-center gap-2 animate-in slide-in-from-bottom-4 z-[100]">
          <Check className="w-5 h-5" />
          <span className="font-medium">تم الحفظ محلياً. ستتم المزامنة عند الاتصال.</span>
        </div>
      )}

      {/* Refill Request Modal */}
      {showRefillModal && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRefillModal(false);
          }}
        >
          <div className="w-full max-w-md glass-card p-8 space-y-6 text-right relative">
            <button 
              onClick={() => setShowRefillModal(false)} 
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="text-center">
              <div className="w-16 h-16 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Package className="w-8 h-8 text-brand-500" />
              </div>
              <h2 className="text-2xl font-bold">طلب تعبئة رصيد</h2>
              <p className="text-gray-400 mt-2">سيتم إرسال طلب للمخزن لتعبئة سيارتك.</p>
            </div>
            <button 
              onClick={submitRefill}
              className="w-full btn-primary py-4 text-xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-brand-600/20 mt-6"
            >
              {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : 'تأكيد الطلب'}
            </button>
          </div>
        </div>
      )}

      {/* Stock Transfer Modal */}
      {showStockTransferModal && selectedTransferProduct && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowStockTransferModal(false);
          }}
        >
          <div className="w-full max-w-md glass-card p-8 space-y-6 text-right relative">
            <button 
              onClick={() => setShowStockTransferModal(false)} 
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="text-center">
              <h2 className="text-2xl font-bold">تحميل من المخزن</h2>
              <p className="text-gray-400 mt-2">الصنف: {selectedTransferProduct.name}</p>
              <p className="text-sm text-brand-500 mt-1">المتاح في المخزن: {selectedTransferProduct.warehouse_qty}</p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">الكمية المراد تحميلها</label>
              <input
                type="number"
                value={transferQty}
                onChange={(e) => setTransferQty(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white text-center focus:outline-none focus:border-brand-500 transition-colors text-xl font-bold"
                min="1"
                max={selectedTransferProduct.warehouse_qty}
              />
            </div>

            <button 
              onClick={submitStockTransfer}
              className="w-full btn-primary py-4 text-xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-brand-600/20 mt-6"
            >
              {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : 'تأكيد التحميل'}
            </button>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showCheckoutModal && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCheckoutModal(false);
          }}
        >
          <div className="w-full max-w-md glass-card p-8 space-y-6 text-right relative">
            <button 
              onClick={() => setShowCheckoutModal(false)} 
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold">إتمام البيع</h2>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-brand-500/10 border border-brand-500/20 rounded-xl flex justify-between items-center">
                <span className="text-brand-200">الإجمالي المطلوب</span>
                <span className="text-2xl font-bold text-brand-500">{totalAmount.toLocaleString()} ج.م</span>
              </div>

              <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10">
                <span className="text-sm font-medium text-gray-300">دفع جزئي (آجل)</span>
                <button 
                  onClick={() => {
                    const nextState = !isPartialPayment;
                    setIsPartialPayment(nextState);
                    if (nextState) {
                      setPaidAmount(totalAmount.toString());
                    } else {
                      setPaidAmount('');
                    }
                  }}
                  className={cn(
                    "w-12 h-6 rounded-full transition-all relative",
                    isPartialPayment ? "bg-brand-500" : "bg-gray-600"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                    isPartialPayment ? "left-7" : "left-1"
                  )} />
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">اسم العميل (اختياري)</label>
                <div className="relative">
                  <UserIcon className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl pr-10 pl-4 py-3 text-white focus:outline-none focus:border-brand-500 transition-colors"
                    placeholder="عميل نقدي..."
                  />
                </div>
              </div>

              {isPartialPayment && (
                <div className="animate-in slide-in-from-top-2 duration-200">
                  <label className="block text-sm font-medium text-gray-400 mb-2">المبلغ المدفوع الآن (ج.م)</label>
                  <input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (parseFloat(val) > totalAmount) return;
                      setPaidAmount(val);
                    }}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white text-left focus:outline-none focus:border-brand-500 transition-colors text-xl font-bold"
                    placeholder="0"
                    dir="ltr"
                  />
                </div>
              )}

              {isPartialPayment && parseFloat(paidAmount) < totalAmount && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex justify-between items-center">
                  <span className="text-amber-200">المتبقي (آجل)</span>
                  <span className="text-xl font-bold text-amber-500">
                    {(totalAmount - (parseFloat(paidAmount) || 0)).toLocaleString()} ج.م
                  </span>
                </div>
              )}
            </div>

            <button 
              onClick={processSale}
              disabled={isProcessing || (parseFloat(paidAmount) < totalAmount && !customerName.trim())}
              className="w-full btn-primary py-4 text-xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-brand-600/20 mt-6"
            >
              {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : 'تأكيد العملية'}
            </button>
          </div>
        </div>
      )}

      {/* End Shift Modal */}
      {showEndShiftModal && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEndShiftModal(false);
          }}
        >
          <div className="w-full max-w-lg glass-card p-8 space-y-6 text-right relative">
            <button 
              onClick={() => setShowEndShiftModal(false)} 
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="text-center">
              <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Square className="w-8 h-8 text-red-500" />
              </div>
              <h2 className="text-2xl font-bold">تقفيل الوردية</h2>
              <p className="text-gray-400">يرجى تسجيل الجرد المتبقي في العربية حالياً.</p>
            </div>

            <div className="max-h-[40vh] overflow-y-auto space-y-4 pr-2">
              {products.map(product => (
                <div key={product.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-right">
                    <p className="font-medium">{product.name}</p>
                    <p className="text-xs text-gray-500">المتوقع: {product.car_qty || 0}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setEndStockCheck(prev => ({ ...prev, [product.id]: Math.max(0, (prev[product.id] || 0) - 1) }))}
                      className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <span className="w-8 text-center font-bold text-lg">{endStockCheck[product.id] || 0}</span>
                    <button 
                      onClick={() => setEndStockCheck(prev => ({ ...prev, [product.id]: (prev[product.id] || 0) + 1 }))}
                      className="w-12 h-12 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => setShowEndShiftModal(false)}
                className="flex-1 py-4 bg-white/5 rounded-xl font-bold hover:bg-white/10 transition-all"
              >
                إلغاء
              </button>
              <button 
                onClick={endShift}
                disabled={isProcessing}
                className="flex-[2] bg-red-500 hover:bg-red-600 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-red-500/20"
              >
                {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : 'تأكيد وتقفيل الوردية'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Cart Toggle */}
      {cart.length > 0 && !showCartMobile && mobileTab === 'sales' && (
        <button 
          onClick={() => setShowCartMobile(true)}
          className="md:hidden fixed bottom-20 left-4 z-[75] bg-brand-500 text-white p-4 rounded-full shadow-lg shadow-brand-500/40 animate-bounce"
        >
          <div className="relative">
            <ShoppingCart className="w-6 h-6" />
            <span className="absolute -top-2 -right-2 bg-white text-brand-600 text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-brand-500">
              {cart.length}
            </span>
          </div>
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-dark-card border-t border-dark-border flex justify-around items-center p-2 z-[70] h-20">
        <button 
          onClick={() => setMobileTab('sales')}
          className={cn(
            "flex flex-col items-center gap-1 p-2 transition-colors",
            mobileTab === 'sales' ? "text-brand-500" : "text-gray-500"
          )}
        >
          <ShoppingCart className="w-6 h-6" />
          <span className="text-[10px] font-bold">المبيعات</span>
        </button>
        <button 
          onClick={() => setMobileTab('inventory')}
          className={cn(
            "flex flex-col items-center gap-1 p-2 transition-colors",
            mobileTab === 'inventory' ? "text-brand-500" : "text-gray-500"
          )}
        >
          <Package className="w-6 h-6" />
          <span className="text-[10px] font-bold">جرد العربية</span>
        </button>
        <button 
          onClick={() => setShowEndShiftModal(true)}
          className="flex flex-col items-center gap-1 p-2 text-gray-500"
        >
          <History className="w-6 h-6" />
          <span className="text-[10px] font-bold">تقفيل الوردية</span>
        </button>
      </div>
    </div>
  );
}
