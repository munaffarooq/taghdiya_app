// Customer order tracking + Confirm Receipt + Return request (24h window)
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

const PHASES = [
  { key: 'pending',    label_ar: 'قيد التنفيذ', label_en: 'Order Placed',  icon: 'receipt' },
  { key: 'preparing',  label_ar: 'قيد الإعداد', label_en: 'Preparing',     icon: 'restaurant' },
  { key: 'in_transit', label_ar: 'قيد التوصيل', label_en: 'On the Way',    icon: 'car' },
  { key: 'delivered',  label_ar: 'تم التوصيل',  label_en: 'Delivered',     icon: 'checkmark-done' },
  { key: 'confirmed',  label_ar: 'تم الاستلام', label_en: 'Confirmed',     icon: 'shield-checkmark' },
];

const PHASE_INDEX: Record<string, number> = PHASES.reduce((acc, p, i) => ({ ...acc, [p.key]: i }), {} as any);

export default function TrackOrder() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, isRTL, lang } = useI18n();
  const { api, user } = useAuth();
  const [order, setOrder] = useState<any>(null);
  const [returnElig, setReturnElig] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);

  const load = async () => {
    try {
      const data = await api(`/orders/${id}/track`);
      setOrder(data?.order || data);
    } catch (_e) { /* */ }
    try {
      const e = await api(`/orders/${id}/return-eligibility`);
      setReturnElig(e);
    } catch (_e) { /* */ }
  };

  useEffect(() => { if (id) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  const confirmReceipt = async () => {
    setConfirming(true);
    try {
      await api(`/orders/${id}/confirm-receipt`, { method: 'POST', body: {} });
      Alert.alert(
        lang === 'ar' ? 'تم التأكيد ✓' : 'Confirmed ✓',
        lang === 'ar' ? 'تم تأكيد استلامك للطلب. لا يمكن الاسترجاع بعد الآن.' : 'Receipt confirmed. Returns are now locked.'
      );
      await load();
    } catch (e: any) {
      Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', e.message || 'Failed');
    }
    setConfirming(false);
  };

  const requestReturn = () => {
    Alert.alert(
      lang === 'ar' ? 'طلب استرجاع' : 'Return Request',
      lang === 'ar' ? 'سيتم إرسال طلب الاسترجاع للأدمن وستتلقى التحديثات عبر الإشعارات.' : 'A return request will be sent to admin. You will receive updates via notifications.',
      [
        { text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
        { text: lang === 'ar' ? 'إرسال الطلب' : 'Submit', onPress: async () => {
          try {
            await api(`/orders/${id}/request-return`, { method: 'POST', body: { reason: 'Customer requested return' } });
            Alert.alert('✓', lang === 'ar' ? 'تم إرسال الطلب' : 'Request submitted');
            load();
          } catch (e: any) {
            Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', e.message || 'Failed');
          }
        }},
      ]
    );
  };

  if (!order) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  const phase: string = order.phase || mapStatus(order.status);
  const phaseIdx = PHASE_INDEX[phase] ?? 0;
  const isCancelled = phase === 'cancelled';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('trackOrder') || (lang === 'ar' ? 'تتبع الطلب' : 'Track Order')}</Text>
        <TouchableOpacity onPress={load} style={styles.iconBtn}><Ionicons name="refresh" size={20} color={colors.text} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        <View style={styles.summary}>
          <Text style={styles.orderId}>#{(order.id || '').slice(0, 8)}</Text>
          <Text style={styles.total}>${order.total} • {(order.items || []).length} {lang === 'ar' ? 'عنصر' : 'items'}</Text>
          <Text style={styles.meta}>{(order.payment_method || '').toUpperCase()} • {order.payment_status || 'pending'}</Text>
          {order.delivery_partner_name && (
            <Text style={styles.driver}>🚚 {order.delivery_partner_name}{order.estimated_delivery_minutes ? ` • ETA ${order.estimated_delivery_minutes}m` : ''}</Text>
          )}
        </View>

        {/* Phase Timeline (horizontal) */}
        <Text style={styles.section}>{lang === 'ar' ? 'حالة الطلب' : 'Order Status'}</Text>
        {isCancelled ? (
          <View style={[styles.cancelBox, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Ionicons name="close-circle" size={28} color="#D87B7B" />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cancelTitle, { textAlign: isRTL ? 'right' : 'left' }]}>{lang === 'ar' ? 'تم الإلغاء' : 'Cancelled'}</Text>
              {order.vendor_reject_reason && <Text style={styles.cancelBody}>{order.vendor_reject_reason}</Text>}
            </View>
          </View>
        ) : (
          <View style={styles.phasesGrid}>
            {PHASES.map((p, idx) => {
              const done = idx <= phaseIdx;
              const active = idx === phaseIdx;
              return (
                <View key={p.key} style={styles.phaseCell}>
                  <View style={[styles.phaseDot, done && styles.phaseDotDone, active && styles.phaseDotActive]}>
                    <Ionicons name={p.icon as any} size={16} color={done ? colors.primaryText : colors.textDim} />
                  </View>
                  <Text style={[styles.phaseLabel, done && { color: colors.text }, active && { color: colors.primary, fontWeight: '900' }]}>
                    {lang === 'ar' ? p.label_ar : p.label_en}
                  </Text>
                  {idx < PHASES.length - 1 && <View style={[styles.phaseLine, idx < phaseIdx && { backgroundColor: colors.primary }]} />}
                </View>
              );
            })}
          </View>
        )}

        {/* Confirm Receipt button — only when phase === delivered */}
        {phase === 'delivered' && (
          <View style={styles.actionCard}>
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }]}>
              <Ionicons name="information-circle" size={20} color={colors.primary} />
              <Text style={[styles.actionTitle, { flex: 1 }]}>{lang === 'ar' ? 'هل استلمت الطلب؟' : 'Did you receive your order?'}</Text>
            </View>
            <Text style={styles.actionBody}>
              {lang === 'ar'
                ? 'بمجرد التأكيد، لا يمكن طلب الاسترجاع. لديك 24 ساعة من تاريخ التوصيل لطلب الاسترجاع.'
                : 'Once confirmed, you cannot request a return. You have 24 hours from delivery to request a return.'}
            </Text>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity testID="confirm-receipt-btn" style={[styles.btnPrimary, { flex: 1 }]} onPress={confirmReceipt} disabled={confirming}>
                {confirming ? <ActivityIndicator color={colors.primaryText} /> : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color={colors.primaryText} />
                    <Text style={styles.btnPrimaryTxt}>{lang === 'ar' ? 'تم الاستلام' : 'Confirm Receipt'}</Text>
                  </>
                )}
              </TouchableOpacity>
              {returnElig?.eligible && (
                <TouchableOpacity testID="request-return-btn" style={[styles.btnDanger, { flex: 1 }]} onPress={requestReturn}>
                  <Ionicons name="return-up-back" size={18} color="#fff" />
                  <Text style={styles.btnDangerTxt}>
                    {lang === 'ar' ? `استرجاع (${Math.floor(returnElig.hours_remaining)}س)` : `Return (${Math.floor(returnElig.hours_remaining)}h)`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {returnElig && !returnElig.eligible && returnElig.reason && (
              <Text style={styles.note}>⚠️ {returnElig.reason}</Text>
            )}
          </View>
        )}

        {phase === 'confirmed' && (
          <View style={[styles.confirmedBox, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
            <Text style={styles.confirmedTxt}>{lang === 'ar' ? 'تم تأكيد الاستلام — لا يمكن الاسترجاع.' : 'Receipt confirmed — returns are locked.'}</Text>
          </View>
        )}

        <Text style={styles.section}>{lang === 'ar' ? 'عنوان التوصيل' : 'Delivery Address'}</Text>
        <View style={[styles.addrCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Ionicons name="location" size={18} color={colors.primary} />
          <Text style={styles.addr}>{order.delivery_address}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function mapStatus(s: string): string {
  const m: Record<string, string> = {
    new: 'pending', pending: 'pending', paid: 'pending',
    accepted_by_vendor: 'preparing', preparing: 'preparing', ready_for_pickup: 'preparing',
    dispatched: 'in_transit', driver_assigned: 'in_transit', assigned: 'in_transit',
    picked_up: 'in_transit', in_transit: 'in_transit', out_for_delivery: 'in_transit',
    delivered: 'delivered', delivered_unverified: 'delivered',
    confirmed: 'confirmed', completed: 'confirmed',
    rejected: 'cancelled', cancelled: 'cancelled', failed: 'cancelled', refunded: 'cancelled', returned: 'cancelled',
  };
  return m[(s || '').toLowerCase()] || 'pending';
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  summary: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, gap: 4 },
  orderId: { color: colors.text, fontSize: 18, fontWeight: '800' },
  total: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  meta: { color: colors.textDim, fontSize: 12 },
  driver: { color: colors.accent, fontSize: 13, marginTop: 8, fontWeight: '700' },
  section: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: space.lg, marginBottom: 8 },
  phasesGrid: { flexDirection: 'row', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, justifyContent: 'space-between', gap: 4 },
  phaseCell: { flex: 1, alignItems: 'center', position: 'relative' },
  phaseDot: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, zIndex: 2 },
  phaseDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  phaseDotActive: { borderColor: colors.primary, borderWidth: 3, shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 8 },
  phaseLabel: { color: colors.textDim, fontSize: 10, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  phaseLine: { position: 'absolute', top: 18, left: '60%', right: '-40%', height: 2, backgroundColor: colors.border, zIndex: 1 },
  cancelBox: { backgroundColor: '#D87B7B15', borderColor: '#D87B7B66', borderWidth: 1, padding: space.md, borderRadius: radius.md, alignItems: 'center', gap: 10 },
  cancelTitle: { color: '#D87B7B', fontSize: 16, fontWeight: '900' },
  cancelBody: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  actionCard: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, marginTop: space.md, borderWidth: 1, borderColor: colors.primary + '55' },
  actionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  actionBody: { color: colors.textDim, fontSize: 12, lineHeight: 18, marginTop: 8 },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, padding: 13, borderRadius: radius.full },
  btnPrimaryTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 13 },
  btnDanger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#D87B7B', padding: 13, borderRadius: radius.full },
  btnDangerTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  note: { color: '#FFB347', fontSize: 11, marginTop: 8, fontWeight: '700' },
  confirmedBox: { backgroundColor: colors.primary + '18', borderColor: colors.primary + '66', borderWidth: 1, padding: space.md, borderRadius: radius.md, alignItems: 'center', gap: 10, marginTop: space.md },
  confirmedTxt: { color: colors.primary, fontSize: 13, fontWeight: '800', flex: 1 },
  addrCard: { gap: 10, backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, alignItems: 'center' },
  addr: { color: colors.text, fontSize: 13, flex: 1 },
});
