import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

type Tab = 'overview' | 'users' | 'orders' | 'compliance' | 'commission' | 'plans' | 'ads' | 'partners' | 'banking';

export default function Admin() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [commission, setCommission] = useState<any>(null);
  const [savingComm, setSavingComm] = useState(false);

  useEffect(() => {
    if (!user) { router.replace('/auth/login'); return; }
    if (user.role !== 'admin') { router.replace('/'); return; }
    api('/admin/stats').then(setStats).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    if (tab === 'overview') return;
    if (tab === 'banking') { router.push('/admin/banking'); return; }
    setLoading(true); setData([]);
    let path: string;
    if (tab === 'compliance') path = '/compliance/submissions';
    else if (tab === 'plans') path = '/vendor-plans';
    else if (tab === 'partners') path = '/delivery/partners';
    else if (tab === 'ads') path = '/admin/orders';
    else if (tab === 'commission') {
      api('/delivery/settings').then(setCommission).catch(() => {}).finally(() => setLoading(false));
      return;
    }
    else path = `/admin/${tab}`;

    if (tab === 'ads') {
      Promise.all([
        fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/ads/featured?placement=home_hero`).then(r => r.json()),
        fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/ads/featured?placement=home_featured`).then(r => r.json()),
      ]).then(([a, b]) => setData([...a, ...b])).finally(() => setLoading(false));
    } else {
      api(path).then(setData).catch(() => {}).finally(() => setLoading(false));
    }
  }, [tab]);

  const togglePartnerStatus = async (pid: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    try {
      await api(`/delivery/partners/${pid}`, { method: 'PUT', body: { status: newStatus } });
      const refreshed = await api('/delivery/partners');
      setData(refreshed);
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const saveCommission = async () => {
    if (!commission) return;
    setSavingComm(true);
    try {
      await api('/delivery/settings', { method: 'PUT', body: commission });
      Alert.alert(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSavingComm(false);
  };

  if (!user || user.role !== 'admin') return null;

  const TABS = [
    { k: 'overview', l: lang === 'ar' ? 'نظرة عامة' : 'Overview', i: 'stats-chart' },
    { k: 'users', l: t('users'), i: 'people' },
    { k: 'orders', l: t('orders'), i: 'receipt' },
    { k: 'compliance', l: t('submissions'), i: 'shield-checkmark' },
    { k: 'commission', l: t('commissionRate'), i: 'cash' },
    { k: 'plans', l: t('vendorPlans'), i: 'diamond' },
    { k: 'ads', l: t('myAds'), i: 'megaphone' },
    { k: 'partners', l: lang === 'ar' ? 'شركاء التوصيل' : 'Partners', i: 'bicycle' },
    { k: 'banking', l: lang === 'ar' ? 'البنك' : 'Banking', i: 'card' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('adminDashboard')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8, paddingVertical: 8 }}>
        {TABS.map((x: any) => (
          <TouchableOpacity key={x.k} testID={`tab-${x.k}`} style={[styles.tab, tab === x.k && styles.tabActive]} onPress={() => setTab(x.k)}>
            <Ionicons name={x.i} size={14} color={tab === x.k ? colors.primaryText : colors.text} />
            <Text style={[styles.tabTxt, tab === x.k && { color: colors.primaryText }]}>{x.l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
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

        {loading && <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />}

        {tab === 'users' && data.map((u: any) => (
          <View key={u.id} style={styles.row}>
            <Text style={styles.rowName}>{u.full_name}</Text>
            <Text style={styles.rowMeta}>{u.email} • {u.role}</Text>
          </View>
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

        {tab === 'commission' && commission && (
          <View style={{ gap: 12 }}>
            <View style={styles.commHero}>
              <MaterialCommunityIcons name="percent-circle" size={32} color={colors.primary} />
              <Text style={styles.commHeroTxt}>{lang === 'ar' ? 'إدارة عمولات التوصيل ورسوم المنصة' : 'Manage delivery commissions & platform fees'}</Text>
            </View>
            <Text style={styles.lbl}>{lang === 'ar' ? 'عمولة المنصة %' : 'Platform Fee %'}</Text>
            <TextInput testID="comm-platform" style={styles.input} value={String(commission.platform_fee_percent)} onChangeText={(v) => setCommission({ ...commission, platform_fee_percent: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.lbl}>{lang === 'ar' ? 'نسبة السائق %' : 'Driver Commission %'}</Text>
            <TextInput testID="comm-driver" style={styles.input} value={String(commission.driver_commission_percent)} onChangeText={(v) => setCommission({ ...commission, driver_commission_percent: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.lbl}>{lang === 'ar' ? 'الحد الأدنى للتوصيل $' : 'Min Delivery Fee $'}</Text>
            <TextInput testID="comm-min" style={styles.input} value={String(commission.minimum_delivery_fee)} onChangeText={(v) => setCommission({ ...commission, minimum_delivery_fee: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.lbl}>{lang === 'ar' ? 'سعر الكم $' : 'Per KM Rate $'}</Text>
            <TextInput testID="comm-km" style={styles.input} value={String(commission.per_km_rate)} onChangeText={(v) => setCommission({ ...commission, per_km_rate: parseFloat(v) || 0 })} keyboardType="numeric" />
            <TouchableOpacity testID="save-commission" style={styles.saveBtn} onPress={saveCommission} disabled={savingComm}>
              <Text style={styles.saveBtnTxt}>{savingComm ? '...' : t('save')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {tab === 'plans' && data.map((p: any) => (
          <View key={p.id} style={styles.row}>
            <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <MaterialCommunityIcons name="diamond-stone" size={18} color={colors.primary} />
              <Text style={styles.rowName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
            </View>
            <Text style={styles.rowMeta}>{p.tier} • ${p.price}/{p.frequency} • {p.max_products} products • {p.max_ads} ads</Text>
            {p.featured_listing && <Text style={[styles.rowMeta, { color: colors.primary }]}>★ {t('featured')}</Text>}
          </View>
        ))}

        {tab === 'ads' && data.map((a: any) => (
          <View key={a.id} style={styles.row}>
            <Text style={styles.rowName}>{lang === 'ar' && a.title_ar ? a.title_ar : a.title}</Text>
            <Text style={styles.rowMeta}>{a.vendor_name} • {a.placement} • {a.status}</Text>
            <Text style={styles.rowMeta}>{a.impressions} {t('impressions')} • {a.clicks} {t('clicks')} • ${a.spent} {lang === 'ar' ? 'أُنفق' : 'spent'}</Text>
          </View>
        ))}

        {tab === 'partners' && data.map((p: any) => (
          <View key={p.id} style={styles.row}>
            <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <MaterialCommunityIcons name="truck" size={18} color={p.status === 'active' ? colors.primary : colors.textMuted} />
              <Text style={styles.rowName}>{p.company_name}</Text>
              <View style={[styles.statusPill, { backgroundColor: p.status === 'active' ? colors.primary + '33' : p.status === 'pending' ? '#FFB34733' : '#FF6B6B33' }]}>
                <Text style={[styles.statusPillTxt, { color: p.status === 'active' ? colors.primary : p.status === 'pending' ? '#FFB347' : '#FF6B6B' }]}>{p.status}</Text>
              </View>
            </View>
            <Text style={styles.rowMeta}>{p.city}, {p.country} • Fleet: {p.fleet_size}</Text>
            <Text style={styles.rowMeta}>{lang === 'ar' ? 'العمولة' : 'Commission'}: {p.commission_percent}% • {lang === 'ar' ? 'متوسط الوقت' : 'Avg time'}: {p.avg_delivery_time_minutes}min • ⭐ {p.rating.toFixed(1)}</Text>
            <Text style={styles.rowMeta}>{lang === 'ar' ? 'التغطية' : 'Coverage'}: {(p.coverage_cities || []).join(', ')}</Text>
            <Text style={styles.rowMeta}>{lang === 'ar' ? 'إجمالي التوصيلات' : 'Total Deliveries'}: {p.total_deliveries}</Text>
            <TouchableOpacity testID={`toggle-partner-${p.id}`} style={[styles.toggleBtn, p.status !== 'active' && { backgroundColor: colors.primary }]} onPress={() => togglePartnerStatus(p.id, p.status)}>
              <Text style={[styles.toggleBtnTxt, p.status !== 'active' && { color: colors.primaryText }]}>
                {p.status === 'active' ? (lang === 'ar' ? 'تعليق' : 'Suspend') : (lang === 'ar' ? 'تفعيل' : 'Activate')}
              </Text>
            </TouchableOpacity>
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
  row: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8, gap: 4 },
  rowName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  rowMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  rowMsg: { color: colors.text, fontSize: 12, marginTop: 6, fontStyle: 'italic' },
  commHero: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary + '55' },
  commHeroTxt: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  lbl: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 14 },
  saveBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center', marginTop: 8 },
  saveBtnTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 14 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusPillTxt: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  toggleBtn: { marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.cardHi, alignSelf: 'flex-start' },
  toggleBtnTxt: { color: colors.text, fontSize: 12, fontWeight: '800' },
});
