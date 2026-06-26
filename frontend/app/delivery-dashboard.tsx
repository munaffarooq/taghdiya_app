// Delivery dashboard: claim available orders, update status
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

export default function DeliveryDashboard() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard({ roles: ['delivery', 'admin'] });
  const [tab, setTab] = useState<'available' | 'mine'>('available');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!guard.ready || !user) return;
    if (user.role !== 'delivery' && user.role !== 'admin') return;
    load();
  }, [guard.ready, user, tab]);

  const load = async () => {
    setLoading(true);
    try {
      const d = await api(tab === 'available' ? '/delivery/available' : '/delivery/my-orders');
      setData(d);
    } catch {}
    setLoading(false);
  };

  const claim = async (oid: string) => {
    try { await api(`/delivery/claim/${oid}`, { method: 'POST' }); load(); }
    catch (e: any) { Alert.alert('Error', e.message); }
  };

  const update = async (oid: string, status: string) => {
    try { await api(`/delivery/update/${oid}`, { method: 'POST', body: { status, note: '' } }); load(); }
    catch (e: any) { Alert.alert('Error', e.message); }
  };

  const cancelOrder = async (oid: string) => {
    const reason = t('cancelReason') || 'Cancelled by delivery partner';
    Alert.alert(
      t('cancelOrder') || 'Cancel Order',
      isRTL ? 'هل أنت متأكد من إلغاء هذا الطلب؟' : 'Are you sure you want to cancel this order?',
      [
        { text: isRTL ? 'تراجع' : 'No', style: 'cancel' },
        { text: isRTL ? 'نعم، إلغاء' : 'Yes, Cancel', style: 'destructive', onPress: async () => {
          try { await api(`/orders/${oid}/cancel`, { method: 'POST', body: { reason } }); load(); }
          catch (e: any) { Alert.alert('Error', e.message); }
        }}
      ]
    );
  };

  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('deliveryDashboard')}</Text>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 }}>
          <TouchableOpacity testID="offers-btn" onPress={() => router.push('/delivery/offers' as any)} style={[styles.iconBtn, { backgroundColor: '#f59e0b' }]}>
            <Ionicons name="paper-plane" size={18} color={colors.bg} />
          </TouchableOpacity>
          <TouchableOpacity testID="earnings-btn" onPress={() => router.push('/delivery/earnings')} style={[styles.iconBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="wallet" size={18} color={colors.bg} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.tabs, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="tab-available" style={[styles.tab, tab === 'available' && styles.tabActive]} onPress={() => setTab('available')}>
          <Text style={[styles.tabTxt, tab === 'available' && { color: colors.primaryText }]}>{t('availableOrders')}</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="tab-mine" style={[styles.tab, tab === 'mine' && styles.tabActive]} onPress={() => setTab('mine')}>
          <Text style={[styles.tabTxt, tab === 'mine' && { color: colors.primaryText }]}>{t('myDeliveries')}</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 10, paddingBottom: 60 }}>
          {data.length === 0 && <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 40 }}>No orders</Text>}
          {data.map((o: any) => (
            <View key={o.id} testID={`dorder-${o.id}`} style={styles.card}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }]}>
                <Text style={styles.oid}>#{o.id.slice(0, 8)}</Text>
                <View style={[styles.statusBadge, { backgroundColor: o.status === 'delivered' ? colors.success : o.status === 'in_transit' ? colors.accent : colors.primary }]}>
                  <Text style={styles.statusTxt}>{o.status}</Text>
                </View>
              </View>
              <Text style={styles.cust}>{o.customer_name} • {o.phone}</Text>
              <Text style={styles.addr}>📍 {o.delivery_address}</Text>
              <Text style={styles.total}>${o.total} • {o.payment_method.toUpperCase()}</Text>
              <Text style={styles.items}>{o.items.length} items</Text>

              {tab === 'available' && (
                <TouchableOpacity testID={`claim-${o.id}`} style={styles.btn} onPress={() => claim(o.id)}>
                  <Ionicons name="cube" size={16} color={colors.primaryText} />
                  <Text style={styles.btnTxt}>{t('claim')}</Text>
                </TouchableOpacity>
              )}
              {tab === 'mine' && o.status !== 'delivered' && o.status !== 'cancelled' && (
                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }]}>
                  {o.status !== 'in_transit' && (
                    <TouchableOpacity testID={`pickup-${o.id}`} style={[styles.btnSmall, { backgroundColor: colors.accent, flex: 1 }]} onPress={() => update(o.id, 'picked_up')}>
                      <Text style={[styles.btnSmallTxt, { color: colors.bg }]}>{t('markPickedUp')}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity testID={`deliver-${o.id}`} style={[styles.btnSmall, { backgroundColor: colors.primary, flex: 1 }]} onPress={() => update(o.id, 'delivered')}>
                    <Text style={styles.btnSmallTxt}>{t('markDelivered')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`cancel-${o.id}`} style={[styles.btnSmall, { backgroundColor: '#D87B7B', flex: 1 }]} onPress={() => cancelOrder(o.id)}>
                    <Text style={[styles.btnSmallTxt, { color: '#fff' }]}>{isRTL ? 'إلغاء الطلب' : 'Cancel Order'}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  tabs: { paddingHorizontal: space.lg, gap: 8, marginBottom: space.md },
  tab: { flex: 1, backgroundColor: colors.card, paddingVertical: 10, borderRadius: radius.full, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, gap: 4 },
  oid: { color: colors.text, fontWeight: '800', fontSize: 14 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  statusTxt: { color: colors.bg, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  cust: { color: colors.textDim, fontSize: 12 },
  addr: { color: colors.text, fontSize: 13 },
  total: { color: colors.primary, fontWeight: '800' },
  items: { color: colors.textMuted, fontSize: 11 },
  btn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 12, borderRadius: radius.full, marginTop: 10 },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 13 },
  btnSmall: { padding: 10, borderRadius: radius.full, alignItems: 'center' },
  btnSmallTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 11 },
});
