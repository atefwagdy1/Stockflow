import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Landing from './components/Landing';
import { Loader2, Wifi, WifiOff, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);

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

  useEffect(() => {
    const syncOfflineSales = async () => {
      if (!isOnline) return;

      const offlineSales = JSON.parse(localStorage.getItem("pending_sales") || "[]");
      
      if (offlineSales.length > 0) {
        try {
          // Send all local sales to Supabase
          for (const sale of offlineSales) {
            const { items, ...saleData } = sale;
            
            // Insert sale
            const { data: newSale, error: saleError } = await supabase
              .from('sales')
              .insert(saleData)
              .select()
              .single();
              
            if (saleError) throw saleError;
            
            // Insert items and update stock
            if (items && items.length > 0) {
              const saleItems = items.map((item: any) => ({
                ...item,
                sale_id: newSale.id
              }));
              
              await supabase.from('sale_items').insert(saleItems);
              
              // Update car stock (Supabase doesn't have a simple increment, so we use RPC or fetch/update)
              // For now, we'll fetch and update
              for (const item of items) {
                const { data: product } = await supabase
                  .from('products')
                  .select('car_qty')
                  .eq('id', item.product_id)
                  .single();
                  
                if (product) {
                  await supabase
                    .from('products')
                    .update({ car_qty: product.car_qty - item.qty })
                    .eq('id', item.product_id);
                }
              }
            }
          }
          
          console.log("Sync successful!");
          localStorage.removeItem("pending_sales");
          setSyncMessage("تم مزامنة جميع مبيعات الموبايل مع المخزن.");
          setTimeout(() => setSyncMessage(null), 5000);
        } catch (err) {
          console.error("Sync failed, will retry later.", err);
        }
      }
    };

    if (isOnline) {
      syncOfflineSales();
    }
  }, [isOnline]);

  useEffect(() => {
    // Check for saved seller session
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

    // Listen for auth changes
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        fetchUserData(session.user);
      } else {
        setSession(null);
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        fetchUserData(session.user);
      } else {
        setSession(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (user: any) => {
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
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg">
        <Loader2 className="w-10 h-10 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen relative" dir="rtl">
      {/* Sync Status Indicator */}
      <div className="fixed top-4 left-4 z-50 flex flex-col gap-2 items-start">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-md border ${
          isOnline ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-red-500/10 border-red-500/20 text-red-500'
        }`}>
          {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {isOnline ? 'متصل بالسحابة' : 'وضع الأوفلاين'}
        </div>
        
        {syncMessage && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-brand-500/10 border border-brand-500/20 text-brand-500 animate-in fade-in slide-in-from-left-4">
            <CheckCircle2 className="w-3 h-3" />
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
