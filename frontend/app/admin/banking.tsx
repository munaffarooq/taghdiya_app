// =====================================================================
// ADMIN BANKING & PAYMENT GATEWAY SETTINGS PAGE
// =====================================================================
// This screen lets the platform owner configure:
//   • Bank account where platform revenue is deposited
//   • Payment gateway credentials (Stripe, PayPal, regional MENA gateways)
//
// IMPORTANT: The actual KEYS must be obtained from the respective providers:
//   - Stripe: https://dashboard.stripe.com/apikeys
//   - PayPal: https://developer.paypal.com
//   - PayFort/Mada/HyperPay: Apply via your local bank
//
// Keys are stored in MongoDB collection `platform_settings` and are
// masked when fetched via GET /api/admin/banking. They are pushed via
// PUT /api/admin/banking by admins only.
//
// The placeholder fields below MUST stay in place so the platform owner
// can fill them when going live with real payments.
// =====================================================================
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useAuthGuard } from '../../src/useAuthGuard';
import { colors, radius, space } from '../../src/theme';

export default function AdminBanking() {
  const router = useRouter();
  const { lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard({ roles: ['admin'] });
  const [s, setS] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!guard.ready || !user || user.role !== 'admin') return;
    api('/admin/banking').then(setS).catch(() => {}).finally(() => setLoading(false));
  }, [guard.ready, user]);

  const save = async () => {
    setSaving(true);
    try {
      await api('/admin/banking', { method: 'PUT', body: s });
      Alert.alert(lang === 'ar' ? 'تم الحفظ' : 'Saved', lang === 'ar' ? 'تم تحديث إعدادات المدفوعات' : 'Payment settings updated');
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSaving(false);
  };

  if (loading || !s) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primary} />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{lang === 'ar' ? 'البنك والمدفوعات' : 'Bank & Payments'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: 14, paddingBottom: 80 }}>
        <View style={styles.warn}>
          <MaterialCommunityIcons name="shield-lock" size={20} color={colors.accent} />
          <Text style={styles.warnTxt}>{lang === 'ar' ? 'هذه المعلومات حساسة. لا تشاركها مع أي طرف ثالث. تُخفى المفاتيح السرية عند العرض.' : 'Sensitive info. Do not share. Secret keys are masked when displayed.'}</Text>
        </View>

        {/* ====== BANK ACCOUNT (where platform revenue is deposited) ====== */}
        <Section icon="bank" title={lang === 'ar' ? 'الحساب البنكي للمنصة' : 'Platform Bank Account'} desc={lang === 'ar' ? 'هنا تُودع أرباح المنصة من العمولات والاشتراكات والإعلانات' : 'Where commissions, subscriptions and ads revenue is deposited'} />
        <Field label={lang === 'ar' ? 'اسم البنك' : 'Bank Name'} value={s.bank_name} onChange={(v: string) => setS({ ...s, bank_name: v })} testID="f-bank-name" />
        <Field label={lang === 'ar' ? 'اسم صاحب الحساب' : 'Account Holder Name'} value={s.account_holder_name} onChange={(v: string) => setS({ ...s, account_holder_name: v })} testID="f-bank-holder" />
        <Field label="IBAN" value={s.iban} onChange={(v: string) => setS({ ...s, iban: v })} testID="f-iban" />
        <Field label="SWIFT / BIC" value={s.swift_bic} onChange={(v: string) => setS({ ...s, swift_bic: v })} testID="f-swift" />
        <Field label={lang === 'ar' ? 'رقم الحساب' : 'Account Number'} value={s.account_number} onChange={(v: string) => setS({ ...s, account_number: v })} testID="f-account" />
        <Field label={lang === 'ar' ? 'Routing Number (US)' : 'Routing Number (US)'} value={s.routing_number} onChange={(v: string) => setS({ ...s, routing_number: v })} testID="f-routing" />
        <Field label={lang === 'ar' ? 'بريد PayPal' : 'PayPal Email'} value={s.paypal_email} onChange={(v: string) => setS({ ...s, paypal_email: v })} testID="f-paypal-email" />

        {/* ====== STRIPE ====== */}
        <Section icon="credit-card" title="Stripe" desc={lang === 'ar' ? 'احصل على المفاتيح من dashboard.stripe.com/apikeys' : 'Get keys from dashboard.stripe.com/apikeys'} />
        <Field label="Publishable Key (pk_live_...)" value={s.stripe_publishable_key} onChange={(v: string) => setS({ ...s, stripe_publishable_key: v })} testID="f-stripe-pub" />
        <Field label="Secret Key (sk_live_...)" value={s.stripe_secret_key} onChange={(v: string) => setS({ ...s, stripe_secret_key: v })} secure testID="f-stripe-secret" />
        <Field label="Webhook Secret (whsec_...)" value={s.stripe_webhook_secret} onChange={(v: string) => setS({ ...s, stripe_webhook_secret: v })} secure testID="f-stripe-webhook" />

        {/* ====== PAYPAL ====== */}
        <Section icon="web" title="PayPal" desc={lang === 'ar' ? 'developer.paypal.com → My Apps' : 'developer.paypal.com → My Apps'} />
        <Field label="Client ID" value={s.paypal_client_id} onChange={(v: string) => setS({ ...s, paypal_client_id: v })} testID="f-pp-client" />
        <Field label="Client Secret" value={s.paypal_client_secret} onChange={(v: string) => setS({ ...s, paypal_client_secret: v })} secure testID="f-pp-secret" />

        {/* ====== LOCAL MENA GATEWAYS ====== */}
        <Section icon="earth" title={lang === 'ar' ? 'بوابات الدفع المحلية (الشرق الأوسط)' : 'Local Gateways (MENA)'} desc={lang === 'ar' ? 'لقبول مدى وبطاقات محلية' : 'For Mada and local cards'} />
        <Field label="Mada Merchant ID" value={s.mada_merchant_id} onChange={(v: string) => setS({ ...s, mada_merchant_id: v })} testID="f-mada" />
        <Field label="PayFort Access Code" value={s.payfort_access_code} onChange={(v: string) => setS({ ...s, payfort_access_code: v })} secure testID="f-payfort-access" />
        <Field label="PayFort Merchant ID" value={s.payfort_merchant_id} onChange={(v: string) => setS({ ...s, payfort_merchant_id: v })} testID="f-payfort-merchant" />
        <Field label="HyperPay Entity ID" value={s.hyperpay_entity_id} onChange={(v: string) => setS({ ...s, hyperpay_entity_id: v })} testID="f-hyperpay" />

        <TouchableOpacity testID="save-banking" style={styles.saveBtn} onPress={save} disabled={saving}>
          <Text style={styles.saveTxt}>{saving ? '...' : (lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const Section = ({ icon, title, desc }: any) => (
  <View style={styles.section}>
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
      <Text style={styles.sectionT}>{title}</Text>
    </View>
    <Text style={styles.sectionD}>{desc}</Text>
  </View>
);

const Field = ({ label, value, onChange, secure, testID }: any) => (
  <View>
    <Text style={styles.fLbl}>{label}</Text>
    <TextInput testID={testID} style={styles.input} value={value || ''} onChangeText={onChange} secureTextEntry={secure} placeholderTextColor={colors.textMuted} autoCapitalize="none" />
  </View>
);

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderColor: colors.border },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  warn: { backgroundColor: colors.accent + '15', padding: 12, borderRadius: radius.md, flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.accent + '55' },
  warnTxt: { color: colors.text, fontSize: 11, flex: 1, lineHeight: 16 },
  section: { marginTop: 6, marginBottom: 4 },
  sectionT: { color: colors.text, fontSize: 15, fontWeight: '800' },
  sectionD: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  fLbl: { color: colors.textDim, fontSize: 11, marginBottom: 4, marginTop: 4 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 13 },
  saveBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center', marginTop: 16 },
  saveTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
});
