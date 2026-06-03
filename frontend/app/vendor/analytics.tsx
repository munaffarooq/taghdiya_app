import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useAuthGuard } from '../../src/useAuthGuard';
import { colors, radius, space } from '../../src/theme';

export default function VendorAnalytics() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { api, user } = useAuth();
  const guard = useAuthGuard({ roles: ['vendor', 'admin'] });
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!guard.ready || !user) return;
    api('/vendor/analytics').then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [guard.ready, user]);

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primary} />
    </SafeAreaView>
  );

  if (!data?.has_store) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Analytics</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={{ padding: 40, alignItems: 'center' }}>
        <Text style={{ color: colors.textDim }}>{lang === 'ar' ? 'أنشئ متجرك أولاً' : 'Create your store first'}</Text>
      </View>
    </SafeAreaView>
  );

  const max = Math.max(1, ...((data.daily_sales_7d || []).map((d: any) => d.sales)));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{lang === 'ar' ? 'تحليلات المتجر' : 'Store Analytics'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, gap: 14, paddingBottom: 60 }}>
        {/* KPIs */}
        <View style={[{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }]}>
          <KPI icon="cash-multiple" color="#9FE870" label={lang === 'ar' ? 'المبيعات' : 'Sales'} value={`$${data.total_sales}`} />
          <KPI icon="receipt" color="#E8B86C" label={lang === 'ar' ? 'الطلبات' : 'Orders'} value={data.total_orders} />
          <KPI icon="cube-outline" color="#7BBED8" label={lang === 'ar' ? 'منتجات' : 'Products'} value={data.total_products} />
          <KPI icon="star" color="#FFB347" label={t('reviews')} value={data.review_count} />
          <KPI icon="heart" color="#FF6B6B" label={lang === 'ar' ? 'متابعون' : 'Followers'} value={data.favorites_vendor} />
          <KPI icon="eye" color="#D87BC7" label={t('impressions')} value={data.ad_impressions} />
        </View>

        {/* SALES CHART (last 7 days) */}
        <View style={styles.card}>
          <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 10 }]}>
            <MaterialCommunityIcons name="chart-bar" size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>{lang === 'ar' ? 'مبيعات آخر 7 أيام' : 'Last 7 Days Sales'}</Text>
          </View>
          <View style={[{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 120, marginTop: 8 }]}>
            {(data.daily_sales_7d || []).map((d: any, i: number) => {
              const h = (d.sales / max) * 100;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <Text style={styles.barVal}>${d.sales.toFixed(0)}</Text>
                  <View style={[styles.bar, { height: Math.max(4, h), backgroundColor: d.sales > 0 ? colors.primary : colors.border }]} />
                  <Text style={styles.barLbl}>{d.date.slice(5)}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* TOP PRODUCTS */}
        <View style={styles.card}>
          <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 10 }]}>
            <MaterialCommunityIcons name="trophy" size={18} color={colors.accent} />
            <Text style={styles.cardTitle}>{lang === 'ar' ? 'الأكثر مبيعاً' : 'Best Sellers'}</Text>
          </View>
          {(data.top_products || []).length === 0 && <Text style={styles.empty}>{lang === 'ar' ? 'لا توجد مبيعات بعد' : 'No sales yet'}</Text>}
          {(data.top_products || []).map((p: any, i: number) => (
            <View key={p.product_id} style={[styles.prodRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={[styles.rank, i === 0 && { backgroundColor: '#FFD700' }, i === 1 && { backgroundColor: '#C0C0C0' }, i === 2 && { backgroundColor: '#CD7F32' }]}>
                <Text style={styles.rankTxt}>#{i + 1}</Text>
              </View>
              {p.image_url && <Image source={{ uri: p.image_url }} style={styles.prodImg} />}
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={styles.prodName} numberOfLines={1}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                <Text style={styles.prodMeta}>{p.qty} {lang === 'ar' ? 'وحدة' : 'sold'} • ${p.revenue.toFixed(2)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* AD PERFORMANCE */}
        {data.ad_impressions > 0 && (
          <View style={styles.card}>
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 10 }]}>
              <MaterialCommunityIcons name="bullhorn" size={18} color="#D87BC7" />
              <Text style={styles.cardTitle}>{lang === 'ar' ? 'أداء الإعلانات' : 'Ad Performance'}</Text>
            </View>
            <View style={[{ flexDirection: 'row', gap: 20 }]}>
              <View><Text style={styles.adVal}>{data.ad_impressions}</Text><Text style={styles.adLbl}>{t('impressions')}</Text></View>
              <View><Text style={styles.adVal}>{data.ad_clicks}</Text><Text style={styles.adLbl}>{t('clicks')}</Text></View>
              <View><Text style={styles.adVal}>{data.ad_impressions > 0 ? ((data.ad_clicks / data.ad_impressions) * 100).toFixed(1) : 0}%</Text><Text style={styles.adLbl}>CTR</Text></View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const KPI = ({ icon, color, label, value }: any) => (
  <View style={[styles.kpi, { borderColor: color + '55' }]}>
    <MaterialCommunityIcons name={icon} size={20} color={color} />
    <Text style={[styles.kpiVal, { color }]}>{value}</Text>
    <Text style={styles.kpiLbl}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderColor: colors.border },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  kpi: { width: '47%', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, gap: 6 },
  kpiVal: { fontSize: 22, fontWeight: '900' },
  kpiLbl: { color: colors.textDim, fontSize: 11 },
  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  bar: { width: '70%', borderRadius: 4, marginTop: 'auto' },
  barVal: { color: colors.primary, fontSize: 9, fontWeight: '700' },
  barLbl: { color: colors.textMuted, fontSize: 9 },
  empty: { color: colors.textMuted, textAlign: 'center', padding: 20, fontSize: 12 },
  prodRow: { alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border },
  rank: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center' },
  rankTxt: { color: colors.text, fontSize: 10, fontWeight: '900' },
  prodImg: { width: 36, height: 36, borderRadius: 8, marginHorizontal: 8 },
  prodName: { color: colors.text, fontSize: 13, fontWeight: '700' },
  prodMeta: { color: colors.textDim, fontSize: 11 },
  adVal: { color: colors.text, fontSize: 20, fontWeight: '900' },
  adLbl: { color: colors.textDim, fontSize: 11 },
});
