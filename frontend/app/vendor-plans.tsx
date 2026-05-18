import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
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

  const subscribe = async (planId: string) => {
    if (!token) { router.push('/auth/login'); return; }
    setSubscribing(planId);
    try {
      const r = await fetch(`${API}/api/vendor-plans/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan_id: planId, payment_method: 'online' })
      });
      if (r.ok) {
        Alert.alert(lang === 'ar' ? 'تم الاشتراك بنجاح' : 'Subscribed', lang === 'ar' ? 'تم تفعيل الخطة' : 'Plan activated');
        load();
      } else {
        const err = await r.json();
        Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', err.detail || 'Failed');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Network error');
    }
    setSubscribing(null);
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
                  onPress={() => subscribe(p.id)}>
                  <Text style={[styles.subBtnTxt, meta.popular && { color: colors.primaryText }]}>
                    {subscribing === p.id ? '...' : activeSub ? t('upgrade') : t('subscribeNow')}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        }
      </ScrollView>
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
});
