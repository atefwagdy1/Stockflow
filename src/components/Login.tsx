import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Login({ onDemoLogin }: { onDemoLogin?: () => void }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleQuickDemo = () => {
    if (onDemoLogin) {
      onDemoLogin();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check for demo credentials bypass
    if (!isSignUp && email === 'admin@demo.com' && password === 'demo1234') {
      if (onDemoLogin) {
        onDemoLogin();
        return;
      }
    }

    if (!supabase) {
      setError('Supabase is not configured. Please check your environment variables.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Registration successful! Please check your email for verification.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(error.message);
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4">
      <div className="w-full max-w-md glass-card p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-brand-500 mb-2">StockFlow</h1>
          <p className="text-gray-400">Inventory Management System</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex bg-dark-bg p-1 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => setIsSignUp(false)}
              className={cn(
                "flex-1 py-2 text-sm font-medium rounded-md transition-all",
                !isSignUp ? "bg-brand-600 text-white shadow-md" : "text-gray-400 hover:text-gray-200"
              )}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setIsSignUp(true)}
              className={cn(
                "flex-1 py-2 text-sm font-medium rounded-md transition-all",
                isSignUp ? "bg-brand-600 text-white shadow-md" : "text-gray-400 hover:text-gray-200"
              )}
            >
              Sign Up
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
            <input
              type="email"
              required
              className="w-full input-field"
              placeholder="admin@stockflow.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
            <input
              type="password"
              required
              className="w-full input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-500 p-3 rounded-lg text-sm">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <LogIn className="w-5 h-5" />
                {isSignUp ? 'Create Account' : 'Sign In'}
              </>
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-sm text-gray-500">
          <p className="mb-4">Demo Credentials:</p>
          <p className="font-mono bg-black/20 p-2 rounded mb-4">admin@demo.com | demo1234</p>
          <button 
            onClick={handleQuickDemo}
            className="text-brand-500 hover:text-brand-400 font-medium underline underline-offset-4"
          >
            Quick Demo Access
          </button>
        </div>
      </div>
    </div>
  );
}
