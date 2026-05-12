import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Admin() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { user, api } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'orders' | 'compliance'>('overview');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) { router.replace('/auth/login'); return; }
    if (user.role !== 'admin') { router.replace('/'); return; }
    api('/admin/stats').then(setStats).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    if (tab === 'overview') return;
    setLoading(true); setData([]);
    const path = tab === 'compliance' ? '/compliance/submissions' : `/admin/${tab}`;
    api(path).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [tab]);

  if (!user || user.role !== 'admin') return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('adminDashboard')}</Text><View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8 }}>
        {[
          { k: 'overview', l: 'Overview', i: 'stats-chart' },
          { k: 'users', l: t('users'), i: 'people' },
          { k: 'orders', l: t('orders'), i: 'receipt' },
          { k: 'compliance', l: t('submissions'), i: 'shield-checkmark' },
        ].map((x: any) => (
          <TouchableOpacity key={x.k} testID={`tab-${x.k}`} style={[styles.tab, tab === x.k && styles.tabActive]} onPress={() => setTab(x.k)}>
            <Ionicons name={x.i} size={14} color={tab === x.k ? colors.primaryText : colors.text} />
            <Text style={[styles.tabTxt, tab === x.k && { color: colors.primaryText }]}>{x.l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: space.lg }}>
        {tab === 'overview' && stats && (
          <View style={{ gap: 10 }}>
            <View style={[styles.grid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Stat label={t('users')} value={stats.users} icon="people" />
              <Stat label="Vendors" value={stats.vendors} icon="storefront" />
            </View>
            <View style={[styles.grid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Stat label="Products" value={stats.products} icon="cube" />
              <Stat label={t('orders')} value={stats.orders} icon="receipt" />
            </View>
            <View style={[styles.grid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Stat label={t('submissions')} value={stats.compliance_submissions} icon="shield" />
              <Stat label={t('revenue')} value={`$${stats.revenue || 0}`} icon="cash" hi />
            </View>
          </View>
        )}

        {loading && <ActivityIndicator color={colors.primary} />}

        {tab === 'users' && data.map((u: any) => (
          <View key={u.id} style={styles.row}><Text style={styles.rowName}>{u.full_name}</Text>
            <Text style={styles.rowMeta}>{u.email} • {u.role}</Text></View>
        ))}
        {tab === 'orders' && data.map((o: any) => (
          <View key={o.id} style={styles.row}>
            <Text style={styles.rowName}>#{o.id.slice(0, 8)} • ${o.total}</Text>
            <Text style={styles.rowMeta}>{o.customer_name} • {o.payment_method} • {o.payment_status}</Text>
          </View>
        ))}
        {tab === 'compliance' && data.map((s: any) => (
          <View key={s.id} style={styles.row}>
            <Text style={styles.rowName}>{s.authority_name} ({s.country})</Text>
            <Text style={styles.rowMeta}>{s.contact_person} • {s.email}</Text>
            <Text style={styles.rowMsg}>{s.message}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const Stat = ({ label, value, icon, hi }: any) => (
  <View style={[statStyle.s, hi && { backgroundColor: colors.primary }]}>
    <Ionicons name={icon} size={20} color={hi ? colors.primaryText : colors.primary} />
    <Text style={[statStyle.v, hi && { color: colors.primaryText }]}>{value}</Text>
    <Text style={[statStyle.l, hi && { color: colors.primaryText }]}>{label}</Text>
  </View>
);
const statStyle = StyleSheet.create({
  s: { flex: 1, backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, gap: 6 },
  v: { color: colors.text, fontSize: 24, fontWeight: '900' },
  l: { color: colors.textDim, fontSize: 12 },
});

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full },
  tabActive: { backgroundColor: colors.primary },
  tabTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },
  grid: { gap: 10 },
  row: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8 },
  rowName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  rowMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  rowMsg: { color: colors.text, fontSize: 12, marginTop: 6, fontStyle: 'italic' },
});
