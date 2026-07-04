import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

type Step = 'role' | 'account' | 'store' | 'docs';

const VENDOR_TYPES: { value: string; label_en: string; label_ar: string; icon: string }[] = [
  { value: 'supermarket', label_en: 'Supermarket', label_ar: 'سوبر ماركت', icon: 'cart-variant' },
  { value: 'restaurant',  label_en: 'Restaurant',  label_ar: 'مطعم',       icon: 'silverware-fork-knife' },
  { value: 'home_food',   label_en: 'Home-cooked', label_ar: 'أكل بيتي',   icon: 'home-heart' },
  { value: 'farm',        label_en: 'Farm',        label_ar: 'مزرعة',     icon: 'sprout' },
  { value: 'bakery',      label_en: 'Bakery',      label_ar: 'مخبز',      icon: 'bread-slice' },
  { value: 'fruit',       label_en: 'Fruit seller',label_ar: 'بائع فاكهة', icon: 'fruit-cherries' },
  { value: 'store',       label_en: 'General store',label_ar: 'متجر عام',  icon: 'storefront' },
];

export default function Register() {
  const router = useRouter();
  const { t, isRTL, lang } = useI18n();
  const { register } = useAuth();
  const [step, setStep] = useState<Step>('role');
  const [form, setForm] = useState({
    email: '', password: '', full_name: '', phone: '',
    role: 'customer' as 'customer' | 'vendor',
    // Vendor extras
    store_name: '', store_name_ar: '',
    vendor_type: '' as any,
    business_license_url: '',
    national_id_url: '',
    city: '', country: '',
  });
  const [loading, setLoading] = useState(false);

  const pickImage = async (key: 'business_license_url' | 'national_id_url') => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: true, quality: 0.5,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      const uri = `data:image/jpeg;base64,${res.assets[0].base64}`;
      setForm(f => ({ ...f, [key]: uri }));
    }
  };

  const validateAccount = () => {
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      Alert.alert('!', isRTL ? 'يرجى ملء كل الحقول' : 'Please fill all fields');
      return false;
    }
    if (form.password.length < 8) {
      Alert.alert('!', isRTL ? 'كلمة المرور قصيرة (8 أحرف على الأقل)' : 'Password too short (min 8)');
      return false;
    }
    return true;
  };

  const validateStore = () => {
    if (!form.store_name.trim() || !form.vendor_type) {
      Alert.alert('!', isRTL ? 'اسم المتجر ونوع النشاط مطلوبان' : 'Store name and business type are required');
      return false;
    }
    return true;
  };

  const validateDocs = () => {
    if (!form.business_license_url || !form.national_id_url) {
      Alert.alert(
        isRTL ? 'مستندات مفقودة' : 'Documents Missing',
        isRTL ? 'يرجى رفع الرخصة التجارية والبطاقة الشخصية. سيراجعها الأدمن قبل تفعيل المتجر.'
              : 'Please upload your business license and national ID. Admin will review them before activating your store.'
      );
      return false;
    }
    return true;
  };

  const submit = async () => {
    if (form.role === 'vendor' && !validateDocs()) return;
    setLoading(true);
    try {
      await register(form);
      if (form.role === 'vendor') {
        Alert.alert(
          isRTL ? 'تم التسجيل بنجاح!' : 'Registration Successful!',
          isRTL ? 'تم إرسال طلبك إلى الأدمن للمراجعة. ستصلك إشعار عند الموافقة.'
                : 'Your application has been sent for admin review. You will receive a notification once approved.',
          [{ text: 'OK', onPress: () => router.replace('/marketplace' as any) }]
        );
      } else {
        router.replace('/marketplace' as any);
      }
    } catch (e: any) {
      const errMsg = String(e?.message || e || '');
      const isDup = errMsg.toLowerCase().includes('already registered') || errMsg.includes('400');
      if (isDup) {
        Alert.alert(
          isRTL ? 'البريد الإلكتروني مسجّل مسبقاً' : 'Email Already Registered',
          isRTL ? 'يوجد حساب بهذا البريد بالفعل. هل تريد تسجيل الدخول؟'
                : 'An account with this email already exists. Would you like to log in?',
          [
            { text: isRTL ? 'إلغاء' : 'Cancel', style: 'cancel' },
            { text: isRTL ? 'تسجيل الدخول' : 'Log In', onPress: () => router.replace('/auth/login') }
          ]
        );
      } else {
        Alert.alert(isRTL ? 'حدث خطأ' : 'Error', errMsg);
      }
    }
    setLoading(false);
  };

  const goNext = () => {
    if (step === 'role') setStep('account');
    else if (step === 'account') {
      if (!validateAccount()) return;
      if (form.role === 'vendor') setStep('store');
      else submit();
    }
    else if (step === 'store') {
      if (!validateStore()) return;
      setStep('docs');
    }
    else if (step === 'docs') submit();
  };

  const goBack = () => {
    if (step === 'account') setStep('role');
    else if (step === 'store') setStep('account');
    else if (step === 'docs') setStep('store');
    else router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: 60 }}>
          <TouchableOpacity testID="back-btn" onPress={goBack}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={26} color={colors.text} />
          </TouchableOpacity>

          {/* Step indicator */}
          <View style={[styles.steps, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {(['role','account', ...(form.role==='vendor' ? ['store','docs'] : [])] as Step[]).map((s, i, arr) => (
              <React.Fragment key={s}>
                <View style={[styles.stepDot, step === s && styles.stepDotActive,
                  (arr.indexOf(step) > i) && styles.stepDotDone]}>
                  <Text style={[styles.stepDotTxt, step === s && { color: colors.primaryText }]}>{i + 1}</Text>
                </View>
                {i < arr.length - 1 && <View style={[styles.stepLine, arr.indexOf(step) > i && { backgroundColor: colors.primary }]} />}
              </React.Fragment>
            ))}
          </View>

          {/* === STEP 1: ROLE === */}
          {step === 'role' && (
            <>
              <Text style={styles.title}>{isRTL ? 'مرحباً بك' : 'Welcome'}</Text>
              <Text style={styles.subtitle}>{isRTL ? 'اختر نوع حسابك' : 'Choose your account type'}</Text>

              <TouchableOpacity testID="role-customer" style={[styles.roleCard, form.role === 'customer' && styles.roleCardActive]} onPress={() => setForm({ ...form, role: 'customer' })}>
                <View style={[styles.roleIcon, { backgroundColor: colors.accent + '22', borderColor: colors.accent }]}>
                  <MaterialCommunityIcons name="account" size={28} color={colors.accent} />
                </View>
                <View style={{ flex: 1, marginHorizontal: 14 }}>
                  <Text style={styles.roleTitle}>{isRTL ? 'عميل' : 'Customer'}</Text>
                  <Text style={styles.roleSubtitle}>{isRTL ? 'تسوق من الموردين الموثوقين' : 'Shop from verified vendors'}</Text>
                </View>
                {form.role === 'customer' && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>

              <TouchableOpacity testID="role-vendor" style={[styles.roleCard, form.role === 'vendor' && styles.roleCardActive]} onPress={() => setForm({ ...form, role: 'vendor' })}>
                <View style={[styles.roleIcon, { backgroundColor: colors.primary + '22', borderColor: colors.primary }]}>
                  <MaterialCommunityIcons name="store" size={28} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginHorizontal: 14 }}>
                  <Text style={styles.roleTitle}>{isRTL ? 'بائع / مورد' : 'Vendor / Seller'}</Text>
                  <Text style={styles.roleSubtitle}>{isRTL ? 'اعرض منتجاتك ومتجرك' : 'Sell your products & manage store'}</Text>
                </View>
                {form.role === 'vendor' && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>

              <TouchableOpacity testID="next-step" style={styles.btn} onPress={goNext}>
                <Text style={styles.btnTxt}>{isRTL ? 'متابعة' : 'Continue'}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* === STEP 2: ACCOUNT === */}
          {step === 'account' && (
            <>
              <Text style={styles.title}>{isRTL ? 'بيانات الحساب' : 'Account Info'}</Text>
              <Text style={styles.subtitle}>{isRTL ? 'أدخل معلوماتك الأساسية' : 'Enter your basic info'}</Text>

              <TextInput testID="name-input" value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })}
                style={styles.input} placeholder={isRTL ? 'الاسم الكامل' : 'Full Name'} placeholderTextColor={colors.textMuted} />
              <TextInput testID="email-input" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })}
                keyboardType="email-address" autoCapitalize="none"
                style={styles.input} placeholder={isRTL ? 'البريد الإلكتروني' : 'Email'} placeholderTextColor={colors.textMuted} />
              <TextInput testID="phone-input" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })}
                keyboardType="phone-pad"
                style={styles.input} placeholder={isRTL ? 'رقم الجوال' : 'Phone'} placeholderTextColor={colors.textMuted} />
              <TextInput testID="password-input" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })}
                secureTextEntry style={styles.input} placeholder={isRTL ? 'كلمة المرور (6+ أحرف)' : 'Password (6+ chars)'} placeholderTextColor={colors.textMuted} />

              <View style={[{ flexDirection: 'row', gap: 10 }]}>
                <TextInput value={form.city} onChangeText={(v) => setForm({ ...form, city: v })}
                  style={[styles.input, { flex: 1 }]} placeholder={isRTL ? 'المدينة' : 'City'} placeholderTextColor={colors.textMuted} />
                <TextInput value={form.country} onChangeText={(v) => setForm({ ...form, country: v })}
                  style={[styles.input, { flex: 1 }]} placeholder={isRTL ? 'الدولة' : 'Country'} placeholderTextColor={colors.textMuted} />
              </View>

              <TouchableOpacity testID="next-step" style={styles.btn} onPress={goNext} disabled={loading}>
                <Text style={styles.btnTxt}>{loading ? '...' : (form.role === 'customer' ? (isRTL ? 'إنشاء حسابي' : 'Create Account') : (isRTL ? 'التالي' : 'Next'))}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* === STEP 3: STORE INFO (vendor only) === */}
          {step === 'store' && (
            <>
              <Text style={styles.title}>{isRTL ? 'بيانات المتجر' : 'Store Info'}</Text>
              <Text style={styles.subtitle}>{isRTL ? 'حدّد نوع نشاطك التجاري' : 'Choose your business type'}</Text>

              <Text style={styles.lbl}>{isRTL ? 'نوع النشاط' : 'Business Type'}</Text>
              <View style={styles.typeGrid}>
                {VENDOR_TYPES.map(vt => (
                  <TouchableOpacity key={vt.value} testID={`vtype-${vt.value}`}
                    style={[styles.typeChip, form.vendor_type === vt.value && styles.typeChipActive]}
                    onPress={() => setForm({ ...form, vendor_type: vt.value })}>
                    <MaterialCommunityIcons name={vt.icon as any} size={22} color={form.vendor_type === vt.value ? colors.primaryText : colors.primary} />
                    <Text style={[styles.typeChipTxt, form.vendor_type === vt.value && { color: colors.primaryText }]}>{lang === 'ar' ? vt.label_ar : vt.label_en}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.lbl}>{isRTL ? 'اسم المتجر' : 'Store Name'}</Text>
              <TextInput testID="store-name-input" value={form.store_name} onChangeText={(v) => setForm({ ...form, store_name: v })}
                style={styles.input} placeholder={isRTL ? 'مثال: متجر السعادة' : 'e.g. Happy Store'} placeholderTextColor={colors.textMuted} />
              <TextInput testID="store-name-ar-input" value={form.store_name_ar} onChangeText={(v) => setForm({ ...form, store_name_ar: v })}
                style={styles.input} placeholder={isRTL ? 'اسم المتجر بالعربية (اختياري)' : 'Arabic store name (optional)'} placeholderTextColor={colors.textMuted} />

              <TouchableOpacity testID="next-step" style={styles.btn} onPress={goNext}>
                <Text style={styles.btnTxt}>{isRTL ? 'التالي' : 'Next'}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* === STEP 4: DOCUMENTS (vendor only) === */}
          {step === 'docs' && (
            <>
              <Text style={styles.title}>{isRTL ? 'المستندات الرسمية' : 'Official Documents'}</Text>
              <Text style={styles.subtitle}>{isRTL ? 'يرجى رفع الرخصة التجارية والهوية. سيراجعها الأدمن قبل تفعيل متجرك.' : 'Upload business license and national ID. Admin will review before activation.'}</Text>

              <View style={styles.docCard}>
                <Text style={styles.docLbl}>{isRTL ? 'الرخصة التجارية *' : 'Business License *'}</Text>
                {form.business_license_url ? (
                  <View>
                    <Image source={{ uri: form.business_license_url }} style={styles.docPreview} />
                    <TouchableOpacity onPress={() => pickImage('business_license_url')}>
                      <Text style={styles.changeTxt}>{isRTL ? 'تغيير الصورة' : 'Change image'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity testID="upload-license" style={styles.uploadBtn} onPress={() => pickImage('business_license_url')}>
                    <Ionicons name="cloud-upload" size={24} color={colors.primary} />
                    <Text style={styles.uploadTxt}>{isRTL ? 'اضغط لرفع صورة' : 'Tap to upload image'}</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.docCard}>
                <Text style={styles.docLbl}>{isRTL ? 'البطاقة الشخصية / الهوية الوطنية *' : 'National ID *'}</Text>
                {form.national_id_url ? (
                  <View>
                    <Image source={{ uri: form.national_id_url }} style={styles.docPreview} />
                    <TouchableOpacity onPress={() => pickImage('national_id_url')}>
                      <Text style={styles.changeTxt}>{isRTL ? 'تغيير الصورة' : 'Change image'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity testID="upload-id" style={styles.uploadBtn} onPress={() => pickImage('national_id_url')}>
                    <Ionicons name="cloud-upload" size={24} color={colors.primary} />
                    <Text style={styles.uploadTxt}>{isRTL ? 'اضغط لرفع صورة' : 'Tap to upload image'}</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle" size={18} color={colors.accent} />
                <Text style={styles.infoTxt}>{isRTL ? 'بعد إرسال طلبك سيقوم فريق الإدارة بالمراجعة خلال 24-48 ساعة.' : 'Admin will review your application within 24-48 hours.'}</Text>
              </View>

              <TouchableOpacity testID="submit-vendor" style={styles.btn} onPress={submit} disabled={loading}>
                <Text style={styles.btnTxt}>{loading ? '...' : (isRTL ? 'إرسال للمراجعة' : 'Submit for Review')}</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity testID="go-login" onPress={() => router.replace('/auth/login')} style={{ marginTop: space.lg, alignItems: 'center' }}>
            <Text style={{ color: colors.textDim }}>{isRTL ? 'لديك حساب؟' : 'Have an account?'} <Text style={{ color: colors.primary, fontWeight: '800' }}>{isRTL ? 'تسجيل دخول' : 'Login'}</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: space.lg },
  subtitle: { color: colors.textDim, fontSize: 13, marginTop: 6, marginBottom: space.lg, fontWeight: '600' },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 10, borderWidth: 1, borderColor: colors.border, fontSize: 14 },
  lbl: { color: colors.text, fontSize: 13, marginTop: 12, marginBottom: 8, fontWeight: '800' },
  btn: { backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, alignItems: 'center', marginTop: space.lg },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
  steps: { alignItems: 'center', marginTop: space.md, marginBottom: 4, gap: 4 },
  stepDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepDotDone: { backgroundColor: colors.primary + '88', borderColor: colors.primary },
  stepDotTxt: { color: colors.text, fontWeight: '900', fontSize: 12 },
  stepLine: { width: 20, height: 2, backgroundColor: colors.border },
  roleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 16, borderRadius: radius.md, marginBottom: 12, borderWidth: 2, borderColor: colors.border },
  roleCardActive: { borderColor: colors.primary, backgroundColor: colors.primary + '11' },
  roleIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  roleTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  roleSubtitle: { color: colors.textDim, fontSize: 12, marginTop: 3, fontWeight: '600' },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.card, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },
  docCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  docLbl: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 10 },
  docPreview: { width: '100%', height: 150, borderRadius: 10, backgroundColor: colors.bg },
  changeTxt: { color: colors.primary, marginTop: 8, fontWeight: '700', textAlign: 'center' },
  uploadBtn: { backgroundColor: colors.bg, paddingVertical: 28, borderRadius: 10, alignItems: 'center', gap: 8, borderWidth: 2, borderColor: colors.primary + '44', borderStyle: 'dashed' },
  uploadTxt: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  infoBox: { flexDirection: 'row', gap: 8, backgroundColor: colors.accent + '15', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.accent + '44', marginTop: 8 },
  infoTxt: { color: colors.text, fontSize: 12, flex: 1, lineHeight: 17 },
});
