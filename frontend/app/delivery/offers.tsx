// Delivery partner: pending dispatch offers — accept/reject with reason
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Modal, TextInput, RefreshControl, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useAuthGuard } from '../../src/useAuthGuard';
import { colors, radius, space } from '../../src/theme';

type OrderSummary = {
  id?: string;
  customer_name?: string;
  phone?: string;
  delivery_address?: string;
  city?: string;
  country?: string;
  total?: number;
  payment_method?: string;
  items_count?: number;
  vendor_name?: string;
  notes?: string;
  status?: string;
};
type Offer = {
  id: string;
  order_id: string;
  partner_name?: string;
  status: 'pending' | 'accepted' | 'rejected';
  scheduled_at?: string;
  estimated_minutes?: number;
  notes?: string;
  sent_at?: string;
  decided_at?: string;
  reject_reason?: string;
  order_summary?: OrderSummary | null;
};

const REJECT_REASONS_EN = [
  'Out of service area',
  'No available drivers right now',
  'Vehicle capacity exceeded',
  'Scheduled time conflict',
  'Order details incomplete',
];
const REJECT_REASONS_AR = [
  'خارج منطقة الخدمة',
  'لا يوجد سائقون متاحون حالياً',
  'سعة المركبة غير كافية',
  'تعارض في موعد الجدولة',
  'تفاصيل الطلب غير مكتملة',
];

function fmtDate(iso?: string, isRTL?: boolean) {
  if (!iso) return isRTL ? 'في أقرب وقت' : 'ASAP';
  try {
    const d = new Date(iso);
    return d.toLocaleString(isRTL ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
  } catch { return iso; }
}

function timeAgo(iso?: string, isRTL?: boolean) {
  if (!iso) return '';
  try {
    const d = new Date(iso).getTime();
    const diff = Math.max(0, Date.now() - d);
    const m = Math.floor(diff / 60000);
    if (m < 1) return isRTL ? 'الآن' : 'just now';
    if (m < 60) return isRTL ? `قبل ${m} د` : `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return isRTL ? `قبل ${h} س` : `${h}h ago`;
    const dys = Math.floor(h / 24);
    return isRTL ? `قبل ${dys} ي` : `${dys}d ago`;
  } catch { return ''; }
}

export default function DeliveryOffers() {
  const router = useRouter();
  const { isRTL, lang } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard({ roles: ['delivery', 'admin'] });
  const ar = lang === 'ar';

  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Reject modal state
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Accept-confirmation modal (simple)
  const [acceptId, setAcceptId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const status = tab === 'pending' ? 'pending' : 'accepted,rejected';
      const d = await api(`/delivery/offers?status=${encodeURIComponent(status)}`);
      setOffers(Array.isArray(d) ? d : []);
    } catch (e: any) {
      if (typeof window !== 'undefined') window.alert?.(e?.message || 'Failed to load');
    } finally { setLoading(false); }
  }, [api, tab]);

  useEffect(() => {
    if (!guard.ready || !user) return;
    if (user.role !== 'delivery' && user.role !== 'admin') return;
    load();
  }, [guard.ready, user, load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const pendingCount = useMemo(() => offers.filter(o => o.status === 'pending').length, [offers]);

  const doAccept = async (offerId: string) => {
    setBusy(true);
    try {
      await api(`/delivery/offers/${offerId}/decide`, {
        method: 'POST', body: { action: 'accept' },
      });
      setAcceptId(null);
      await load();
    } catch (e: any) {
      const msg = e?.message || (ar ? 'فشل القبول' : 'Failed to accept');
      if (typeof window !== 'undefined') window.alert?.(msg);
      else Alert.alert('!', msg);
    } finally { setBusy(false); }
  };

  const doReject = async () => {
    if (!rejectId) return;
    const r = reason.trim();
    if (r.length < 3) {
      const msg = ar ? 'يرجى كتابة سبب الرفض (3 أحرف على الأقل)' : 'Please provide a reject reason (min 3 chars)';
      if (typeof window !== 'undefined') window.alert?.(msg);
      else Alert.alert('!', msg);
      return;
    }
    setBusy(true);
    try {
      await api(`/delivery/offers/${rejectId}/decide`, {
        method: 'POST', body: { action: 'reject', reason: r },
      });
      setRejectId(null);
      setReason('');
      await load();
    } catch (e: any) {
      const msg = e?.message || (ar ? 'فشل الرفض' : 'Failed to reject');
      if (typeof window !== 'undefined') window.alert?.(msg);
      else Alert.alert('!', msg);
    } finally { setBusy(false); }
  };

  if (!user) return null;

  const presetList = ar ? REJECT_REASONS_AR : REJECT_REASONS_EN;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Header */}
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={styles.title}>{ar ? '🚚 عروض التوصيل' : '🚚 Dispatch Offers'}</Text>
          {pendingCount > 0 && tab === 'pending' && (
            <Text style={styles.subTitle}>
              {ar ? `${pendingCount} عرض في الانتظار` : `${pendingCount} pending`}
            </Text>
          )}
        </View>
        <TouchableOpacity testID="refresh-btn" onPress={onRefresh} style={styles.iconBtn}>
          <Ionicons name="refresh" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={[styles.tabs, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="tab-pending" style={[styles.tab, tab === 'pending' && styles.tabActive]} onPress={() => setTab('pending')}>
          <Text style={[styles.tabTxt, tab === 'pending' && { color: colors.primaryText }]}>
            {ar ? `قيد الانتظار${pendingCount ? ` (${pendingCount})` : ''}` : `Pending${pendingCount ? ` (${pendingCount})` : ''}`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity testID="tab-history" style={[styles.tab, tab === 'history' && styles.tabActive]} onPress={() => setTab('history')}>
          <Text style={[styles.tabTxt, tab === 'history' && { color: colors.primaryText }]}>
            {ar ? 'السجل' : 'History'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading && !refreshing ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: space.lg, gap: 12, paddingBottom: 60 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        >
          {offers.length === 0 && (
            <View style={styles.empty}>
              <Ionicons name="checkmark-done-circle-outline" size={56} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>
                {tab === 'pending'
                  ? (ar ? 'لا توجد عروض في الانتظار' : 'No pending offers')
                  : (ar ? 'لا يوجد سجل' : 'No history yet')}
              </Text>
              <Text style={styles.emptySub}>
                {tab === 'pending'
                  ? (ar ? 'ستظهر عروض التوصيل الجديدة هنا فور إرسالها من الإدارة.' : 'New dispatch offers will appear here as soon as admin sends them.')
                  : (ar ? 'العروض المقبولة والمرفوضة ستظهر في هذا القسم.' : 'Accepted and rejected offers will appear here.')}
              </Text>
            </View>
          )}

          {offers.map((o) => {
            const os = o.order_summary || ({} as OrderSummary);
            const isPending = o.status === 'pending';
            const isAccepted = o.status === 'accepted';
            const isRejected = o.status === 'rejected';
            return (
              <View key={o.id} testID={`offer-${o.id}`} style={styles.card}>
                {/* Top row */}
                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.oid} numberOfLines={1}>
                      {ar ? 'طلب' : 'Order'} #{o.order_id?.slice(0, 8)}
                    </Text>
                    <Text style={styles.timeAgo}>
                      {ar ? 'أُرسل ' : ''}{timeAgo(o.sent_at, ar)}{!ar ? ' ago • sent' : ''}
                    </Text>
                  </View>
                  <View style={[styles.badge,
                    isPending ? { backgroundColor: '#f59e0b' } :
                    isAccepted ? { backgroundColor: colors.primary } :
                    { backgroundColor: '#ef4444' }
                  ]}>
                    <Text style={[styles.badgeTxt, isAccepted && { color: colors.primaryText }]}>
                      {isPending ? (ar ? 'قيد الانتظار' : 'PENDING')
                        : isAccepted ? (ar ? 'مقبول' : 'ACCEPTED')
                        : (ar ? 'مرفوض' : 'REJECTED')}
                    </Text>
                  </View>
                </View>

                {/* Schedule line */}
                <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Ionicons name="calendar" size={14} color={colors.primary} />
                  <Text style={styles.rowTxt}>
                    {ar ? 'الموعد: ' : 'Schedule: '}
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{fmtDate(o.scheduled_at, ar)}</Text>
                    {o.estimated_minutes ? <Text style={{ color: colors.textDim }}>{` • ETA ${o.estimated_minutes}m`}</Text> : null}
                  </Text>
                </View>

                {/* Order summary block */}
                {os && os.id ? (
                  <View style={styles.osBox}>
                    {!!os.vendor_name && (
                      <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Ionicons name="storefront" size={14} color={colors.textDim} />
                        <Text style={styles.rowTxt} numberOfLines={1}>{os.vendor_name}</Text>
                      </View>
                    )}
                    {!!os.customer_name && (
                      <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Ionicons name="person" size={14} color={colors.textDim} />
                        <Text style={styles.rowTxt} numberOfLines={1}>{os.customer_name}{os.phone ? ` • ${os.phone}` : ''}</Text>
                      </View>
                    )}
                    {!!os.delivery_address && (
                      <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Ionicons name="location" size={14} color={colors.textDim} />
                        <Text style={styles.rowTxt} numberOfLines={2}>
                          {os.delivery_address}{os.city ? ` • ${os.city}` : ''}{os.country ? `, ${os.country}` : ''}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Ionicons name="cube" size={14} color={colors.textDim} />
                      <Text style={styles.rowTxt}>
                        {os.items_count ?? 0} {ar ? 'منتج' : 'items'}
                        {os.total != null ? ` • $${Number(os.total).toFixed(2)}` : ''}
                        {os.payment_method ? ` • ${String(os.payment_method).toUpperCase()}` : ''}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={styles.rowTxt}>{ar ? 'تفاصيل الطلب غير متوفرة' : 'Order details unavailable'}</Text>
                )}

                {!!o.notes && (
                  <Text style={styles.notesLine}>📝 {o.notes}</Text>
                )}

                {/* Rejection reason for history */}
                {isRejected && !!o.reject_reason && (
                  <View style={styles.rejBox}>
                    <Text style={styles.rejTitle}>{ar ? 'سبب الرفض:' : 'Reject reason:'}</Text>
                    <Text style={styles.rejTxt}>{o.reject_reason}</Text>
                  </View>
                )}

                {/* Actions (pending only) */}
                {isPending && (
                  <View style={[styles.actions, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <TouchableOpacity
                      testID={`reject-${o.id}`}
                      style={[styles.btn, styles.btnReject]}
                      onPress={() => { setRejectId(o.id); setReason(''); }}
                    >
                      <Ionicons name="close-circle" size={16} color="#fff" />
                      <Text style={styles.btnRejectTxt}>{ar ? 'رفض' : 'Reject'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID={`accept-${o.id}`}
                      style={[styles.btn, styles.btnAccept]}
                      onPress={() => setAcceptId(o.id)}
                    >
                      <Ionicons name="checkmark-circle" size={16} color={colors.primaryText} />
                      <Text style={styles.btnAcceptTxt}>{ar ? 'قبول' : 'Accept'}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Reject modal */}
      <Modal visible={!!rejectId} animationType="slide" transparent onRequestClose={() => setRejectId(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <View style={[styles.modalHead, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.modalTitle}>{ar ? 'سبب الرفض' : 'Reject Reason'}</Text>
              <TouchableOpacity onPress={() => setRejectId(null)} style={styles.iconBtnSm}>
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              {ar ? 'يرجى توضيح سبب رفض هذا العرض لتتمكن الإدارة من التصرف بسرعة.'
                  : "Please explain why you're rejecting so admin can re-route quickly."}
            </Text>
            {/* Quick-pick reasons */}
            <View style={styles.chips}>
              {presetList.map((r, i) => (
                <TouchableOpacity key={i} testID={`reason-chip-${i}`} style={styles.chip} onPress={() => setReason(r)}>
                  <Text style={styles.chipTxt}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.lbl}>{ar ? 'السبب التفصيلي' : 'Detailed reason'}</Text>
            <TextInput
              testID="reject-reason-input"
              value={reason}
              onChangeText={setReason}
              placeholder={ar ? 'اكتب السبب هنا...' : 'Type your reason...'}
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.textarea}
            />
            <View style={[styles.actions, { flexDirection: isRTL ? 'row-reverse' : 'row', marginTop: 8 }]}>
              <TouchableOpacity onPress={() => setRejectId(null)} style={[styles.btn, styles.btnCancel]} disabled={busy}>
                <Text style={styles.btnCancelTxt}>{ar ? 'إلغاء' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="confirm-reject"
                onPress={doReject}
                style={[styles.btn, styles.btnReject, { opacity: busy ? 0.6 : 1 }]}
                disabled={busy}
              >
                {busy ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Ionicons name="paper-plane" size={14} color="#fff" />
                    <Text style={styles.btnRejectTxt}>{ar ? 'إرسال الرفض' : 'Send Reject'}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Accept confirm modal */}
      <Modal visible={!!acceptId} animationType="fade" transparent onRequestClose={() => setAcceptId(null)}>
        <View style={styles.modalBg}>
          <View style={[styles.modal, { maxWidth: 360 }]}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <View style={[styles.iconBig, { backgroundColor: colors.primary + '22' }]}>
                <Ionicons name="checkmark-circle" size={36} color={colors.primary} />
              </View>
              <Text style={styles.modalTitle}>{ar ? 'تأكيد القبول' : 'Confirm Acceptance'}</Text>
              <Text style={[styles.modalSub, { textAlign: 'center' }]}>
                {ar
                  ? 'بقبول هذا العرض، سيتم تحويل حالة الطلب إلى "قيد التوصيل" ويتم إخطار العميل والإدارة.'
                  : 'Accepting this offer will move the order to "in transit" and notify the customer and admin.'}
              </Text>
            </View>
            <View style={[styles.actions, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity onPress={() => setAcceptId(null)} style={[styles.btn, styles.btnCancel]} disabled={busy}>
                <Text style={styles.btnCancelTxt}>{ar ? 'إلغاء' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="confirm-accept"
                onPress={() => acceptId && doAccept(acceptId)}
                style={[styles.btn, styles.btnAccept, { opacity: busy ? 0.6 : 1 }]}
                disabled={busy}
              >
                {busy ? <ActivityIndicator color={colors.primaryText} /> : (
                  <>
                    <Ionicons name="checkmark" size={16} color={colors.primaryText} />
                    <Text style={styles.btnAcceptTxt}>{ar ? 'نعم، قبول' : 'Yes, Accept'}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.lg, paddingVertical: space.md, alignItems: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  iconBtnSm: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  subTitle: { color: colors.primary, fontSize: 11, fontWeight: '700', marginTop: 2 },
  tabs: { paddingHorizontal: space.lg, gap: 8, marginBottom: space.md },
  tab: { flex: 1, backgroundColor: colors.card, paddingVertical: 10, borderRadius: radius.full, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },

  empty: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  emptySub: { color: colors.textDim, fontSize: 12, textAlign: 'center', maxWidth: 280 },

  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, gap: 8, borderWidth: 1, borderColor: colors.border },
  oid: { color: colors.text, fontWeight: '800', fontSize: 14 },
  timeAgo: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  badgeTxt: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTxt: { color: colors.textDim, fontSize: 12, flex: 1 },
  osBox: { backgroundColor: colors.bg, padding: 10, borderRadius: radius.sm, gap: 6, marginTop: 2 },
  notesLine: { color: colors.textDim, fontSize: 11, fontStyle: 'italic' },

  rejBox: { backgroundColor: '#ef444415', borderLeftWidth: 3, borderLeftColor: '#ef4444', padding: 8, borderRadius: radius.sm, marginTop: 4 },
  rejTitle: { color: '#ef4444', fontSize: 10, fontWeight: '900', marginBottom: 2 },
  rejTxt: { color: colors.text, fontSize: 12 },

  actions: { gap: 8, marginTop: 10 },
  btn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: radius.full },
  btnAccept: { backgroundColor: colors.primary },
  btnAcceptTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 13 },
  btnReject: { backgroundColor: '#ef4444' },
  btnRejectTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  btnCancel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  btnCancelTxt: { color: colors.text, fontWeight: '700', fontSize: 13 },

  modalBg: { flex: 1, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center', padding: space.lg },
  modal: { width: '100%', maxWidth: 480, backgroundColor: colors.bg, borderRadius: radius.lg, padding: space.lg, gap: 8, borderWidth: 1, borderColor: colors.border },
  modalHead: { justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  modalSub: { color: colors.textDim, fontSize: 12, lineHeight: 18 },
  lbl: { color: colors.textDim, fontSize: 10, fontWeight: '800', marginTop: 8, marginBottom: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  chipTxt: { color: colors.text, fontSize: 11 },
  textarea: {
    backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 13,
    borderWidth: 1, borderColor: colors.border, minHeight: 80,
    textAlignVertical: 'top' as const,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  iconBig: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
