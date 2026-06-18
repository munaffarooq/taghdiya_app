import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const TIER_META: any = {
  starter: { icon: 'rocket-launch', color: '#7BBED8', popular: false },
  growth: { icon: 'trending-up', color: '#E8B86C', popular: false },
  premium: { icon: 'crown', color: '#9FE870', popular: true },
  enterprise: { icon: 'office-building', color: '#D87BC7', popular: false },
};

export default function VendorPlans() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, token } = useAuth();
  const [plans, setPlans] = useState<any[]>([]);
  const [myPlans, setMyPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  // Payment modal state
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cod'>('card');
  const [card, setCard] = useState({ holder: '', number: '', exp: '', cvv: '' });

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/vendor-plans`);
      setPlans(await r.json());
      if (token) {
        const r2 = await fetch(`${API}/api/vendor-plans/my`, { headers: { Authorization: `Bearer ${token}` } });
        if (r2.ok) setMyPlans(await r2.json());
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [token]);

  // Detect card brand from first digit (simplified)
  const detectBrand = (num: string) => {
    const n = (num || '').replace(/\s/g, '');
    if (n.startsWith('4')) return 'Visa';
    if (n.startsWith('5')) return 'Mastercard';
    if (n.startsWith('3')) return 'Amex';
    if (n.startsWith('6')) return 'Discover';
    return 'Card';
  };

  const openPayment = (planId: string) => {
    if (!token) { router.push('/auth/login'); return; }
    const plan = plans.find(p => p.id === planId);
    if (!plan) return;
    setSelectedPlan(plan);
    setPaymentMethod('card');
    setCard({ holder: user?.full_name || '', number: '', exp: '', cvv: '' });
    setPaymentOpen(true);
  };

  const confirmPayment = async () => {
    if (!selectedPlan) return;
    // Validate card if payment method is card
    if (paymentMethod === 'card') {
      const num = card.number.replace(/\s/g, '');
      if (!card.holder.trim()) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'الرجاء إدخال اسم حامل البطاقة' : 'Cardholder name required'); return; }
      if (num.length < 13 || num.length > 19 || !/^\d+$/.test(num)) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'رقم البطاقة غير صحيح' : 'Invalid card number'); return; }
      if (!/^\d{2}\/\d{2}$/.test(card.exp)) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'تاريخ الانتهاء MM/YY' : 'Expiry must be MM/YY'); return; }
      if (!/^\d{3,4}$/.test(card.cvv)) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'CVV غير صحيح' : 'Invalid CVV'); return; }
    }
    setSubscribing(selectedPlan.id);
    try {
      const num = card.number.replace(/\s/g, '');
      const body: any = {
        plan_id: selectedPlan.id,
        payment_method: paymentMethod,
      };
      if (paymentMethod === 'card') {
        body.cardholder_name = card.holder.trim();
        body.card_last4 = num.slice(-4);
        body.card_brand = detectBrand(num);
        body.card_exp = card.exp;
      }
      const r = await fetch(`${API}/api/vendor-plans/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      if (r.ok) {
        setPaymentOpen(false);
        Alert.alert(
          lang === 'ar' ? '✅ تم الاشتراك بنجاح' : '✅ Subscribed Successfully',
          lang === 'ar' ? 'تم تفعيل خطتك. يمكنك الآن إضافة المنتجات. (سيتم إخطار الأدمن للمراجعة)' : 'Plan activated. You can now add products. (Admin has been notified for review)',
          [{ text: lang === 'ar' ? 'إضافة منتج' : 'Add Product', onPress: () => router.replace('/vendor-dashboard') },
           { text: lang === 'ar' ? 'حسناً' : 'OK' }]
        );
        load();
      } else {
        const err = await r.json();
        Alert.alert(lang === 'ar' ? 'خطأ في الدفع' : 'Payment Error', err.detail || 'Failed');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Network error');
    }
    setSubscribing(null);
  };

  const formatCardNumber = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 19);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };
  const formatExp = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    if (d.length <= 2) return d;
    return `${d.slice(0, 2)}/${d.slice(2)}`;
  };

  const activeSub = myPlans.find(p => p.status === 'active');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.topbar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('vendorPlans')}</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.heroBox}>
          <MaterialCommunityIcons name="storefront-plus" size={36} color={colors.primary} />
          <Text style={[styles.heroTitle, isRTL && { textAlign: 'right' }]}>{t('vendorPlansSub')}</Text>
        </View>

        {activeSub && (
          <View style={styles.currentCard}>
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }]}>
              <MaterialCommunityIcons name="check-decagram" size={20} color={colors.primary} />
              <Text style={styles.currentTitle}>{t('currentPlan')}: {lang === 'ar' ? activeSub.plan_name_ar : activeSub.plan_name}</Text>
            </View>
            <Text style={styles.currentMeta}>{t('planExpires')}: {new Date(activeSub.expires_at).toLocaleDateString()}</Text>
          </View>
        )}

        {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
          plans.map(p => {
            const meta = TIER_META[p.tier] || TIER_META.starter;
            const freqLabel = p.frequency === 'daily' ? t('perDay') :
                              p.frequency === 'weekly' ? t('perWeek') :
                              p.frequency === 'monthly' ? t('perMonth') : t('perYear');
            return (
              <View key={p.id} style={[styles.planCard, meta.popular && styles.popularCard]}>
                {meta.popular && <View style={styles.popularTag}><Text style={styles.popularTxt}>{t('mostPopular')}</Text></View>}
                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10, marginBottom: 8 }]}>
                  <View style={[styles.tierIcon, { backgroundColor: meta.color + '22', borderColor: meta.color + '55' }]}>
                    <MaterialCommunityIcons name={meta.icon} size={22} color={meta.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.planName, isRTL && { textAlign: 'right' }]}>{lang === 'ar' ? p.name_ar : p.name}</Text>
                    <Text style={[styles.planDesc, isRTL && { textAlign: 'right' }]}>{lang === 'ar' ? p.description_ar : p.description}</Text>
                  </View>
                </View>
                <View style={[styles.priceRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.price}>${p.price}</Text>
                  <Text style={styles.freq}>{freqLabel}</Text>
                </View>
                <View style={styles.features}>
                  {(lang === 'ar' ? p.features_ar : p.features).map((f: string, i: number) => (
                    <View key={i} style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }]}>
                      <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                      <Text style={[styles.feature, isRTL && { textAlign: 'right' }]}>{f}</Text>
                    </View>
                  ))}
                </View>
                <TouchableOpacity testID={`subscribe-${p.tier}`} style={[styles.subBtn, meta.popular && { backgroundColor: colors.primary }]}
                  disabled={subscribing === p.id}
                  onPress={() => openPayment(p.id)}>
                  <Text style={[styles.subBtnTxt, meta.popular && { color: colors.primaryText }]}>
                    {subscribing === p.id ? '...' : activeSub ? t('upgrade') : t('subscribeNow')}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        }
      </ScrollView>

      {/* === Payment Modal === */}
      <Modal visible={paymentOpen} animationType="slide" transparent onRequestClose={() => setPaymentOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <View style={styles.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }]}>
                <Text style={styles.modalTitle}>{lang === 'ar' ? '💳 الدفع والاشتراك' : '💳 Payment & Subscribe'}</Text>
                <TouchableOpacity onPress={() => setPaymentOpen(false)} style={styles.closeBtn} testID="close-payment">
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              {selectedPlan && (
                <View style={styles.planSummary}>
                  <Text style={styles.summaryName}>{lang === 'ar' ? selectedPlan.name_ar : selectedPlan.name}</Text>
                  <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'baseline', gap: 4, marginTop: 6 }]}>
                    <Text style={styles.summaryPrice}>${selectedPlan.price}</Text>
                    <Text style={styles.summaryFreq}>/{selectedPlan.frequency}</Text>
                  </View>
                </View>
              )}

              <Text style={styles.modalSection}>{lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</Text>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginBottom: 14 }]}>
                <TouchableOpacity testID="pm-card" style={[styles.pmBtn, paymentMethod === 'card' && styles.pmBtnActive]} onPress={() => setPaymentMethod('card')}>
                  <Ionicons name="card" size={18} color={paymentMethod === 'card' ? colors.primaryText : colors.text} />
                  <Text style={[styles.pmTxt, paymentMethod === 'card' && { color: colors.primaryText }]}>{lang === 'ar' ? 'بطاقة بنكية' : 'Credit/Debit Card'}</Text>
                </TouchableOpacity>
                <TouchableOpacity testID="pm-cod" style={[styles.pmBtn, paymentMethod === 'cod' && styles.pmBtnActive]} onPress={() => setPaymentMethod('cod')}>
                  <Ionicons name="cash" size={18} color={paymentMethod === 'cod' ? colors.primaryText : colors.text} />
                  <Text style={[styles.pmTxt, paymentMethod === 'cod' && { color: colors.primaryText }]}>{lang === 'ar' ? 'تحصيل / تحويل' : 'Cash / Transfer'}</Text>
                </TouchableOpacity>
              </View>

              {paymentMethod === 'card' && (
                <View>
                  <Text style={styles.lbl}>{lang === 'ar' ? 'اسم حامل البطاقة' : 'Cardholder Name'}</Text>
                  <TextInput
                    testID="card-holder"
                    placeholder={lang === 'ar' ? 'الاسم كما يظهر على البطاقة' : 'Name on card'}
                    placeholderTextColor={colors.textMuted}
                    value={card.holder}
                    onChangeText={(v) => setCard({ ...card, holder: v })}
                    style={styles.input}
                    autoCapitalize="words"
                  />

                  <Text style={styles.lbl}>{lang === 'ar' ? 'رقم البطاقة' : 'Card Number'}</Text>
                  <TextInput
                    testID="card-number"
                    placeholder="1234 5678 9012 3456"
                    placeholderTextColor={colors.textMuted}
                    value={card.number}
                    onChangeText={(v) => setCard({ ...card, number: formatCardNumber(v) })}
                    keyboardType="number-pad"
                    style={styles.input}
                    maxLength={23}
                  />

                  <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lbl}>{lang === 'ar' ? 'انتهاء (MM/YY)' : 'Expiry (MM/YY)'}</Text>
                      <TextInput
                        testID="card-exp"
                        placeholder="12/27"
                        placeholderTextColor={colors.textMuted}
                        value={card.exp}
                        onChangeText={(v) => setCard({ ...card, exp: formatExp(v) })}
                        keyboardType="number-pad"
                        maxLength={5}
                        style={styles.input}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lbl}>CVV</Text>
                      <TextInput
                        testID="card-cvv"
                        placeholder="123"
                        placeholderTextColor={colors.textMuted}
                        value={card.cvv}
                        onChangeText={(v) => setCard({ ...card, cvv: v.replace(/\D/g, '').slice(0, 4) })}
                        keyboardType="number-pad"
                        maxLength={4}
                        secureTextEntry
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <View style={[styles.secureNote, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="lock-closed" size={12} color={colors.primary} />
                    <Text style={styles.secureTxt}>{lang === 'ar' ? 'لن نقوم بحفظ كامل رقم البطاقة. آخر 4 أرقام فقط.' : 'We never store the full card number. Only the last 4 digits.'}</Text>
                  </View>
                </View>
              )}

              {paymentMethod === 'cod' && (
                <View style={styles.codBox}>
                  <Ionicons name="information-circle" size={16} color={colors.accent} />
                  <Text style={styles.codTxt}>{lang === 'ar' ? 'سيتم تأكيد الدفع يدوياً من الأدمن. قد يستغرق التفعيل بعض الوقت.' : 'Payment will be confirmed manually by admin. Activation may take some time.'}</Text>
                </View>
              )}

              <TouchableOpacity testID="confirm-payment" style={styles.payBtn} onPress={confirmPayment} disabled={!!subscribing}>
                {subscribing ? <ActivityIndicator color={colors.primaryText} /> : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color={colors.primaryText} />
                    <Text style={styles.payBtnTxt}>{lang === 'ar' ? `ادفع $${selectedPlan?.price || ''} واشترك` : `Pay $${selectedPlan?.price || ''} & Subscribe`}</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topbar: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  heroBox: { padding: space.lg, alignItems: 'center', gap: 8 },
  heroTitle: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  currentCard: { marginHorizontal: space.lg, padding: space.md, backgroundColor: colors.primary + '15', borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary + '55', marginBottom: space.md },
  currentTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  currentMeta: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  planCard: { marginHorizontal: space.lg, marginBottom: space.md, padding: space.md, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, position: 'relative' },
  popularCard: { borderColor: colors.primary, borderWidth: 2 },
  popularTag: { position: 'absolute', top: -10, right: 16, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  popularTxt: { color: colors.bg, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  tierIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  planName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  planDesc: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  priceRow: { alignItems: 'baseline', gap: 4, marginVertical: 8 },
  price: { color: colors.primary, fontSize: 28, fontWeight: '900' },
  freq: { color: colors.textDim, fontSize: 13 },
  features: { gap: 6, marginTop: 6, marginBottom: 12 },
  feature: { color: colors.text, fontSize: 12 },
  subBtn: { backgroundColor: colors.cardHi, padding: 12, borderRadius: radius.md, alignItems: 'center' },
  subBtnTxt: { color: colors.text, fontWeight: '800', fontSize: 14 },
  // Payment modal
  modalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.lg, maxHeight: '92%', borderTopWidth: 1, borderColor: colors.border },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  closeBtn: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  modalSection: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6, marginBottom: 8 },
  planSummary: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary + '55', marginBottom: 14 },
  summaryName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  summaryPrice: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  summaryFreq: { color: colors.textDim, fontSize: 12 },
  pmBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.card, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  pmBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pmTxt: { color: colors.text, fontSize: 12, fontWeight: '800' },
  lbl: { color: colors.textDim, fontSize: 11, marginBottom: 4, marginTop: 6, fontWeight: '700' },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 14, borderWidth: 1, borderColor: colors.border },
  secureNote: { alignItems: 'center', gap: 6, marginTop: 12, padding: 10, backgroundColor: colors.primary + '10', borderRadius: radius.md },
  secureTxt: { color: colors.primary, fontSize: 10, fontWeight: '700', flex: 1 },
  codBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, backgroundColor: colors.accent + '15', borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent + '44' },
  codTxt: { color: colors.text, fontSize: 12, flex: 1, lineHeight: 17 },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: 18 },
  payBtnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
});
