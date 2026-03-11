import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const handleDemoLogin = () => {
    setSession({
      user: {
        email: 'admin@demo.com',
        id: 'demo-user-id',
      },
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    });
  };

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg">
        <Loader2 className="w-10 h-10 animate-spin text-brand-500" />
      </div>
    );
  }

  if (!supabase) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4 text-center">
        <div className="max-w-md glass-card p-8 border-amber-500/50">
          <h2 className="text-xl font-bold text-amber-500 mb-4">Configuration Required</h2>
          <p className="text-gray-400 mb-6">
            Please set your Supabase credentials in the <strong>Secrets</strong> panel:
          </p>
          <div className="text-left bg-black/30 p-4 rounded-lg font-mono text-xs space-y-2 mb-6">
            <p>SUPABASE_URL=your-url</p>
            <p>SUPABASE_ANON_KEY=your-key</p>
          </div>
          <p className="text-sm text-gray-500">
            After setting the secrets, the application will be able to connect to your database.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {!session ? <Login onDemoLogin={handleDemoLogin} /> : <Dashboard />}
    </div>
  );
}
