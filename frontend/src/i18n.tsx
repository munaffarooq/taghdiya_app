import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';

type Lang = 'ar' | 'en';

const translations: any = {
  en: {
    appName: 'Taghdiya',
    tagline: 'Eat clean. Live well. Globally.',
    home: 'Home', marketplace: 'Marketplace', ai: 'AI Coach', cart: 'Cart', profile: 'Profile',
    login: 'Login', register: 'Sign Up', logout: 'Logout', email: 'Email', password: 'Password',
    fullName: 'Full Name', phone: 'Phone', role: 'Account Type', customer: 'Customer', vendor: 'Vendor',
    welcome: 'Welcome back', noAccount: "Don't have an account?", haveAccount: 'Already have an account?',
    discover: 'Discover natural food', categories: 'Categories',
    stores: 'Stores', bakeries: 'Bakeries', supermarkets: 'Supermarkets', farms: 'Farms',
    featuredVendors: 'Featured Vendors', browseAll: 'Browse all',
    products: 'Products', verified: 'Verified', addToCart: 'Add to Cart',
    retail: 'Retail', wholesale: 'Wholesale', minQty: 'Min qty',
    calories: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat',
    qualityGrade: 'Quality Grade', perHundredG: 'per 100g',
    yourCart: 'Your Cart', emptyCart: 'Your cart is empty',
    total: 'Total', checkout: 'Checkout', deliveryAddress: 'Delivery Address',
    paymentMethod: 'Payment Method', payOnline: 'Pay Online', cashOnDelivery: 'Cash on Delivery',
    placeOrder: 'Place Order', notes: 'Notes (optional)',
    aiAnalyzer: 'AI Nutrition Coach', describeFood: 'Describe your food',
    analyze: 'Analyze', analyzing: 'Analyzing...', healthNotes: 'Health Notes',
    quantityG: 'Quantity in grams (optional)',
    complianceTitle: 'Regulatory Compliance Gateway',
    complianceIntro: 'We strive for full compliance with international laws. Because initiating approvals separately in each country is challenging, and to save time, we created this dedicated page to streamline the process. Any regulatory authority in any country that believes contacting us for approval is necessary, should do so via this form. We will respond to your request immediately.',
    authority: 'Authority / Agency Name', country: 'Country', contactPerson: 'Contact Person',
    position: 'Position / Title', message: 'Message', regulationType: 'Regulation Type',
    submit: 'Submit Request', complianceSent: 'Your request has been received. Our compliance team will respond within 24 hours.',
    adminDashboard: 'Admin Dashboard', users: 'Users', orders: 'Orders', revenue: 'Revenue',
    submissions: 'Compliance Requests',
    onOrder: 'on this order', online: 'Online Payment', cod: 'Cash on Delivery',
    language: 'Language', english: 'English', arabic: 'العربية',
    seeMore: 'See more', back: 'Back', save: 'Save',
    heroTitle: 'Real food. Real transparency.', heroSub: 'Discover farms, bakeries and stores serving clean, traceable food worldwide.',
    cta_compliance: 'For Regulatory Authorities',
    cta_compliance_sub: 'A dedicated channel for governments worldwide',
    selectVendor: 'Select Vendor',
    myOrders: 'My Orders',
  },
  ar: {
    appName: 'تغذية',
    tagline: 'كل نظيفاً. عش جيداً. حول العالم.',
    home: 'الرئيسية', marketplace: 'السوق', ai: 'مدرب AI', cart: 'السلة', profile: 'حسابي',
    login: 'تسجيل الدخول', register: 'إنشاء حساب', logout: 'خروج', email: 'البريد الإلكتروني', password: 'كلمة المرور',
    fullName: 'الاسم الكامل', phone: 'الهاتف', role: 'نوع الحساب', customer: 'مستخدم', vendor: 'بائع',
    welcome: 'أهلاً بعودتك', noAccount: 'ليس لديك حساب؟', haveAccount: 'لديك حساب بالفعل؟',
    discover: 'اكتشف الطعام الطبيعي', categories: 'الفئات',
    stores: 'متاجر', bakeries: 'مخابز', supermarkets: 'سوبر ماركت', farms: 'مزارع',
    featuredVendors: 'بائعون مميزون', browseAll: 'تصفح الكل',
    products: 'المنتجات', verified: 'موثّق', addToCart: 'أضف للسلة',
    retail: 'مفرد', wholesale: 'جملة', minQty: 'الحد الأدنى',
    calories: 'السعرات', protein: 'بروتين', carbs: 'كربوهيدرات', fat: 'دهون',
    qualityGrade: 'درجة الجودة', perHundredG: 'لكل 100غ',
    yourCart: 'سلتك', emptyCart: 'سلتك فارغة',
    total: 'الإجمالي', checkout: 'إتمام الشراء', deliveryAddress: 'عنوان التوصيل',
    paymentMethod: 'طريقة الدفع', payOnline: 'دفع إلكتروني', cashOnDelivery: 'الدفع عند الاستلام',
    placeOrder: 'تأكيد الطلب', notes: 'ملاحظات (اختياري)',
    aiAnalyzer: 'مدرب التغذية الذكي', describeFood: 'صف طعامك',
    analyze: 'حلّل', analyzing: 'جاري التحليل...', healthNotes: 'ملاحظات صحية',
    quantityG: 'الكمية بالغرام (اختياري)',
    complianceTitle: 'بوابة الموافقات التنظيمية',
    complianceIntro: 'نحن نسعى جاهدين للامتثال الكامل للقوانين الدولية. نظراً لصعوبة بدء الموافقات في كل بلد على حدة، ولتوفير الوقت، أنشأنا هذه الصفحة خصيصاً لتسهيل العملية. لذلك، يجب على أي هيئة تنظيمية في أي بلد تعتقد أنه من الضروري الاتصال بنا للموافقة القيام بذلك عبر هذا النموذج، وسنلبي طلبك على الفور.',
    authority: 'اسم الهيئة / الجهة', country: 'البلد', contactPerson: 'الشخص المسؤول',
    position: 'المنصب', message: 'الرسالة', regulationType: 'نوع التنظيم',
    submit: 'إرسال الطلب', complianceSent: 'تم استلام طلبكم. سيرد فريق الامتثال خلال 24 ساعة.',
    adminDashboard: 'لوحة تحكم الأدمن', users: 'المستخدمون', orders: 'الطلبات', revenue: 'الإيرادات',
    submissions: 'طلبات الامتثال',
    onOrder: 'على هذا الطلب', online: 'دفع إلكتروني', cod: 'الدفع عند الاستلام',
    language: 'اللغة', english: 'English', arabic: 'العربية',
    seeMore: 'عرض المزيد', back: 'رجوع', save: 'حفظ',
    heroTitle: 'طعام حقيقي. شفافية حقيقية.', heroSub: 'اكتشف المزارع والمخابز والمتاجر التي تقدم طعاماً نظيفاً وقابلاً للتتبع حول العالم.',
    cta_compliance: 'للهيئات التنظيمية',
    cta_compliance_sub: 'قناة مخصصة للحكومات حول العالم',
    selectVendor: 'اختر البائع',
    myOrders: 'طلباتي',
  }
};

const I18nCtx = createContext<any>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    AsyncStorage.getItem('lang').then((v) => { if (v === 'ar' || v === 'en') setLang(v); });
  }, []);

  const change = async (l: Lang) => {
    await AsyncStorage.setItem('lang', l);
    setLang(l);
    // Note: I18nManager.forceRTL works on native; on web we mirror via style direction.
    try { I18nManager.allowRTL(true); } catch {}
  };

  const t = (k: string) => translations[lang][k] || k;
  const isRTL = lang === 'ar';

  return (
    <I18nCtx.Provider value={{ lang, t, isRTL, change }}>{children}</I18nCtx.Provider>
  );
};

export const useI18n = () => useContext(I18nCtx);
