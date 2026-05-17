import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';

type Lang = 'ar' | 'en';

const translations: any = {
  en: {
    appName: 'Tayyib', appNameAr: 'الطيّب',
    tagline: 'Wholesome. Pure. Traceable.',
    home: 'Home', marketplace: 'Marketplace', ai: 'AI Coach', cart: 'Cart', profile: 'Profile',
    recipes: 'Recipes', recipe: 'Recipe',
    login: 'Login', register: 'Sign Up', logout: 'Logout', email: 'Email', password: 'Password',
    fullName: 'Full Name', phone: 'Phone', role: 'Account Type', customer: 'Customer', vendor: 'Vendor',
    welcome: 'Welcome back', noAccount: "Don't have an account?", haveAccount: 'Already have an account?',
    discover: 'Discover natural food', categories: 'Categories',
    stores: 'Meat & Halal', bakeries: 'Bakeries', supermarkets: 'Fish & Sea', farms: 'Farms & Oils',
    featuredVendors: 'Featured Stores', browseAll: 'Browse all',
    products: 'Products', verified: 'Verified', addToCart: 'Add to Cart',
    retail: 'Retail', wholesale: 'Wholesale', minQty: 'Min qty',
    calories: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat',
    qualityGrade: 'Quality Grade', perHundredG: 'per 100g', perServing: 'per serving',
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
    submissions: 'Compliance Requests', allReviews: 'All Reviews',
    online: 'Online Payment', cod: 'Cash on Delivery',
    heroTitle: 'Pure food. Traced from source.',
    heroSub: 'Premium meats, fresh fish, whole grain bread, natural oils and fruits — from trusted producers worldwide.',
    cta_compliance: 'For Regulatory Authorities',
    cta_compliance_sub: 'A dedicated channel for governments worldwide',
    myOrders: 'My Orders',
    reviews: 'Reviews', writeReview: 'Write a review', yourRating: 'Your rating',
    reviewTitle: 'Title', reviewBody: 'Share your experience', submitReview: 'Post Review',
    noReviews: 'Be the first to review',
    vendorDashboard: 'Vendor Dashboard', myStore: 'My Store', createStore: 'Create Your Store',
    storeName: 'Store name', storeNameAr: 'Store name (Arabic)', storeType: 'Store type',
    storeDescription: 'Description', storeCity: 'City', storeCountry: 'Country',
    addProduct: 'Add Product', productName: 'Product name', retailPrice: 'Retail price',
    wholesalePrice: 'Wholesale price', stock: 'Stock', imageUrl: 'Image URL', videoUrl: 'Video URL (optional)',
    prepTime: 'Prep time', servings: 'Servings', ingredients: 'Ingredients', steps: 'Preparation',
    nutritionPer: 'Nutrition per serving', relatedProducts: 'Related products',
    addAllToCart: 'Add all to cart',
    save: 'Save', edit: 'Edit', delete: 'Delete', cancel: 'Cancel',
    minutes: 'min', gallery: 'Gallery',
    aboutTayyib: 'Why Tayyib?',
    aboutText: 'Every store, every product is verified for purity, source and quality.',
  },
  ar: {
    appName: 'الطيّب', appNameAr: 'الطيّب',
    tagline: 'طعام طيّب. نقي. موثّق.',
    home: 'الرئيسية', marketplace: 'السوق', ai: 'مدرب AI', cart: 'السلة', profile: 'حسابي',
    recipes: 'الوصفات', recipe: 'وصفة',
    login: 'تسجيل الدخول', register: 'إنشاء حساب', logout: 'خروج', email: 'البريد الإلكتروني', password: 'كلمة المرور',
    fullName: 'الاسم الكامل', phone: 'الهاتف', role: 'نوع الحساب', customer: 'مستخدم', vendor: 'بائع',
    welcome: 'أهلاً بعودتك', noAccount: 'ليس لديك حساب؟', haveAccount: 'لديك حساب بالفعل؟',
    discover: 'اكتشف الطعام الطبيعي', categories: 'الفئات',
    stores: 'لحوم حلال', bakeries: 'مخابز الحبة', supermarkets: 'سمك وبحريات', farms: 'مزارع وزيوت',
    featuredVendors: 'متاجر مميزة', browseAll: 'تصفح الكل',
    products: 'المنتجات', verified: 'موثّق', addToCart: 'أضف للسلة',
    retail: 'مفرد', wholesale: 'جملة', minQty: 'الحد الأدنى',
    calories: 'السعرات', protein: 'بروتين', carbs: 'كربوهيدرات', fat: 'دهون',
    qualityGrade: 'درجة الجودة', perHundredG: 'لكل 100غ', perServing: 'لكل حصة',
    yourCart: 'سلتك', emptyCart: 'سلتك فارغة',
    total: 'الإجمالي', checkout: 'إتمام الشراء', deliveryAddress: 'عنوان التوصيل',
    paymentMethod: 'طريقة الدفع', payOnline: 'دفع إلكتروني', cashOnDelivery: 'الدفع عند الاستلام',
    placeOrder: 'تأكيد الطلب', notes: 'ملاحظات (اختياري)',
    aiAnalyzer: 'مدرب التغذية الذكي', describeFood: 'صف طعامك',
    analyze: 'حلّل', analyzing: 'جاري التحليل...', healthNotes: 'ملاحظات صحية',
    quantityG: 'الكمية بالغرام (اختياري)',
    complianceTitle: 'بوابة الموافقات التنظيمية',
    complianceIntro: 'نحن نسعى جاهدين للامتثال الكامل للقوانين الدولية. نظراً لصعوبة بدء الموافقات في كل بلد على حدة، ولتوفير الوقت، أنشأنا هذه الصفحة خصيصاً لتسهيل العملية. لذلك، يجب على أي هيئة تنظيمية في أي بلد تعتقد أنه من الضروري الاتصال بنا للموافقة القيام بذلك عبر هذا النموذج، وسنلبي طلبك على الفور.',
    authority: 'اسم الهيئة', country: 'البلد', contactPerson: 'الشخص المسؤول',
    position: 'المنصب', message: 'الرسالة', regulationType: 'نوع التنظيم',
    submit: 'إرسال', complianceSent: 'تم استلام طلبكم. سيرد فريق الامتثال خلال 24 ساعة.',
    adminDashboard: 'لوحة تحكم الأدمن', users: 'المستخدمون', orders: 'الطلبات', revenue: 'الإيرادات',
    submissions: 'طلبات الامتثال', allReviews: 'جميع المراجعات',
    online: 'دفع إلكتروني', cod: 'الدفع عند الاستلام',
    heroTitle: 'طعام نقي. موثّق من المصدر.',
    heroSub: 'لحوم فاخرة، أسماك طازجة، خبز الحبة الكاملة، زيوت طبيعية وفواكه من منتجين موثوقين حول العالم.',
    cta_compliance: 'للهيئات التنظيمية',
    cta_compliance_sub: 'قناة مخصصة للحكومات حول العالم',
    myOrders: 'طلباتي',
    reviews: 'المراجعات', writeReview: 'اكتب مراجعة', yourRating: 'تقييمك',
    reviewTitle: 'العنوان', reviewBody: 'شارك تجربتك', submitReview: 'نشر المراجعة',
    noReviews: 'كن أول من يقيّم',
    vendorDashboard: 'لوحة البائع', myStore: 'متجري', createStore: 'أنشئ متجرك',
    storeName: 'اسم المتجر', storeNameAr: 'الاسم بالعربي', storeType: 'نوع المتجر',
    storeDescription: 'الوصف', storeCity: 'المدينة', storeCountry: 'البلد',
    addProduct: 'إضافة منتج', productName: 'اسم المنتج', retailPrice: 'سعر المفرد',
    wholesalePrice: 'سعر الجملة', stock: 'المخزون', imageUrl: 'رابط الصورة', videoUrl: 'رابط الفيديو (اختياري)',
    prepTime: 'وقت التحضير', servings: 'الحصص', ingredients: 'المكونات', steps: 'طريقة التحضير',
    nutritionPer: 'القيمة الغذائية للحصة', relatedProducts: 'المنتجات المرتبطة',
    addAllToCart: 'أضف الكل للسلة',
    save: 'حفظ', edit: 'تعديل', delete: 'حذف', cancel: 'إلغاء',
    minutes: 'دقيقة', gallery: 'المعرض',
    aboutTayyib: 'لماذا الطيّب؟',
    aboutText: 'كل متجر، كل منتج موثّق المصدر والجودة والنقاء.',
  }
};

const I18nCtx = createContext<any>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => { AsyncStorage.getItem('lang').then((v) => { if (v === 'ar' || v === 'en') setLang(v); }); }, []);
  const change = async (l: Lang) => { await AsyncStorage.setItem('lang', l); setLang(l); try { I18nManager.allowRTL(true); } catch {} };
  const t = (k: string) => translations[lang][k] || k;
  const isRTL = lang === 'ar';
  return <I18nCtx.Provider value={{ lang, t, isRTL, change }}>{children}</I18nCtx.Provider>;
};

export const useI18n = () => useContext(I18nCtx);
