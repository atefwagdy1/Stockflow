import { useEffect, useState, useCallback } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Landing from './components/Landing';
import { Loader2, Wifi, WifiOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { Toaster } from 'react-hot-toast';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);

  // --- Connectivity Management ---
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // --- Offline Sync Engine ---
  const syncOfflineSales = useCallback(async () => {
    if (!isOnline || syncStatus === 'syncing') return;

    const offlineSales = JSON.parse(localStorage.getItem("pending_sales") || "[]");
    if (offlineSales.length === 0) return;

    setSyncStatus('syncing');
    setSyncMessage("جاري مزامنة مبيعات الأوفلاين...");

    try {
      const remainingSales = [...offlineSales];
      const processedIds: string[] = [];

      for (const sale of offlineSales) {
        const { items, tempId, ...saleData } = sale;
        
        // 1. Insert Master Sale
        const { data: newSale, error: saleError } = await supabase
          .from('sales')
          .insert(saleData)
          .select()
          .single();
          
        if (saleError) {
          console.error("Error syncing sale:", saleError);
          continue; // Skip this one and try next
        }
        
        // 2. Insert Sale Items & Update Stock
        if (items && items.length > 0) {
          const saleItems = items.map((item: any) => ({
            ...item,
            sale_id: newSale.id
          }));
          
          const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
          if (itemsError) {
            console.error("Error syncing sale items:", itemsError);
          } else {
            // Update car stock via RPC or batch update
            for (const item of items) {
              const { data: product } = await supabase
                .from('products')
                .select('car_qty')
                .eq('id', item.product_id)
                .single();
                
              if (product) {
                await supabase
                  .from('products')
                  .update({ car_qty: Math.max(0, product.car_qty - item.qty) })
                  .eq('id', item.product_id);
              }
            }
          }
        }
        
        // Mark as processed
        processedIds.push(tempId);
      }

      // Update local storage with only failed sales
      const failedSales = offlineSales.filter((s: any) => !processedIds.includes(s.tempId));
      localStorage.setItem("pending_sales", JSON.stringify(failedSales));

      if (failedSales.length === 0) {
        setSyncStatus('success');
        setSyncMessage("تمت المزامنة بنجاح! جميع البيانات محدثة.");
      } else {
        setSyncStatus('error');
        setSyncMessage(`تمت مزامنة ${processedIds.length} عمليات، وفشل ${failedSales.length}.`);
      }
      
      setTimeout(() => {
        setSyncStatus('idle');
        setSyncMessage(null);
      }, 5000);

    } catch (err) {
      console.error("Sync engine failure:", err);
      setSyncStatus('error');
      setSyncMessage("فشلت المزامنة. سنحاول مرة أخرى لاحقاً.");
      setTimeout(() => setSyncStatus('idle'), 5000);
    }
  }, [isOnline, syncStatus]);

  useEffect(() => {
    if (isOnline) {
      syncOfflineSales();
    }
  }, [isOnline, syncOfflineSales]);

  // --- Auth & Session Management ---
  const fetchUserData = useCallback(async (user: any) => {
    try {
      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
        
      if (userData) {
        setSession({ 
          user: {
            ...user,
            user_metadata: {
              ...user.user_metadata,
              company_id: userData.company_id,
              role: userData.role,
              name: userData.name
            }
          }
        });
      } else {
        setSession({ user });
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setSession({ user });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 1. Check for saved seller session (for QR login)
    const savedSellerSession = localStorage.getItem('seller_session');
    if (savedSellerSession) {
      try {
        const parsed = JSON.parse(savedSellerSession);
        if (parsed.expires_at > Math.floor(Date.now() / 1000)) {
          setSession(parsed);
          setLoading(false);
          return;
        } else {
          localStorage.removeItem('seller_session');
        }
      } catch (e) {
        localStorage.removeItem('seller_session');
      }
    }

    // 2. Standard Auth Session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        fetchUserData(session.user);
      } else {
        setSession(null);
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        fetchUserData(session.user);
      } else {
        setSession(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchUserData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-brand-500" />
          <p className="text-gray-400 font-medium animate-pulse">جاري تحميل ستوك فلو...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-dark-bg text-white selection:bg-brand-500/30" dir="rtl">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            background: 'rgba(18, 24, 38, 0.92)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.08)',
            padding: '12px 14px',
            borderRadius: '14px',
          },
        }}
      />
      {/* Global Sync & Connectivity Overlay */}
      <div className="fixed top-4 left-4 z-[100] flex flex-col gap-2 items-start pointer-events-none">
        <div className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold backdrop-blur-xl border shadow-2xl transition-all duration-500 pointer-events-auto ${
          isOnline 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
            : 'bg-red-500/10 border-red-500/20 text-red-500 animate-pulse'
        }`}>
          {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          {isOnline ? 'متصل بالسحابة' : 'وضع الأوفلاين (المزامنة متوقفة)'}
        </div>
        
        {syncMessage && (
          <div className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold backdrop-blur-xl border shadow-2xl animate-in fade-in slide-in-from-left-4 pointer-events-auto ${
            syncStatus === 'syncing' ? 'bg-brand-500/10 border-brand-500/20 text-brand-500' :
            syncStatus === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' :
            'bg-red-500/10 border-red-500/20 text-red-500'
          }`}>
            {syncStatus === 'syncing' ? <Loader2 className="w-4 h-4 animate-spin" /> : 
             syncStatus === 'success' ? <CheckCircle2 className="w-4 h-4" /> : 
             <AlertCircle className="w-4 h-4" />}
            {syncMessage}
          </div>
        )}
      </div>

      {!session ? (
        showLogin ? (
          <Login onLogin={setSession} onBack={() => setShowLogin(false)} />
        ) : (
          <Landing onLoginClick={() => setShowLogin(true)} />
        )
      ) : (
        <Dashboard session={session} />
      )}
    </div>
  );
}
