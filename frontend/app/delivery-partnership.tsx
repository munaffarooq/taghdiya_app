import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { colors, radius, space } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function DeliveryPartnership() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const [form, setForm] = useState({
    company_name: '', contact_person: '', email: '', phone: '',
    country: '', city: '', fleet_size: '5', coverage_areas: '', message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!form.company_name || !form.email || !form.phone || !form.country) {
      Alert.alert('!', lang === 'ar' ? 'املأ الحقول المطلوبة' : 'Fill required fields'); return;
    }
    setSubmitting(true);
    try {
      const r = await fetch(`${API}/api/delivery/partner-apply`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, fleet_size: parseInt(form.fleet_size) || 1 })
      });
      if (r.ok) setDone(true);
      else { const err = await r.json(); Alert.alert('Error', err.detail || 'Failed'); }
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSubmitting(false);
  };

  if (done) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: space.lg, gap: 16 }}>
      <View style={{ alignItems: 'center', gap: 16 }}>
        <View style={styles.successIcon}>
          <MaterialCommunityIcons name="handshake" size={48} color={colors.bg} />
        </View>
        <Text style={styles.successTitle}>{lang === 'ar' ? 'تم استلام طلبكم!' : 'Application Received!'}</Text>
        <Text style={styles.successSub}>{lang === 'ar' ? 'سيتواصل معكم فريق الشراكات خلال 48 ساعة لمناقشة تفاصيل التعاون.' : 'Our partnership team will contact you within 48 hours.'}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => router.replace('/')}>
          <Text style={styles.btnTxt}>{lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{lang === 'ar' ? 'شراكة التوصيل' : 'Delivery Partnership'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, gap: 12, paddingBottom: 80 }}>
        <View style={styles.heroBox}>
          <MaterialCommunityIcons name="truck-delivery" size={42} color={colors.primary} />
          <Text style={styles.heroTitle}>{lang === 'ar' ? 'شارك في تطوير منصة الطيّب' : 'Partner with Tayyib Platform'}</Text>
          <Text style={styles.heroSub}>{lang === 'ar' ? 'شركات التوصيل، ابدأوا رحلة شراكة مربحة معنا. توصّل طلبات منصتنا في منطقتكم واستفيدوا من قاعدة عملائنا المتنامية.' : 'Delivery companies — start a profitable partnership. Deliver our platform orders in your region and benefit from our growing customer base.'}</Text>
        </View>

        <View style={styles.benefits}>
          <Text style={styles.benefitsTitle}>{lang === 'ar' ? 'ماذا نقدّم' : 'What We Offer'}</Text>
          <Benefit icon="cash-multiple" txt={lang === 'ar' ? 'عمولة منافسة 75-85% لكل توصيل' : 'Competitive 75-85% commission per delivery'} />
          <Benefit icon="chart-line" txt={lang === 'ar' ? 'حجم طلبات متنامي شهرياً' : 'Growing monthly order volume'} />
          <Benefit icon="map-marker-multiple" txt={lang === 'ar' ? 'حرية اختيار مناطق التغطية' : 'Choose your coverage areas'} />
          <Benefit icon="cellphone-link" txt={lang === 'ar' ? 'تكامل API مع نظامكم' : 'API integration with your system'} />
          <Benefit icon="headphones" txt={lang === 'ar' ? 'دعم مخصص 24/7' : 'Dedicated 24/7 support'} />
        </View>

        <Text style={styles.formTitle}>{lang === 'ar' ? 'قدّم طلب الشراكة' : 'Apply for Partnership'}</Text>

        <FormField label={lang === 'ar' ? 'اسم الشركة *' : 'Company Name *'} value={form.company_name} onChange={(v) => setForm({ ...form, company_name: v })} testID="f-company" />
        <FormField label={lang === 'ar' ? 'الشخص المسؤول *' : 'Contact Person *'} value={form.contact_person} onChange={(v) => setForm({ ...form, contact_person: v })} testID="f-person" />
        <FormField label={lang === 'ar' ? 'البريد *' : 'Email *'} value={form.email} onChange={(v) => setForm({ ...form, email: v })} kb="email-address" testID="f-email" />
        <FormField label={lang === 'ar' ? 'الهاتف *' : 'Phone *'} value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} kb="phone-pad" testID="f-phone" />
        <FormField label={lang === 'ar' ? 'البلد *' : 'Country *'} value={form.country} onChange={(v) => setForm({ ...form, country: v })} testID="f-country" />
        <FormField label={lang === 'ar' ? 'المدينة' : 'City'} value={form.city} onChange={(v) => setForm({ ...form, city: v })} testID="f-city" />
        <FormField label={lang === 'ar' ? 'عدد المركبات' : 'Fleet Size'} value={form.fleet_size} onChange={(v) => setForm({ ...form, fleet_size: v })} kb="numeric" testID="f-fleet" />
        <FormField label={lang === 'ar' ? 'مناطق التغطية' : 'Coverage Areas'} value={form.coverage_areas} onChange={(v) => setForm({ ...form, coverage_areas: v })} testID="f-coverage" />
        <FormField label={lang === 'ar' ? 'رسالة (اختياري)' : 'Message (optional)'} value={form.message} onChange={(v) => setForm({ ...form, message: v })} multi testID="f-message" />

        <TouchableOpacity testID="submit-partnership" style={styles.btn} onPress={submit} disabled={submitting}>
          <MaterialCommunityIcons name="handshake" size={18} color={colors.primaryText} />
          <Text style={styles.btnTxt}>{submitting ? '...' : (lang === 'ar' ? 'إرسال طلب الشراكة' : 'Submit Application')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const Benefit = ({ icon, txt }: any) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }]}>
    <MaterialCommunityIcons name={icon} size={18} color={colors.primary} />
    <Text style={{ color: colors.text, fontSize: 13, flex: 1 }}>{txt}</Text>
  </View>
);

const FormField = ({ label, value, onChange, kb, multi, testID }: any) => (
  <View style={{ gap: 4 }}>
    <Text style={styles.lbl}>{label}</Text>
    <TextInput testID={testID} style={[styles.input, multi && { minHeight: 80 }]} value={value} onChangeText={onChange} keyboardType={kb || 'default'} multiline={multi} placeholderTextColor={colors.textMuted} />
  </View>
);

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderColor: colors.border },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  heroBox: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary + '55' },
  heroTitle: { color: colors.text, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  heroSub: { color: colors.textDim, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  benefits: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  benefitsTitle: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  formTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: space.sm },
  lbl: { color: colors.textDim, fontSize: 12 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 14 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: 10 },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  successIcon: { width: 88, height: 88, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  successTitle: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  successSub: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
