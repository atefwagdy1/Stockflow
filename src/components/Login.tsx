import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, Loader2, Sparkles, ArrowRight, QrCode } from 'lucide-react';
import { cn } from '../lib/utils';
import Logo from './Logo';

export default function Login({ onLogin, onBack }: { onLogin: (session: any) => void, onBack?: () => void }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showQrLogin, setShowQrLogin] = useState(false);

  useEffect(() => {
    const checkMagicToken = async () => {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      
      if (token) {
        setMagicLoading(true);
        try {
          const { data: users, error: queryError } = await supabase
            .from('users')
            .select('*')
            .eq('login_token', token)
            .eq('active', true)
            .eq('role', 'seller');
            
          if (queryError) throw queryError;

          if (users && users.length > 0) {
            const data = users[0];
            const expiresAt = new Date(data.token_expires_at).getTime();
            
            if (expiresAt < Date.now()) {
              setError('كود الدخول منتهي الصلاحية.');
              setMagicLoading(false);
              return;
            }

            const sellerSession = {
              user: {
                id: data.id,
                email: `${data.username}@seller.stockflow`,
                user_metadata: { role: 'seller', name: data.name, company_id: data.company_id }
              },
              isSeller: true,
              expires_at: Math.floor(Date.now() / 1000) + (30 * 24 * 3600) // 30 days
            };
            
            localStorage.setItem('seller_session', JSON.stringify(sellerSession));
            // Clear token from URL
            window.history.replaceState({}, document.title, window.location.pathname);
            onLogin(sellerSession);
          } else {
            setError('كود الدخول غير صالح أو منتهي الصلاحية.');
          }
        } catch (err) {
          setError('حدث خطأ أثناء محاولة الدخول السريع.');
        } finally {
          setMagicLoading(false);
        }
      }
    };

    checkMagicToken();
  }, [onLogin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (isSignUp) {
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
        });
        
        if (authError) throw authError;
        if (!authData.user) throw new Error('Failed to create user');

        // Create company
        const { data: companyData, error: companyError } = await supabase
          .from('companies')
          .insert({
            name: 'New Company',
            license_expiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() // 1 year
          })
          .select()
          .single();
          
        if (companyError) throw companyError;

        // Create user profile
        const { error: profileError } = await supabase
          .from('users')
          .insert({
            id: authData.user.id,
            name: email.split('@')[0],
            username: email.split('@')[0],
            role: 'general_manager',
            company_id: companyData.id,
            active: true
          });
          
        if (profileError) throw profileError;
        
        setSuccess('Registration successful! You can now log in.');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        
        if (signInError) throw signInError;
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (magicLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4">
        <div className="text-center space-y-4">
          <div className="relative">
            <Loader2 className="w-12 h-12 animate-spin text-brand-500 mx-auto" />
            <Sparkles className="w-6 h-6 text-brand-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <h2 className="text-xl font-bold text-white">جاري تسجيل الدخول السريع...</h2>
          <p className="text-gray-400">يرجى الانتظار لحظة</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4 relative">
      {onBack && (
        <button 
          onClick={onBack}
          className="absolute top-6 right-6 p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors flex items-center gap-2"
        >
          <ArrowRight className="w-5 h-5" />
          <span className="font-medium">الرئيسية</span>
        </button>
      )}
      <div className="w-full max-w-md glass-card p-8">
        <div className="flex justify-center mb-8">
          <Logo size="lg" stacked={true} animate={false} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 text-right">
          <div className="flex bg-dark-bg p-1 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setShowQrLogin(false);
              }}
              className={cn(
                "flex-1 py-2 text-sm font-medium rounded-md transition-all",
                (!isSignUp && !showQrLogin) ? "bg-brand-600 text-white shadow-md" : "text-gray-400 hover:text-gray-200"
              )}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setShowQrLogin(false);
              }}
              className={cn(
                "flex-1 py-2 text-sm font-medium rounded-md transition-all",
                isSignUp ? "bg-brand-600 text-white shadow-md" : "text-gray-400 hover:text-gray-200"
              )}
            >
              إنشاء حساب
            </button>
            <button
              type="button"
              onClick={() => {
                setShowQrLogin(true);
                setIsSignUp(false);
              }}
              className={cn(
                "flex-1 py-2 text-sm font-medium rounded-md transition-all",
                showQrLogin ? "bg-brand-600 text-white shadow-md" : "text-gray-400 hover:text-gray-200"
              )}
            >
              كود QR
            </button>
          </div>

          {showQrLogin ? (
            <div className="space-y-6 text-center py-4">
              <div className="w-20 h-20 bg-brand-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-brand-500/20">
                <QrCode className="w-10 h-10 text-brand-500" />
              </div>
              <h3 className="text-xl font-bold text-white">الدخول عبر كود QR</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                قم بمسح كود QR الخاص بك الذي تم إنشاؤه من قبل المدير للدخول مباشرة إلى حسابك دون الحاجة لكلمة مرور.
              </p>
              <div className="p-4 bg-white/5 rounded-xl border border-white/10 text-xs text-gray-500 italic">
                * تأكد من أن الكود ما زال ساري المفعول (صالح لمدة 24 ساعة من وقت الإنشاء).
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  className="w-full input-field text-right"
                  placeholder="admin@stockflow.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">كلمة المرور</label>
                <input
                  type="password"
                  required
                  className="w-full input-field text-right"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-sm text-right">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-500 p-3 rounded-lg text-sm text-right">
              {success}
            </div>
          )}

          {!showQrLogin && (
            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary flex items-center justify-center gap-2 py-4 text-lg"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  {isSignUp ? 'إنشاء حساب' : 'دخول'}
                </>
              )}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
