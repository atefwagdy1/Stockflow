import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Supplier } from '../types';
import { Plus, Search, Edit2, Trash2, Loader2, X, AlertTriangle, Settings2, Calendar } from 'lucide-react';
import { cn } from '../lib/utils';

interface SuppliersProps {
  user: any;
}

export default function Suppliers({ user }: SuppliersProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<'all' | 'name' | 'contact_person' | 'email' | 'phone'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [debtFilter, setDebtFilter] = useState<'all' | 'paid' | 'partial' | 'credit'>('all');
  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    contact_person: true,
    phone: true,
    email: true,
    total_debt: true,
    status: true,
    active: true,
    created_at: true
  });
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ isOpen: boolean, id: string, name: string }>({ isOpen: false, id: '', name: '' });
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [totalDebt, setTotalDebt] = useState('0');
  const [status, setStatus] = useState<'paid' | 'partial' | 'credit'>('paid');
  const [active, setActive] = useState(true);

  useEffect(() => {
    fetchSuppliers();
  }, [user]);

  const fetchSuppliers = async () => {
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('company_id', user.user_metadata.company_id)
        .order('name');
      
      if (error) throw error;
      setSuppliers(data || []);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const supplierData = {
        name,
        contact_person: contactPerson,
        phone,
        email,
        total_debt: parseFloat(totalDebt) || 0,
        status,
        active,
        company_id: user.user_metadata.company_id
      };

      if (editingSupplier) {
        const { error } = await supabase
          .from('suppliers')
          .update(supplierData)
          .eq('id', editingSupplier.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('suppliers')
          .insert(supplierData);
        if (error) throw error;
      }

      await fetchSuppliers();
      closeModal();
    } catch (error) {
      console.error('Error saving supplier:', error);
      alert('حدث خطأ أثناء حفظ المورد');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('suppliers')
        .delete()
        .eq('id', id);
      if (error) throw error;
      await fetchSuppliers();
      setShowDeleteConfirm({ isOpen: false, id: '', name: '' });
    } catch (error) {
      console.error('Error deleting supplier:', error);
      alert('حدث خطأ أثناء حذف المورد');
    }
  };

  const openModal = (supplier?: Supplier) => {
    if (supplier) {
      setEditingSupplier(supplier);
      setName(supplier.name);
      setContactPerson(supplier.contact_person || '');
      setPhone(supplier.phone || '');
      setEmail(supplier.email || '');
      setTotalDebt(supplier.total_debt?.toString() || '0');
      setStatus(supplier.status || 'paid');
      setActive(supplier.active);
    } else {
      setEditingSupplier(null);
      setName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setTotalDebt('0');
      setStatus('paid');
      setActive(true);
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingSupplier(null);
  };

  const filteredSuppliers = suppliers.filter(s => {
    // Status filter
    if (statusFilter === 'active' && !s.active) return false;
    if (statusFilter === 'inactive' && s.active) return false;

    // Debt filter
    if (debtFilter !== 'all' && s.status !== debtFilter) return false;

    const term = searchTerm.toLowerCase();
    if (searchField === 'name') {
      return s.name.toLowerCase().includes(term);
    }
    if (searchField === 'contact_person') {
      return s.contact_person?.toLowerCase().includes(term);
    }
    if (searchField === 'email') {
      return s.email?.toLowerCase().includes(term);
    }
    if (searchField === 'phone') {
      return s.phone?.includes(searchTerm);
    }
    return (
      s.name.toLowerCase().includes(term) ||
      (s.contact_person && s.contact_person.toLowerCase().includes(term)) ||
      (s.phone && s.phone.includes(searchTerm)) ||
      (s.email && s.email.toLowerCase().includes(term))
    );
  });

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
        <h2 className="text-2xl font-bold">الموردين</h2>
        <button 
          onClick={() => openModal()}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>إضافة مورد</span>
        </button>
      </div>

      <div className="glass-card p-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input 
              type="text" 
              placeholder={
                searchField === 'name' ? "بحث بالاسم..." :
                searchField === 'contact_person' ? "بحث بالشخص المسؤول..." :
                searchField === 'email' ? "بحث بالبريد الإلكتروني..." :
                searchField === 'phone' ? "بحث برقم الهاتف..." :
                "بحث عن مورد..."
              }
              className="w-full bg-dark-bg border border-dark-border rounded-xl pr-10 pl-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="flex gap-2">
            <select
              value={searchField}
              onChange={(e) => setSearchField(e.target.value as any)}
              className="bg-dark-bg border border-dark-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">بحث في الكل</option>
              <option value="name">بحث بالاسم</option>
              <option value="contact_person">بحث بالشخص المسؤول</option>
              <option value="email">بحث بالبريد الإلكتروني</option>
              <option value="phone">بحث برقم الهاتف</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-dark-bg border border-dark-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="inactive">غير نشط</option>
            </select>

            <select
              value={debtFilter}
              onChange={(e) => setDebtFilter(e.target.value as any)}
              className="bg-dark-bg border border-dark-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">كل الموردين</option>
              <option value="paid">خالص</option>
              <option value="partial">جزئي</option>
              <option value="credit">آجل</option>
            </select>

            <div className="relative">
              <button
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="p-3 bg-dark-bg border border-dark-border rounded-xl hover:bg-white/5 transition-colors"
                title="تخصيص الأعمدة"
              >
                <Settings2 className="w-5 h-5 text-gray-400" />
              </button>

              {showColumnSettings && (
                <div className="absolute left-0 top-full mt-2 w-48 glass-card p-4 z-10 shadow-xl border border-white/10">
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">إظهار/إخفاء الأعمدة</h4>
                  <div className="space-y-2">
                    {Object.entries(visibleColumns).map(([key, value]) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={value}
                          onChange={() => setVisibleColumns(prev => ({ ...prev, [key]: !value }))}
                          className="rounded border-white/10 bg-dark-bg text-brand-500 focus:ring-brand-500"
                        />
                        <span className="text-sm text-gray-300 group-hover:text-white transition-colors">
                          {key === 'name' ? 'اسم المورد' :
                           key === 'contact_person' ? 'الشخص المسؤول' :
                           key === 'phone' ? 'رقم الهاتف' :
                           key === 'email' ? 'البريد الإلكتروني' :
                           key === 'total_debt' ? 'المديونية' :
                           key === 'status' ? 'الحالة' :
                           'تاريخ الإضافة'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="border-b border-dark-border text-gray-400">
                {visibleColumns.name && <th className="pb-3 font-medium">اسم المورد</th>}
                {visibleColumns.contact_person && <th className="pb-3 font-medium">الشخص المسؤول</th>}
                {visibleColumns.phone && <th className="pb-3 font-medium">رقم الهاتف</th>}
                {visibleColumns.email && <th className="pb-3 font-medium">البريد الإلكتروني</th>}
                {visibleColumns.total_debt && <th className="pb-3 font-medium">المديونية</th>}
                {visibleColumns.status && <th className="pb-3 font-medium">الحالة</th>}
                {visibleColumns.created_at && <th className="pb-3 font-medium">تاريخ الإضافة</th>}
                <th className="pb-3 font-medium">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {filteredSuppliers.map(supplier => (
                <tr key={supplier.id} className="hover:bg-white/5 transition-colors">
                  {visibleColumns.name && <td className="py-4 font-medium">{supplier.name}</td>}
                  {visibleColumns.contact_person && <td className="py-4 text-gray-300">{supplier.contact_person || '-'}</td>}
                  {visibleColumns.phone && <td className="py-4 text-gray-300" dir="ltr" style={{ textAlign: 'right' }}>{supplier.phone || '-'}</td>}
                  {visibleColumns.email && <td className="py-4 text-gray-300">{supplier.email || '-'}</td>}
                  {visibleColumns.total_debt && (
                    <td className="py-4">
                      <span className={cn(
                        "font-bold",
                        (supplier.total_debt || 0) > 0 ? "text-rose-500" : "text-emerald-500"
                      )}>
                        {(supplier.total_debt || 0).toLocaleString()} ج.م
                      </span>
                    </td>
                  )}
                  {visibleColumns.status && (
                    <td className="py-4">
                      <span className={cn(
                        "px-2 py-1 rounded-full text-[10px] font-bold",
                        supplier.status === 'paid' ? "bg-emerald-500/10 text-emerald-500" :
                        supplier.status === 'partial' ? "bg-amber-500/10 text-amber-500" :
                        "bg-rose-500/10 text-rose-500"
                      )}>
                        {supplier.status === 'paid' ? 'خالص' :
                         supplier.status === 'partial' ? 'جزئي' : 'آجل'}
                      </span>
                    </td>
                  )}
                  {visibleColumns.created_at && (
                    <td className="py-4 text-gray-400 text-sm">
                      <div className="flex items-center gap-1.5 justify-end">
                        <span>{new Date(supplier.created_at).toLocaleDateString('ar-EG')}</span>
                        <Calendar className="w-3.5 h-3.5 opacity-50" />
                      </div>
                    </td>
                  )}
                  <td className="py-4">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => openModal(supplier)}
                        className="p-2 text-blue-400 hover:bg-blue-400/10 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setShowDeleteConfirm({ isOpen: true, id: supplier.id, name: supplier.name })}
                        className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSuppliers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    لا يوجد موردين
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm.isOpen && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-card p-8 text-center relative">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-2xl font-bold mb-2">تأكيد الحذف</h3>
            <p className="text-gray-400 mb-8">
              هل أنت متأكد من رغبتك في حذف المورد <span className="text-white font-bold">"{showDeleteConfirm.name}"</span>؟
              هذا الإجراء لا يمكن التراجع عنه.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowDeleteConfirm({ isOpen: false, id: '', name: '' })}
                className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-all"
              >
                إلغاء
              </button>
              <button 
                onClick={() => handleDelete(showDeleteConfirm.id)}
                className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-500/20"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-card p-6 relative">
            <button 
              onClick={closeModal}
              className="absolute top-4 left-4 p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold mb-6">
              {editingSupplier ? 'تعديل مورد' : 'إضافة مورد جديد'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">اسم المورد *</label>
                <input 
                  type="text" 
                  required
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">الشخص المسؤول</label>
                <input 
                  type="text" 
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">رقم الهاتف</label>
                <input 
                  type="tel" 
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">البريد الإلكتروني</label>
                <input 
                  type="email" 
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">المديونية (ج.م)</label>
                <input 
                  type="number" 
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={totalDebt}
                  onChange={(e) => setTotalDebt(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">حالة المديونية</label>
                <select
                  className="w-full bg-dark-bg border border-dark-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                >
                  <option value="paid">خالص</option>
                  <option value="partial">جزئي</option>
                  <option value="credit">آجل</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="supplier-active"
                  className="rounded border-white/10 bg-dark-bg text-brand-500 focus:ring-brand-500"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                <label htmlFor="supplier-active" className="text-sm font-medium text-gray-400">مورد نشط</label>
              </div>
              <div className="pt-4">
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full py-3 bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : (editingSupplier ? 'حفظ التعديلات' : 'إضافة المورد')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
