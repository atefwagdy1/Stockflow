import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { Sale } from '../types';
import { Loader2, Calendar as CalendarIcon, TrendingUp, DollarSign, Package } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend
} from 'recharts';
import { cn } from '../lib/utils';

interface ReportsProps {
  user: any;
}

export default function Reports({ user }: ReportsProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  useEffect(() => {
    fetchSales();
  }, [user]);

  const fetchSales = async () => {
    try {
      const { data, error } = await supabase
        .from('sales')
        .select('*')
        .eq('company_id', user.user_metadata.company_id)
        .order('created_at', { ascending: true });
      
      if (error) throw error;
      setSales(data || []);
    } catch (error) {
      console.error('Error fetching sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const chartData = useMemo(() => {
    if (!sales.length) return [];

    const groupedData = new Map<string, { date: string, total: number, paid: number, remaining: number }>();

    sales.forEach(sale => {
      const dateObj = new Date(sale.created_at);
      let key = '';
      let displayDate = '';

      if (period === 'daily') {
        key = dateObj.toISOString().split('T')[0];
        displayDate = dateObj.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
      } else if (period === 'weekly') {
        const firstDay = new Date(dateObj.setDate(dateObj.getDate() - dateObj.getDay()));
        key = firstDay.toISOString().split('T')[0];
        displayDate = `أسبوع ${firstDay.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}`;
      } else if (period === 'monthly') {
        key = `${dateObj.getFullYear()}-${dateObj.getMonth() + 1}`;
        displayDate = dateObj.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short' });
      }

      if (!groupedData.has(key)) {
        groupedData.set(key, { date: displayDate, total: 0, paid: 0, remaining: 0 });
      }

      const current = groupedData.get(key)!;
      current.total += sale.total_amount;
      current.paid += sale.paid_amount;
      current.remaining += sale.remaining_amount;
    });

    return Array.from(groupedData.values());
  }, [sales, period]);

  const totalRevenue = sales.reduce((sum, sale) => sum + sale.total_amount, 0);
  const totalPaid = sales.reduce((sum, sale) => sum + sale.paid_amount, 0);
  const totalDebt = sales.reduce((sum, sale) => sum + sale.remaining_amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-right">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">التقارير والإحصائيات</h2>
        <div className="flex bg-dark-bg p-1 rounded-lg border border-dark-border">
          <button
            onClick={() => setPeriod('daily')}
            className={cn("px-4 py-2 text-sm font-medium rounded-md transition-all", period === 'daily' ? "bg-brand-600 text-white" : "text-gray-400 hover:text-white")}
          >
            يومي
          </button>
          <button
            onClick={() => setPeriod('weekly')}
            className={cn("px-4 py-2 text-sm font-medium rounded-md transition-all", period === 'weekly' ? "bg-brand-600 text-white" : "text-gray-400 hover:text-white")}
          >
            أسبوعي
          </button>
          <button
            onClick={() => setPeriod('monthly')}
            className={cn("px-4 py-2 text-sm font-medium rounded-md transition-all", period === 'monthly' ? "bg-brand-600 text-white" : "text-gray-400 hover:text-white")}
          >
            شهري
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <p className="text-sm text-gray-400">إجمالي المبيعات</p>
            <p className="text-2xl font-bold">{totalRevenue.toLocaleString()} ج.م</p>
          </div>
        </div>
        <div className="glass-card p-6 flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center">
            <DollarSign className="w-6 h-6 text-emerald-500" />
          </div>
          <div>
            <p className="text-sm text-gray-400">المدفوع (المحصل)</p>
            <p className="text-2xl font-bold">{totalPaid.toLocaleString()} ج.م</p>
          </div>
        </div>
        <div className="glass-card p-6 flex items-center gap-4">
          <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center">
            <CalendarIcon className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <p className="text-sm text-gray-400">الآجل (الديون)</p>
            <p className="text-2xl font-bold">{totalDebt.toLocaleString()} ج.م</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6">
        <h3 className="text-lg font-bold mb-6">اتجاه المبيعات ({period === 'daily' ? 'يومي' : period === 'weekly' ? 'أسبوعي' : 'شهري'})</h3>
        <div className="h-80 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis dataKey="date" stroke="#888" tick={{ fill: '#888' }} />
              <YAxis stroke="#888" tick={{ fill: '#888' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', textAlign: 'right' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend />
              <Bar dataKey="total" name="إجمالي المبيعات" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="paid" name="المدفوع" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="remaining" name="الآجل" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      
      <div className="glass-card p-6">
        <h3 className="text-lg font-bold mb-6">نمو الإيرادات</h3>
        <div className="h-80 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis dataKey="date" stroke="#888" tick={{ fill: '#888' }} />
              <YAxis stroke="#888" tick={{ fill: '#888' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', textAlign: 'right' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend />
              <Line type="monotone" dataKey="total" name="إجمالي المبيعات" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
