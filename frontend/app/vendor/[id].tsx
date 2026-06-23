import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';
import Reviews from '../../components/Reviews';
import Gallery from '../../components/Gallery';

export default function VendorDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, isRTL } = useI18n();
  const { api, user, token } = useAuth();
  const [data, setData] = useState<any>(null);
  const [stats, setStats] = useState<any>({ follower_count: 0, rating: 0, review_count: 0, product_count: 0, views_count: 0, is_following: false });
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const loadStats = async () => {
    try {
      // Manually attach Authorization header to stats so the backend can detect if logged-in user is_following
      const headers: any = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const r = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/vendors/${id}/stats`, { headers });
      const s = await r.json();
      setStats(s || {});
      setFollowing(!!s?.is_following);
    } catch (_e) { /* */ }
  };

  useEffect(() => {
    api(`/vendors/${id}`).then(setData).catch(() => {});
    loadStats();
    // Fire-and-forget vendor view tracker
    fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/track/view`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'vendor', id }),
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const toggleFollow = async () => {
    if (!user || !token) {
      Alert.alert(
        lang === 'ar' ? 'تسجيل الدخول مطلوب' : 'Login Required',
        lang === 'ar' ? 'يجب تسجيل الدخول لمتابعة البائع.' : 'You must be logged in to follow this vendor.',
        [
          { text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
          { text: lang === 'ar' ? 'تسجيل دخول' : 'Login', onPress: () => router.push('/auth/login' as any) },
        ]
      );
      return;
    }
    setFollowBusy(true);
    try {
      const r = await api(`/vendors/${id}/follow`, { method: 'POST', body: JSON.stringify({}) });
      setFollowing(!!r.following);
      setStats((s: any) => ({ ...s, follower_count: r.follower_count, is_following: !!r.following }));
    } catch (_e) { /* */ }
    setFollowBusy(false);
  };

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} /></SafeAreaView>;
  const v = data.vendor;
  const gallery = (v.gallery && v.gallery.length) ? v.gallery : [v.cover_url];
  const isOwner = user && user.id === v.owner_id;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.coverWrap}>
          <Gallery images={gallery} video={v.video_url} />
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.backFloat}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={{ padding: space.lg }}>
          <Text style={styles.name}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
          <Text style={styles.desc}>{lang === 'ar' && v.description_ar ? v.description_ar : v.description}</Text>

          {/* === Stats row (followers + rating + products + views) === */}
          <View style={[styles.statsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{stats.follower_count}</Text>
              <Text style={styles.statLbl}>{lang === 'ar' ? 'متابع' : 'Followers'}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: colors.accent }]}>⭐ {(stats.rating || 0).toFixed(1)}</Text>
              <Text style={styles.statLbl}>{stats.review_count} {lang === 'ar' ? 'تقييم' : 'reviews'}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{stats.product_count}</Text>
              <Text style={styles.statLbl}>{lang === 'ar' ? 'منتج' : 'Products'}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>👁️ {stats.views_count || 0}</Text>
              <Text style={styles.statLbl}>{lang === 'ar' ? 'مشاهدة' : 'Views'}</Text>
            </View>
          </View>

          {/* === Follow button === */}
          {!isOwner && (
            <TouchableOpacity
              testID="follow-btn"
              onPress={toggleFollow}
              disabled={followBusy}
              style={[styles.followBtn, following && styles.followingBtn]}
            >
              {followBusy ? <ActivityIndicator color={following ? colors.text : colors.primaryText} size="small" /> : (
                <>
                  <Ionicons
                    name={following ? 'checkmark-circle' : 'person-add'}
                    size={18}
                    color={following ? colors.primary : colors.primaryText}
                  />
                  <Text style={[styles.followBtnTxt, following && styles.followingBtnTxt]}>
                    {following
                      ? (lang === 'ar' ? '✓ مشترك' : '✓ Subscribed')
                      : (lang === 'ar' ? '+ متابعة' : '+ Follow')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
          {following && !isOwner && (
            <Text style={styles.followNote}>
              🔔 {lang === 'ar' ? 'سيصلك إشعار بكل منتج جديد يضيفه هذا البائع' : 'You will be notified of every new product this vendor adds'}
            </Text>
          )}

          <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.metaPill}><Ionicons name="location" size={12} color={colors.text} /><Text style={styles.metaPillTxt}>{v.city}, {v.country}</Text></View>
            {v.verified && <View style={styles.metaPill}><Ionicons name="checkmark-circle" size={12} color={colors.primary} /><Text style={[styles.metaPillTxt, { color: colors.primary }]}>{t('verified')}</Text></View>}
          </View>

          <Text style={styles.section}>{t('products')}</Text>
          <View style={{ gap: 12 }}>
            {data.products.map((p: any) => (
              <TouchableOpacity key={p.id} testID={`product-${p.id}`} style={styles.pCard}
                onPress={() => router.push(`/product/${p.id}`)}>
                <Image source={{ uri: p.image_url }} style={styles.pImg} />
                <View style={{ flex: 1, padding: 12 }}>
                  <Text style={styles.pName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                  <View style={[styles.pNutri, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={styles.nutriChip}><Text style={styles.nutriChipTxt}>{p.calories_per_100g} kcal</Text></View>
                    <View style={[styles.gradeChip, { backgroundColor: p.quality_grade >= 8 ? colors.primary : colors.accent }]}>
                      <Ionicons name="ribbon" size={11} color={colors.bg} />
                      <Text style={styles.gradeChipTxt}>{p.quality_grade}/10</Text>
                    </View>
                  </View>
                  <View style={[styles.pPriceRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={styles.pPrice}>${p.retail_price}</Text>
                    {p.wholesale_price > 0 && <Text style={styles.pWholesale}>{t('wholesale')}: ${p.wholesale_price}</Text>}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  coverWrap: { position: 'relative' },
  cover: { width: '100%', height: 220 },
  backFloat: { position: 'absolute', top: 14, left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 26, fontWeight: '900' },
  desc: { color: colors.textDim, fontSize: 14, marginTop: 6, lineHeight: 20 },
  metaRow: { gap: 8, marginTop: 12, flexWrap: 'wrap' as any },
  metaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full },
  metaPillTxt: { color: colors.text, fontSize: 12, fontWeight: '600' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: space.xl, marginBottom: space.md },
  pCard: { backgroundColor: colors.card, borderRadius: radius.md, flexDirection: 'row', overflow: 'hidden' },
  pImg: { width: 110, height: 110 },
  pName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  pNutri: { gap: 6, marginTop: 6 },
  nutriChip: { backgroundColor: colors.cardHi, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  nutriChipTxt: { color: colors.text, fontSize: 11, fontWeight: '600' },
  gradeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  gradeChipTxt: { color: colors.bg, fontSize: 11, fontWeight: '800' },
  pPriceRow: { gap: 12, alignItems: 'baseline', marginTop: 8 },
  pPrice: { color: colors.primary, fontSize: 16, fontWeight: '800' },
  pWholesale: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  // Stats row + follow button
  statsRow: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginTop: 14, alignItems: 'center' },
  statCol: { flex: 1, alignItems: 'center' },
  statSep: { width: 1, height: 30, backgroundColor: colors.border },
  statNum: { color: colors.text, fontSize: 16, fontWeight: '900' },
  statLbl: { color: colors.textDim, fontSize: 10, marginTop: 2, fontWeight: '700' },
  followBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 12, borderRadius: radius.full, marginTop: 12 },
  followingBtn: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.primary },
  followBtnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  followingBtnTxt: { color: colors.primary },
  followNote: { color: colors.textDim, fontSize: 11, marginTop: 6, fontStyle: 'italic', textAlign: 'center' },
});
