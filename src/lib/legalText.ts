export const legalText = {
  terms: {
    ar: `مرحباً بك في StockFlow. باستخدامك لهذا النظام، فإنك توافق على الشروط التالية:

نظام الاشتراك: يتم تقديم الخدمة بنظام الاشتراك ربع السنوي (كل 3 أشهر كحد أدنى). هذا لضمان تقديم الدعم الفني الكامل وتدريب فريق العمل الخاص بك على أفضل وجه.

ملكية البيانات: جميع البيانات المدخلة على النظام (بيانات العملاء، المبيعات، المخازن) هي ملكية خالصة وحصرية لشركتك. StockFlow هي أداة لإدارة هذه البيانات ولا يحق لنا استخدامها أو الاطلاع عليها إلا لغرض الدعم الفني وبطلب منك.

مسؤولية الحساب: الشركة مسؤولة عن الحفاظ على سرية بيانات الدخول الخاصة بالمناديب والمديرين. أي نشاط يتم من خلال الحساب يعتبر مسئولية الشركة.

التحديثات: يحق لـ StockFlow تحديث النظام وإضافة ميزات جديدة لتحسين الأداء، وسوف يتم إخطاركم بأي تحديثات جوهرية قد تؤثر على سير العمل.`,
    en: `Welcome to StockFlow. By using this system, you agree to the following terms:

Subscription Model: Services are provided on a quarterly subscription basis (minimum 3 months). This ensures full technical support and optimal training for your team.

Data Ownership: All data entered into the system (customer data, sales, inventory) is the sole and exclusive property of your company. StockFlow is a management tool, and we do not have the right to use or access your data except for technical support purposes upon your request.

Account Responsibility: The company is responsible for maintaining the confidentiality of login credentials for both agents and managers. All activity performed via the account is the company's responsibility.

Updates: StockFlow reserves the right to update the system and add new features to improve performance. You will be notified of any significant updates that may affect your workflow.`
  },
  privacy: {
    ar: `خصوصية بيانات عملك هي أولويتنا القصوى في StockFlow:

حماية البيانات: نستخدم تقنيات تشفير متطورة (عبر خوادم Supabase) لضمان أن بياناتك محمية تماماً من أي وصول غير مصرح به.

العمل بدون إنترنت: في حالة البيع بدون إنترنت، يتم تخزين البيانات مؤقتاً على جهاز المندوب بشكل مشفر، وتُمسح فور مزامنتها مع "السحابة" لضمان عدم بقاء بيانات حساسة على الهواتف الشخصية.

عدم مشاركة البيانات: نلتزم تماماً بعدم بيع أو مشاركة بياناتك، أو قوائم عملائك، أو خطوط سيرك مع أي طرف ثالث أو منافس تحت أي ظرف.

بيانات الموقع (GPS): تُستخدم بيانات الموقع الجغرافي (في التحديثات القادمة) فقط لغرض تمكين الإدارة من متابعة خطوط السير وتحسين كفاءة التوزيع، ولا يتم استخدامها لأي غرض آخر.`,
    en: `The privacy of your business data is our top priority at StockFlow:

Data Protection: We use advanced encryption technologies (via Supabase servers) to ensure your data is fully protected from unauthorized access.

Offline Operation: When operating offline, data is temporarily stored in encrypted form on the agent's device and is deleted immediately after syncing with the cloud to ensure no sensitive data remains on personal devices.

No Data Sharing: We are strictly committed to not selling or sharing your data, customer lists, or distribution routes with any third party or competitor under any circumstances.

Location Data (GPS): Geolocation data (in future updates) is used exclusively for management to track distribution routes and improve efficiency; it is never used for any other purpose.`
  }
} as const;

