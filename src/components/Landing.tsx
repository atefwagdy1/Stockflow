import React from 'react';
import { ArrowLeft, BarChart3, Car, Database, ShieldCheck, Smartphone, TrendingUp, Users, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import Logo from './Logo';

export default function Landing({ onLoginClick }: { onLoginClick: () => void }) {
  return (
    <div className="min-h-screen bg-[#050B14] text-white font-sans selection:bg-brand-500/30 overflow-x-hidden" dir="rtl">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#050B14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Logo size="md" animate={false} />
          
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-400">
            <a href="#features" className="hover:text-white transition-colors">المميزات</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">كيف يعمل</a>
            <a href="#pricing" className="hover:text-white transition-colors">الباقات</a>
          </div>

          <button 
            onClick={onLoginClick}
            className="px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-medium transition-all flex items-center gap-2"
          >
            تسجيل الدخول
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-40 pb-20 px-6 relative">
        {/* Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-500/20 rounded-full blur-[120px] opacity-50 pointer-events-none" />
        
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 text-sm font-medium mb-8"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-500"></span>
            </span>
            النظام الأول لإدارة التوزيع والمخازن
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold tracking-tight mb-8 leading-[1.1]"
          >
            تحكم كامل في مخزنك، <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 to-blue-400">
              ومبيعات سياراتك في لحظة.
            </span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto leading-relaxed"
          >
            منظومة متكاملة لشركات التوزيع والمخازن. تتبع النواقص، جرد السيارات، إدارة الديون (الآجل)، ونقاط بيع تعمل حتى بدون إنترنت.
          </motion.p>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <button 
              onClick={onLoginClick}
              className="w-full sm:w-auto px-8 py-4 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-lg transition-all shadow-lg shadow-brand-500/25 flex items-center justify-center gap-2"
            >
              ابدأ الآن
              <ArrowLeft className="w-5 h-5" />
            </button>
            <a 
              href="#features"
              className="w-full sm:w-auto px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl font-bold text-lg transition-all flex items-center justify-center"
            >
              استكشف المميزات
            </a>
          </motion.div>
        </div>

        {/* Dashboard Preview Image/Mockup */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="max-w-6xl mx-auto mt-20 relative"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#050B14] via-transparent to-transparent z-10" />
          <div className="rounded-2xl border border-white/10 bg-dark-card p-2 shadow-2xl overflow-hidden">
            <div className="rounded-xl overflow-hidden bg-[#0A1120] border border-white/5 aspect-[16/9] flex items-center justify-center relative">
               {/* Abstract Dashboard Representation */}
               <div className="absolute inset-0 opacity-20 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
               <div className="grid grid-cols-3 gap-6 w-full max-w-4xl p-8 z-10">
                  <div className="col-span-2 space-y-6">
                    <div className="h-32 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-gray-500 font-mono text-sm">
                      [مخطط المبيعات]
                    </div>
                    <div className="h-64 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-gray-500 font-mono text-sm">
                      [جدول المخزون]
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div className="h-24 rounded-xl bg-brand-500/30 border border-brand-500/40 flex items-center justify-center text-brand-200 font-bold">
                      [إجمالي المبيعات]
                    </div>
                    <div className="h-24 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-gray-500 font-mono text-sm">
                      [الديون]
                    </div>
                    <div className="h-40 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-gray-500 font-mono text-sm">
                      [المناديب]
                    </div>
                  </div>
               </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-6 bg-[#0A1120] relative border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">كل ما تحتاجه لإدارة التوزيع</h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              صممنا StockFlow خصيصاً لحل مشاكل التوزيع اليومية، من جرد السيارات إلى تتبع الديون.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard 
              icon={<Car className="w-6 h-6 text-brand-400" />}
              title="مزامنة السيارات والمخزن"
              description="اعتبر كل سيارة مخزن متنقل. تتبع ما تم تحميله، ما تم بيعه، والمتبقي بدقة متناهية."
            />
            <FeatureCard 
              icon={<Smartphone className="w-6 h-6 text-emerald-400" />}
              title="نظام بيع أوفلاين (POS)"
              description="تطبيق للمناديب يعمل بدون إنترنت على الطرق السريعة، ويزامن البيانات تلقائياً عند الاتصال."
            />
            <FeatureCard 
              icon={<Users className="w-6 h-6 text-blue-400" />}
              title="إدارة الديون (الآجل)"
              description="تتبع دقيق للمبالغ المدفوعة والمتبقية لكل عميل، مع كشف حساب مفصل للمديونيات."
            />
            <FeatureCard 
              icon={<Zap className="w-6 h-6 text-amber-400" />}
              title="تنبيهات النواقص"
              description="لا تفقد أي مبيعات بسبب نفاذ المخزون. احصل على تنبيهات فورية عندما يقل المخزون عن الحد الأدنى."
            />
            <FeatureCard 
              icon={<BarChart3 className="w-6 h-6 text-purple-400" />}
              title="أسعار الجملة والقطاعي"
              description="تبديل سريع بين أسعار الجملة والقطاعي أثناء البيع لتناسب نوع العميل."
            />
            <FeatureCard 
              icon={<ShieldCheck className="w-6 h-6 text-rose-400" />}
              title="صلاحيات وأمان"
              description="نظام صلاحيات صارم يمنع التلاعب. المدير فقط من يمكنه تعديل أو حذف الحركات السابقة."
            />
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section id="how-it-works" className="py-24 px-6 relative border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">كيف يعمل StockFlow؟</h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              خطوات بسيطة تضمن وضوح العمليات من المخزن إلى العربية، وحتى التقارير.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <HowStep
              icon={<Database className="w-6 h-6 text-brand-400" />}
              title="إعداد الحساب"
              description="إضافة بيانات الشركة والمخازن الرئيسية."
              index={1}
            />
            <HowStep
              icon={<Car className="w-6 h-6 text-emerald-400" />}
              title="تحميل السيارات"
              description="توزيع المخزون على المناديب حسب خطوط السير."
              index={2}
            />
            <HowStep
              icon={<Smartphone className="w-6 h-6 text-blue-400" />}
              title="البيع والتحصيل"
              description="تسجيل المبيعات والديون (الآجل) لحظياً حتى بدون إنترنت."
              index={3}
            />
            <HowStep
              icon={<BarChart3 className="w-6 h-6 text-purple-400" />}
              title="التقارير الذكية"
              description="متابعة الأرباح، الجرد، ومديونيات العملاء من شاشة واحدة."
              index={4}
            />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24 px-6 bg-[#0A1120] relative border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-6">الباقات (اشتراك ربع سنوي)</h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              اختر الباقة المناسبة لطبيعة عملك. بدون أسعار ثابتة — نجهز لك عرض سعر حسب احتياجاتك.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <PricingCard
              badge="Start"
              title="الباقة الأساسية"
              accent="brand"
              features={[
                'حتى 3 سيارات توزيع',
                'إدارة المخزن',
                'تتبع الديون',
                'تقارير مبيعات أساسية',
              ]}
            />
            <PricingCard
              badge="Pro"
              title="باقة المحترفين"
              accent="pro"
              features={[
                'عدد سيارات غير محدود',
                'تتبع GPS (قريباً)',
                'صلاحيات متقدمة للمناديب',
                'دعم فني 24/7',
              ]}
              featured
            />
            <PricingCard
              badge="Enterprise"
              title="باقة الشركات"
              accent="enterprise"
              features={[
                'ربط مع أنظمة أخرى',
                'تقارير تحليلية مخصصة',
                'سيرفر خاص',
                'تدريب مباشر للفريق',
              ]}
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-brand-600/10" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">جاهز لتطوير عملك؟</h2>
          <p className="text-xl text-gray-400 mb-10">
            انضم للشركات التي تعتمد على StockFlow في إدارة عمليات التوزيع اليومية.
          </p>
          <button 
            onClick={onLoginClick}
            className="px-10 py-5 bg-brand-500 hover:bg-brand-600 text-white rounded-2xl font-bold text-xl transition-all shadow-xl shadow-brand-500/25 flex items-center justify-center gap-3 mx-auto"
          >
            تسجيل الدخول للنظام
            <ArrowLeft className="w-6 h-6" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-white/10 text-center text-gray-500 text-sm">
        <p>© 2026 StockFlow. جميع الحقوق محفوظة.</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 hover:bg-white/10 transition-colors group">
      <div className="w-14 h-14 rounded-xl bg-[#050B14] border border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-3 text-white">{title}</h3>
      <p className="text-gray-400 leading-relaxed">{description}</p>
    </div>
  );
}

function HowStep({ icon, title, description, index }: { icon: React.ReactNode; title: string; description: string; index: number }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 hover:bg-white/10 transition-colors group relative overflow-hidden">
      <div className="absolute -top-10 -left-10 w-40 h-40 bg-brand-500/10 rounded-full blur-2xl opacity-50 pointer-events-none" />
      <div className="flex items-center justify-between mb-6">
        <div className="w-14 h-14 rounded-xl bg-[#050B14] border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
          {icon}
        </div>
        <div className="text-xs font-bold px-3 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300">
          خطوة {index}
        </div>
      </div>
      <h3 className="text-xl font-bold mb-3 text-white">{title}</h3>
      <p className="text-gray-400 leading-relaxed">{description}</p>
    </div>
  );
}

function PricingCard({
  badge,
  title,
  features,
  featured = false,
  accent,
}: {
  badge: string;
  title: string;
  features: string[];
  featured?: boolean;
  accent: 'brand' | 'pro' | 'enterprise';
}) {
  const whatsappUrl =
    'https://wa.me/+201019636138?text=%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%A8%D8%A7%D9%82%D8%A9%20StockFlow';

  const accentClasses =
    accent === 'brand'
      ? 'border-brand-500/30 bg-brand-500/[0.03]'
      : accent === 'pro'
        ? 'border-purple-500/30 bg-purple-500/[0.03]'
        : 'border-emerald-500/30 bg-emerald-500/[0.03]';

  const badgeClasses =
    accent === 'brand'
      ? 'bg-brand-500/15 border-brand-500/25 text-brand-300'
      : accent === 'pro'
        ? 'bg-purple-500/15 border-purple-500/25 text-purple-300'
        : 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300';

  const buttonClasses =
    accent === 'brand'
      ? 'bg-brand-500 hover:bg-brand-600 shadow-brand-500/25'
      : accent === 'pro'
        ? 'bg-purple-500 hover:bg-purple-600 shadow-purple-500/25'
        : 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25';

  return (
    <div
      className={[
        'rounded-2xl border p-8 transition-all relative overflow-hidden',
        'bg-white/5 border-white/10 hover:bg-white/10',
        accentClasses,
        featured ? 'md:-translate-y-2 shadow-2xl' : '',
      ].join(' ')}
    >
      <div className="absolute -top-10 -left-10 w-40 h-40 rounded-full blur-2xl opacity-40 pointer-events-none bg-white/10" />

      <div className="flex items-center justify-between mb-6">
        <span className={['text-xs font-bold px-3 py-1 rounded-full border', badgeClasses].join(' ')}>
          {badge}
        </span>
        {featured && (
          <span className="text-[10px] font-black px-3 py-1 rounded-full bg-white/10 border border-white/10 text-white">
            الأكثر طلباً
          </span>
        )}
      </div>

      <h3 className="text-2xl font-bold mb-4">{title}</h3>

      <ul className="space-y-3 text-gray-300 mb-8">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-white/40 flex-shrink-0" />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noreferrer"
        className={[
          'w-full inline-flex items-center justify-center',
          'px-6 py-3 rounded-xl font-bold text-white',
          'transition-all shadow-lg',
          buttonClasses,
        ].join(' ')}
      >
        طلب عرض سعر
      </a>
    </div>
  );
}
