import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useCart } from '../src/cart';
import { colors, radius, space } from '../src/theme';

export default function Cart() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const { items, total, remove, clear } = useCart();
  const [pay, setPay] = useState<'online' | 'cod'>('cod');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Credit card fields (for online payment)
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // Auto-format helpers
  const fmtCard = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
  const fmtExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };
  const fmtCvc = (v: string) => v.replace(/\D/g, '').slice(0, 4);

  // Detect card brand from first digit
  const cardBrand = (() => {
    const n = cardNumber.replace(/\s/g, '');
    if (n.startsWith('4')) return { name: 'Visa', icon: 'credit-card' };
    if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return { name: 'Mastercard', icon: 'credit-card' };
    if (/^3[47]/.test(n)) return { name: 'Amex', icon: 'credit-card' };
    if (/^6(?:011|5)/.test(n)) return { name: 'Discover', icon: 'credit-card' };
    return null;
  })();

  const validateCard = () => {
    if (pay !== 'online') return true;
    const n = cardNumber.replace(/\s/g, '');
    if (n.length < 13) { Alert.alert('!', isRTL ? 'رقم البطاقة غير صحيح' : 'Invalid card number'); return false; }
    if (!cardName.trim()) { Alert.alert('!', isRTL ? 'أدخل اسم حامل البطاقة' : 'Cardholder name required'); return false; }
    if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) { Alert.alert('!', isRTL ? 'تاريخ انتهاء غير صحيح (MM/YY)' : 'Invalid expiry (MM/YY)'); return false; }
    const [mm, yy] = cardExpiry.split('/').map(Number);
    if (mm < 1 || mm > 12) { Alert.alert('!', isRTL ? 'الشهر يجب أن يكون 01-12' : 'Month must be 01-12'); return false; }
    const now = new Date(); const yr = now.getFullYear() % 100; const mn = now.getMonth() + 1;
    if (yy < yr || (yy === yr && mm < mn)) { Alert.alert('!', isRTL ? 'البطاقة منتهية الصلاحية' : 'Card expired'); return false; }
    if (cardCvc.length < 3) { Alert.alert('!', isRTL ? 'رمز CVC غير صحيح' : 'Invalid CVC'); return false; }
    return true;
  };

  const submit = async () => {
    if (!user) { router.push('/auth/login'); return; }
    if (!address || !phone) { Alert.alert('!', 'Address & phone required'); return; }
    if (items.length === 0) return;
    if (!validateCard()) return;
    setSubmitting(true);
    try {
      const payload: any = {
        items: items.map((i: any) => ({ product_id: i.product_id, quantity: i.quantity, is_wholesale: i.is_wholesale })),
        payment_method: pay, delivery_address: address, phone, notes, city, country
      };
      // Attach card info (in production: tokenize via Stripe.js, never send raw)
      if (pay === 'online') {
        payload.card = {
          last4: cardNumber.replace(/\s/g, '').slice(-4),
          brand: cardBrand?.name || 'Card',
          expiry: cardExpiry,
          holder: cardName,
        };
      }
      const d = await api('/orders', { method: 'POST', body: payload });
      if (pay === 'online' && d.checkout_url) {
        if (Platform.OS === 'web') window.location.href = d.checkout_url;
        else Linking.openURL(d.checkout_url);
      } else {
        Alert.alert('✓', `Order placed #${d.order.id.slice(0, 8)}`);
        clear(); router.replace('/');
      }
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSubmitting(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('yourCart')}</Text><View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        {items.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <Ionicons name="bag-outline" size={64} color={colors.textMuted} />
            <Text style={{ color: colors.textDim, marginTop: 12 }}>{t('emptyCart')}</Text>
          </View>
        ) : (
          <>
            {items.map((it: any, idx: number) => (
              <View key={idx} testID={`cart-item-${idx}`} style={[styles.item, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.iName}>{lang === 'ar' && it.name_ar ? it.name_ar : it.name}</Text>
                  <Text style={styles.iMeta}>{it.is_wholesale ? t('wholesale') : t('retail')} × {it.quantity} = ${(it.price * it.quantity).toFixed(2)}</Text>
                </View>
                <TouchableOpacity testID={`remove-${idx}`} onPress={() => remove(it.product_id, it.is_wholesale)}>
                  <Ionicons name="trash" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))}

            <Text style={styles.section}>{t('paymentMethod')}</Text>
            <View style={[styles.payRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity testID="pay-cod" style={[styles.payBtn, pay === 'cod' && styles.payActive]} onPress={() => setPay('cod')}>
                <Ionicons name="cash" size={22} color={pay === 'cod' ? colors.primaryText : colors.text} />
                <Text style={[styles.payTxt, pay === 'cod' && { color: colors.primaryText }]}>{t('cashOnDelivery')}</Text>
                <Text style={[styles.paySub, pay === 'cod' && { color: colors.primaryText }]}>{isRTL ? 'ادفع عند الاستلام' : 'Pay on delivery'}</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="pay-online" style={[styles.payBtn, pay === 'online' && styles.payActive]} onPress={() => setPay('online')}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                  <Ionicons name="card" size={22} color={pay === 'online' ? colors.primaryText : colors.text} />
                  <MaterialCommunityIcons name="credit-card-multiple" size={16} color={pay === 'online' ? colors.primaryText : colors.accent} />
                </View>
                <Text style={[styles.payTxt, pay === 'online' && { color: colors.primaryText }]}>{isRTL ? 'بطاقة ائتمان' : 'Credit Card'}</Text>
                <Text style={[styles.paySub, pay === 'online' && { color: colors.primaryText }]}>{isRTL ? 'فيزا/ماستركارد - آمن' : 'Visa/Mastercard — Secure'}</Text>
              </TouchableOpacity>
            </View>
            {pay === 'online' && (
              <>
                <View style={styles.stripeNote} testID="stripe-info">
                  <Ionicons name="lock-closed" size={12} color={colors.primary} />
                  <Text style={styles.stripeNoteTxt}>{isRTL ? 'دفع مشفّر عبر Stripe — يقبل جميع البطاقات' : 'Encrypted payment via Stripe — all cards accepted'}</Text>
                </View>

                {/* Card preview */}
                <View style={styles.cardPreview}>
                  <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                    <MaterialCommunityIcons name="contactless-payment" size={26} color="#FFD700" />
                    <Text style={styles.brandTxt}>{cardBrand?.name || (isRTL ? 'بطاقة' : 'CARD')}</Text>
                  </View>
                  <Text style={styles.cardNumTxt}>{cardNumber || '•••• •••• •••• ••••'}</Text>
                  <View style={[{ flexDirection: 'row', justifyContent: 'space-between' }]}>
                    <View>
                      <Text style={styles.cardLbl}>{isRTL ? 'حامل البطاقة' : 'CARDHOLDER'}</Text>
                      <Text style={styles.cardValTxt}>{(cardName || (isRTL ? 'الاسم الكامل' : 'YOUR NAME')).toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text style={styles.cardLbl}>{isRTL ? 'انتهاء الصلاحية' : 'EXPIRES'}</Text>
                      <Text style={styles.cardValTxt}>{cardExpiry || 'MM/YY'}</Text>
                    </View>
                  </View>
                </View>

                {/* Card inputs */}
                <Text style={styles.cardFieldLbl}>{isRTL ? 'رقم البطاقة' : 'Card Number'}</Text>
                <View style={[styles.cardInputWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TextInput
                    testID="card-number" value={cardNumber} onChangeText={(v) => setCardNumber(fmtCard(v))}
                    keyboardType="number-pad" maxLength={23}
                    placeholder="1234 5678 9012 3456" placeholderTextColor={colors.textMuted}
                    style={[styles.cardInput, { flex: 1 }]} />
                  <MaterialCommunityIcons name="credit-card-outline" size={22} color={colors.textDim} />
                </View>

                <Text style={styles.cardFieldLbl}>{isRTL ? 'اسم حامل البطاقة' : 'Cardholder Name'}</Text>
                <TextInput
                  testID="card-name" value={cardName} onChangeText={setCardName}
                  autoCapitalize="characters"
                  placeholder={isRTL ? 'مثال: محمد أحمد' : 'JOHN DOE'} placeholderTextColor={colors.textMuted}
                  style={styles.cardInput} />

                <View style={[{ flexDirection: 'row', gap: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardFieldLbl}>{isRTL ? 'تاريخ الانتهاء' : 'Expiry (MM/YY)'}</Text>
                    <TextInput
                      testID="card-expiry" value={cardExpiry} onChangeText={(v) => setCardExpiry(fmtExpiry(v))}
                      keyboardType="number-pad" maxLength={5}
                      placeholder="MM/YY" placeholderTextColor={colors.textMuted}
                      style={styles.cardInput} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardFieldLbl}>CVC</Text>
                    <TextInput
                      testID="card-cvc" value={cardCvc} onChangeText={(v) => setCardCvc(fmtCvc(v))}
                      keyboardType="number-pad" maxLength={4} secureTextEntry
                      placeholder="123" placeholderTextColor={colors.textMuted}
                      style={styles.cardInput} />
                  </View>
                </View>

                <View style={styles.secureRow}>
                  <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
                  <Text style={styles.secureTxt}>{isRTL ? 'بياناتك آمنة ومشفّرة، لا نحتفظ بأرقام البطاقات' : 'Your data is encrypted. We never store full card numbers.'}</Text>
                </View>
              </>
            )}

            <Text style={styles.section}>{t('deliveryAddress')}</Text>
            <TextInput testID="addr-input" value={address} onChangeText={setAddress} style={styles.input} placeholder={t('deliveryAddress')} placeholderTextColor={colors.textMuted} multiline />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput testID="city-input" value={city} onChangeText={setCity} style={[styles.input, { flex: 1 }]} placeholder={lang === 'ar' ? 'المدينة' : 'City'} placeholderTextColor={colors.textMuted} />
              <TextInput testID="country-input" value={country} onChangeText={setCountry} style={[styles.input, { flex: 1 }]} placeholder={lang === 'ar' ? 'البلد' : 'Country'} placeholderTextColor={colors.textMuted} />
            </View>
            <TextInput testID="phone-input" value={phone} onChangeText={setPhone} style={styles.input} placeholder={t('phone')} placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
            <TextInput testID="notes-input" value={notes} onChangeText={setNotes} style={styles.input} placeholder={t('notes')} placeholderTextColor={colors.textMuted} />

            <View style={[styles.totalRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.totalLbl}>{t('total')}</Text>
              <Text style={styles.totalVal}>${total.toFixed(2)}</Text>
            </View>
            <TouchableOpacity testID="place-order-btn" style={styles.checkoutBtn} onPress={submit} disabled={submitting}>
              <Text style={styles.checkoutTxt}>{submitting ? '...' : t('placeOrder')}</Text>
              <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={18} color={colors.primaryText} />
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  item: { backgroundColor: colors.card, padding: 14, borderRadius: radius.md, alignItems: 'center', marginBottom: 8 },
  iName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  iMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  section: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: space.lg, marginBottom: space.sm },
  payRow: { gap: 10 },
  payBtn: { flex: 1, backgroundColor: colors.card, padding: 14, borderRadius: radius.md, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, minHeight: 90 },
  payActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  payTxt: { color: colors.text, fontWeight: '800', fontSize: 13 },
  paySub: { color: colors.textDim, fontWeight: '600', fontSize: 10, textAlign: 'center' },
  stripeNote: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary + '15', borderRadius: radius.md, padding: 10, marginTop: 8, borderWidth: 1, borderColor: colors.primary + '44' },
  stripeNoteTxt: { color: colors.primary, fontSize: 11, fontWeight: '700', flex: 1 },
  cardPreview: { backgroundColor: '#1a2030', padding: 20, borderRadius: radius.lg, marginTop: 12, marginBottom: 8, gap: 18, borderWidth: 1, borderColor: '#2a3040' },
  brandTxt: { color: '#FFD700', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
  cardNumTxt: { color: '#ffffff', fontSize: 20, fontWeight: '700', letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  cardLbl: { color: '#9aa3b2', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  cardValTxt: { color: '#ffffff', fontSize: 13, fontWeight: '700', marginTop: 2, letterSpacing: 1 },
  cardFieldLbl: { color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 10, marginBottom: 6 },
  cardInputWrap: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardInput: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, fontSize: 14, minHeight: 48, borderWidth: 1, borderColor: colors.border, letterSpacing: 1 },
  secureRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  secureTxt: { color: colors.textDim, fontSize: 10, fontWeight: '600', flex: 1 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 8, fontSize: 14, minHeight: 48 },
  totalRow: { justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.cardHi, padding: space.md, borderRadius: radius.md, marginTop: space.md },
  totalLbl: { color: colors.text, fontWeight: '700', fontSize: 16 },
  totalVal: { color: colors.primary, fontWeight: '900', fontSize: 22 },
  checkoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.md },
  checkoutTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
});
