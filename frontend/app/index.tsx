import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ImageBackground, Pressable, Image, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Index() {
  const router = useRouter();
  const { t, lang, change, isRTL } = useI18n();
  const { user } = useAuth();
  const [ads, setAds] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${API}/api/ads/featured?placement=home_featured`).then(r => r.json()).then(setAds).catch(() => {});
    fetch(`${API}/api/vendors`).then(r => r.json()).then(d => setVendors((d || []).slice(0, 6))).catch(() => {});
  }, []);

  const CATEGORIES: any[] = [
    { k: 'farm', label: t('farms'), labelEn: 'Farms & Oils', icon: 'sprout', color: '#9FE870', img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800' },
    { k: 'bakery', label: t('bakeries'), labelEn: 'Bakeries', icon: 'bread-slice', color: '#E8B86C', img: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=800' },
    { k: 'supermarket', label: t('supermarkets'), labelEn: 'Fish & Sea', icon: 'fish', color: '#7BBED8', img: 'https://images.unsplash.com/photo-1535140728325-a4d3707eee94?w=800' },
    { k: 'store', label: t('stores'), labelEn: 'Meat & Halal', icon: 'food-steak', color: '#D87B7B', img: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=800' },
  ];

  const QUICK_ACTIONS: any[] = [
    { route: '/search', label: t('search'), icon: 'magnify', color: '#9FE870' },
    { route: '/favorites', label: t('favorites'), icon: 'heart', color: '#FF6B6B' },
    { route: '/cart', label: t('cart'), icon: 'cart-outline', color: '#E8B86C' },
    { route: '/notifications', label: t('notifications'), icon: 'bell-outline', color: '#7BBED8' },
  ];

  const FEATURES: any[] = [
    { route: '/marketplace', icon: 'storefront-outline', label: t('marketplace'), sub: t('featuredVendors'), color: colors.primary },
    { route: '/recipes', icon: 'silverware-fork-knife', label: t('recipes'), sub: t('ingredients'), color: colors.accent },
    { route: '/store-locator', icon: 'map-marker-radius', label: t('storeLocator'), sub: t('searchCity'), color: '#7BBED8' },
    { route: '/community', icon: 'forum-outline', label: t('community'), sub: t('stories'), color: '#D87BC7' },
    { route: '/subscriptions', icon: 'package-variant', label: t('foodBoxes'), sub: t('foodBoxesSub'), color: '#9FE870' },
    { route: '/delivery-partnership', icon: 'truck-delivery', label: lang === 'ar' ? 'شراكة التوصيل' : 'Delivery Partners', sub: lang === 'ar' ? 'انضم كشركة توصيل' : 'Join as delivery company', color: '#E8B86C' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ paddingBottom: 0 }} showsVerticalScrollIndicator={false}>
        {/* ========== PINNED TOP ACCESS (after header) ========== */}
        <View style={styles.topPinned}>
          <View style={[styles.topPinnedGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity testID="top-vendor-plans" style={styles.topPin} onPress={() => router.push('/vendor-plans')}>
              <View style={[styles.topPinIcon, { backgroundColor: colors.primary + '22', borderColor: colors.primary }]}>
                <MaterialCommunityIcons name="storefront-plus" size={20} color={colors.primary} />
              </View>
              <Text style={styles.topPinLabel} numberOfLines={2}>{t('vendorPlans')}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="top-regulatory" style={styles.topPin} onPress={() => router.push('/compliance')}>
              <View style={[styles.topPinIcon, { backgroundColor: colors.accent + '22', borderColor: colors.accent }]}>
                <MaterialCommunityIcons name="shield-star" size={20} color={colors.accent} />
              </View>
              <Text style={styles.topPinLabel} numberOfLines={2}>{lang === 'ar' ? 'للهيئات الرسمية' : 'Regulatory Authorities'}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="top-admin-dash" style={styles.topPin} onPress={() => router.push('/admin')}>
              <View style={[styles.topPinIcon, { backgroundColor: '#7BBED822', borderColor: '#7BBED8' }]}>
                <MaterialCommunityIcons name="view-dashboard" size={20} color="#7BBED8" />
              </View>
              <Text style={styles.topPinLabel} numberOfLines={2}>{t('adminDashboard')}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="top-platform-admin" style={styles.topPin} onPress={() => router.push(user ? '/profile' : '/auth/login')}>
              <View style={[styles.topPinIcon, { backgroundColor: '#D87BC722', borderColor: '#D87BC7' }]}>
                <MaterialCommunityIcons name="account-cog" size={20} color="#D87BC7" />
              </View>
              <Text style={styles.topPinLabel} numberOfLines={2}>{lang === 'ar' ? 'مدير المنصة' : 'Platform Admin'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ========== HERO ========== */}
        <ImageBackground
          source={{ uri: 'https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=1600' }}
          style={styles.hero} imageStyle={{ borderRadius: radius.xl }}>
          <View style={styles.heroOverlay} />
          <View style={styles.heroInner}>
            <View style={styles.pill}><Text style={styles.pillTxt}>{t('tagline')}</Text></View>
            <Text style={[styles.heroTitle, isRTL && { textAlign: 'right' }]}>{t('heroTitle')}</Text>
            <Text style={[styles.heroSub, isRTL && { textAlign: 'right' }]}>{t('heroSub')}</Text>
            <TouchableOpacity testID="explore-marketplace-btn" style={styles.ctaPrimary} onPress={() => router.push('/marketplace')}>
              <Text style={styles.ctaPrimaryTxt}>{t('discover')}</Text>
              <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={16} color={colors.primaryText} />
            </TouchableOpacity>
          </View>
        </ImageBackground>

        {/* ========== AI FEATURE HIGHLIGHT (Big & Bold) ========== */}
        <TouchableOpacity testID="ai-hero-card" style={styles.aiCard} onPress={() => router.push('/ai-coach')}>
          <ImageBackground
            source={{ uri: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1200' }}
            style={styles.aiCardBg} imageStyle={{ borderRadius: radius.lg }}>
            <View style={styles.aiCardOverlay} />
            <View style={styles.aiCardInner}>
              <View style={[styles.aiBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <MaterialCommunityIcons name="brain" size={14} color={colors.bg} />
                <Text style={styles.aiBadgeTxt}>AI POWERED</Text>
              </View>
              <Text style={[styles.aiCardTitle, isRTL && { textAlign: 'right' }]}>{t('aiFeature')}</Text>
              <Text style={[styles.aiCardSub, isRTL && { textAlign: 'right' }]}>{t('aiFeatureSub')}</Text>
              <View style={[styles.aiStats, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={styles.aiStat}><MaterialCommunityIcons name="fire" size={16} color={colors.primary} /><Text style={styles.aiStatTxt}>{t('calories')}</Text></View>
                <View style={styles.aiStat}><MaterialCommunityIcons name="dumbbell" size={16} color={colors.primary} /><Text style={styles.aiStatTxt}>{t('protein')}</Text></View>
                <View style={styles.aiStat}><MaterialCommunityIcons name="star-four-points" size={16} color={colors.primary} /><Text style={styles.aiStatTxt}>{t('qualityGrade')}</Text></View>
              </View>
              <View style={styles.aiCta}>
                <Text style={styles.aiCtaTxt}>{t('tryFreeAi')}</Text>
                <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={16} color={colors.primaryText} />
              </View>
            </View>
          </ImageBackground>
        </TouchableOpacity>

        {/* ========== QUICK ACTIONS (Icons Row) ========== */}
        <View style={[styles.quickRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {QUICK_ACTIONS.map(qa => (
            <TouchableOpacity key={qa.route} testID={`qa-${qa.route.slice(1)}`} style={styles.quickItem} onPress={() => router.push(qa.route as any)}>
              <View style={[styles.quickIcon, { backgroundColor: qa.color + '22', borderColor: qa.color + '55' }]}>
                <MaterialCommunityIcons name={qa.icon as any} size={22} color={qa.color} />
              </View>
              <Text style={styles.quickLabel}>{qa.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ========== SPONSORED ADS ========== */}
        {ads.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }]}>
                <MaterialCommunityIcons name="bullhorn" size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>{t('sponsored')}</Text>
              </View>
            </View>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: space.lg, gap: 12 }}
              data={ads}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity testID={`ad-${item.id}`} style={styles.adCard}
                  onPress={() => {
                    fetch(`${API}/api/ads/${item.id}/click`, { method: 'POST' }).catch(() => {});
                    router.push(item.target_type === 'vendor' ? `/vendor/${item.target_id}` : `/product/${item.target_id}`);
                  }}>
                  <ImageBackground source={{ uri: item.image_url }} style={styles.adBg} imageStyle={{ borderRadius: radius.md }}>
                    <View style={styles.adOverlay} />
                    <View style={styles.adTag}><Text style={styles.adTagTxt}>{t('sponsoredAd')}</Text></View>
                    <View style={styles.adInner}>
                      <Text style={styles.adTitle}>{lang === 'ar' && item.title_ar ? item.title_ar : item.title}</Text>
                      <Text style={styles.adVendor}>{lang === 'ar' && item.vendor_name_ar ? item.vendor_name_ar : item.vendor_name}</Text>
                    </View>
                  </ImageBackground>
                </TouchableOpacity>
              )}
            />
          </>
        )}

        {/* ========== CATEGORIES ========== */}
        <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.sectionTitle}>{t('categories')}</Text>
          <TouchableOpacity onPress={() => router.push('/marketplace')}>
            <Text style={styles.sectionLink}>{t('browseAll')}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.catGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {CATEGORIES.map(c => (
            <TouchableOpacity testID={`cat-${c.k}`} key={c.k} style={styles.catCard}
              onPress={() => router.push({ pathname: '/marketplace', params: { type: c.k } })}>
              <ImageBackground source={{ uri: c.img }} style={styles.catImg} imageStyle={{ borderRadius: radius.md }}>
                <View style={[styles.catOverlay]} />
                <View style={[styles.catIconBg, { backgroundColor: c.color + 'EE' }]}>
                  <MaterialCommunityIcons name={c.icon as any} size={18} color={colors.bg} />
                </View>
                <Text style={styles.catTxt}>{c.label}</Text>
              </ImageBackground>
            </TouchableOpacity>
          ))}
        </View>

        {/* ========== FEATURED VENDORS ========== */}
        {vendors.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.sectionTitle}>{t('featuredVendors')}</Text>
              <TouchableOpacity onPress={() => router.push('/marketplace')}>
                <Text style={styles.sectionLink}>{t('browseAll')}</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: space.lg, gap: 12 }}
              data={vendors}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity testID={`vendor-${item.id}`} style={styles.vendorCard}
                  onPress={() => router.push(`/vendor/${item.id}`)}>
                  <Image source={{ uri: item.cover_url || item.logo_url }} style={styles.vendorImg} />
                  <View style={{ padding: 10 }}>
                    <Text numberOfLines={1} style={styles.vendorName}>{lang === 'ar' && item.name_ar ? item.name_ar : item.name}</Text>
                    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }]}>
                      <Ionicons name="star" size={11} color={colors.accent} />
                      <Text style={styles.vendorMeta}>{item.rating?.toFixed?.(1) || '—'} • {item.city}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            />
          </>
        )}

        {/* ========== EXPLORE ALL FEATURES (Grid) ========== */}
        <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.sectionTitle}>{t('exploreAll')}</Text>
        </View>
        <View style={[styles.featGrid]}>
          {FEATURES.map(f => (
            <TouchableOpacity testID={`feat-${f.route.replace(/\//g, '-')}`} key={f.route}
              style={styles.featCard} onPress={() => router.push(f.route as any)}>
              <View style={[styles.featIconBg, { backgroundColor: f.color + '1F', borderColor: f.color + '55' }]}>
                <MaterialCommunityIcons name={f.icon as any} size={22} color={f.color} />
              </View>
              <Text style={[styles.featLabel, isRTL && { textAlign: 'right' }]} numberOfLines={1}>{f.label}</Text>
              <Text style={[styles.featSub, isRTL && { textAlign: 'right' }]} numberOfLines={2}>{f.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ========== FOR VENDORS BANNER ========== */}
        <TouchableOpacity testID="vendor-plans-cta" style={styles.vendorBanner} onPress={() => router.push('/vendor-plans')}>
          <View style={[styles.vbInner, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.vbIcon]}>
              <MaterialCommunityIcons name="storefront-plus" size={28} color={colors.bg} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <View style={[styles.vbTag, isRTL && { alignSelf: 'flex-end' }]}>
                <Text style={styles.vbTagTxt}>{t('forVendors')}</Text>
              </View>
              <Text style={[styles.vbTitle, isRTL && { textAlign: 'right' }]}>{t('vendorPlans')}</Text>
              <Text style={[styles.vbSub, isRTL && { textAlign: 'right' }]}>{t('vendorPlansSub')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={22} color={colors.primary} />
          </View>
        </TouchableOpacity>

        {/* ========== REGULATORY COMPLIANCE BANNER (must remain prominent) ========== */}
        <TouchableOpacity testID="compliance-cta" style={[styles.vendorBanner, { borderColor: colors.accent + '88' }]} onPress={() => router.push('/compliance')}>
          <View style={[styles.vbInner, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.vbIcon, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons name="shield-star" size={28} color={colors.bg} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <View style={[styles.vbTag, { backgroundColor: colors.accent + '33' }, isRTL && { alignSelf: 'flex-end' }]}>
                <Text style={[styles.vbTagTxt, { color: colors.accent }]}>{lang === 'ar' ? 'للهيئات الرسمية' : 'OFFICIAL BODIES'}</Text>
              </View>
              <Text style={[styles.vbTitle, isRTL && { textAlign: 'right' }]}>{t('cta_compliance')}</Text>
              <Text style={[styles.vbSub, isRTL && { textAlign: 'right' }]}>{lang === 'ar' ? 'تواصل مع الجهات الرسمية للموافقات والتنظيم — نرد خلال 24 ساعة' : 'Government & regulatory bodies — contact us for approvals (24h response)'}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={22} color={colors.accent} />
          </View>
        </TouchableOpacity>

        {/* ========== ROLE-SPECIFIC DASHBOARDS ========== */}
        {user?.role === 'vendor' && (
          <TouchableOpacity testID="vendor-dash-cta" style={styles.dashCard} onPress={() => router.push('/vendor-dashboard')}>
            <View style={[styles.dashIcon, { backgroundColor: colors.accent + '22' }]}>
              <Ionicons name="storefront" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={[styles.dashTitle, isRTL && { textAlign: 'right' }]}>{t('vendorDashboard')}</Text>
              <Text style={[styles.dashSub, isRTL && { textAlign: 'right' }]}>{t('myStore')} • {t('products')} • {t('myAds')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>
        )}
        {user?.role === 'delivery' && (
          <TouchableOpacity testID="delivery-cta" style={styles.dashCard} onPress={() => router.push('/delivery-dashboard')}>
            <View style={[styles.dashIcon, { backgroundColor: '#7BBED822' }]}>
              <Ionicons name="bicycle" size={20} color="#7BBED8" />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={[styles.dashTitle, isRTL && { textAlign: 'right' }]}>{t('deliveryDashboard')}</Text>
              <Text style={[styles.dashSub, isRTL && { textAlign: 'right' }]}>{t('availableOrders')} • {t('earnings')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>
        )}
        {user?.role === 'admin' && (
          <TouchableOpacity testID="admin-cta" style={styles.dashCard} onPress={() => router.push('/admin')}>
            <View style={[styles.dashIcon, { backgroundColor: colors.primary + '22' }]}>
              <Ionicons name="shield" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={[styles.dashTitle, isRTL && { textAlign: 'right' }]}>{t('adminDashboard')}</Text>
              <Text style={[styles.dashSub, isRTL && { textAlign: 'right' }]}>{t('users')} • {t('orders')} • {t('submissions')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>
        )}

        {/* ========== PROFILE/AUTH ========== */}
        <TouchableOpacity testID="profile-cta" style={styles.dashCard} onPress={() => router.push(user ? '/profile' : '/auth/login')}>
          <View style={[styles.dashIcon, { backgroundColor: colors.card }]}>
            <Ionicons name="person-circle" size={20} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={[styles.dashTitle, isRTL && { textAlign: 'right' }]}>{user ? user.full_name : t('login')}</Text>
            <Text style={[styles.dashSub, isRTL && { textAlign: 'right' }]}>{user ? user.role : t('noAccount')}</Text>
          </View>
          <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
        </TouchableOpacity>

        <AppFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topbar: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  brand: { alignItems: 'center', gap: 10 },
  logoMark: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoMarkTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 22 },
  brandTxt: { color: colors.text, fontSize: 20, fontWeight: '800', marginHorizontal: 8 },
  brandSub: { color: colors.textMuted, fontSize: 11, marginHorizontal: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  langBtn: { backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  langBtnTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },

  hero: { marginHorizontal: space.lg, height: 300, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#1d2820', justifyContent: 'flex-end' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.55)', borderRadius: radius.xl },
  heroInner: { padding: space.lg, gap: 8 },
  pill: { alignSelf: 'flex-start', backgroundColor: 'rgba(159,232,112,0.18)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1, borderColor: colors.primary },
  pillTxt: { color: colors.primary, fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  heroTitle: { color: colors.text, fontSize: 26, fontWeight: '900', lineHeight: 30 },
  heroSub: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  ctaPrimary: { marginTop: 6, alignSelf: 'flex-start', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.full },
  ctaPrimaryTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 13 },

  aiCard: { marginHorizontal: space.lg, marginTop: space.lg, height: 200, borderRadius: radius.lg, overflow: 'hidden' },
  aiCardBg: { flex: 1, justifyContent: 'flex-end' },
  aiCardOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.72)', borderRadius: radius.lg },
  aiCardInner: { padding: space.md, gap: 6 },
  aiBadge: { alignSelf: 'flex-start', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  aiBadgeTxt: { color: colors.bg, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  aiCardTitle: { color: colors.text, fontSize: 19, fontWeight: '900' },
  aiCardSub: { color: colors.textDim, fontSize: 12, lineHeight: 16 },
  aiStats: { gap: 12, marginTop: 4 },
  aiStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aiStatTxt: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  aiCta: { alignSelf: 'flex-start', marginTop: 8, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full },
  aiCtaTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 12 },

  quickRow: { paddingHorizontal: space.lg, marginTop: space.lg, justifyContent: 'space-between' },
  quickItem: { alignItems: 'center', gap: 6, flex: 1 },
  quickIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  quickLabel: { color: colors.text, fontSize: 11, fontWeight: '600' },

  sectionHeader: { paddingHorizontal: space.lg, marginTop: space.lg, marginBottom: space.sm, justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  sectionLink: { color: colors.primary, fontSize: 12, fontWeight: '700' },

  adCard: { width: 260, height: 140, borderRadius: radius.md, overflow: 'hidden' },
  adBg: { flex: 1, justifyContent: 'flex-end' },
  adOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.55)', borderRadius: radius.md },
  adTag: { position: 'absolute', top: 8, right: 8, backgroundColor: colors.accent, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  adTagTxt: { color: colors.bg, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  adInner: { padding: 10 },
  adTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  adVendor: { color: colors.primary, fontSize: 11, fontWeight: '700', marginTop: 2 },

  catGrid: { paddingHorizontal: space.lg, gap: 10, flexWrap: 'wrap' },
  catCard: { width: '47%', height: 110, marginBottom: 10 },
  catImg: { flex: 1, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end' },
  catOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.45)', borderRadius: radius.md },
  catIconBg: { position: 'absolute', top: 10, left: 10, width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  catTxt: { color: colors.text, fontSize: 14, fontWeight: '800', padding: 10 },

  vendorCard: { width: 180, backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  vendorImg: { width: '100%', height: 110, backgroundColor: colors.cardHi },
  vendorName: { color: colors.text, fontSize: 13, fontWeight: '700' },
  vendorMeta: { color: colors.textDim, fontSize: 11 },

  featGrid: { paddingHorizontal: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featCard: { width: '47%', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  featIconBg: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 10 },
  featLabel: { color: colors.text, fontSize: 13, fontWeight: '800' },
  featSub: { color: colors.textDim, fontSize: 11, marginTop: 2, lineHeight: 14 },

  vendorBanner: { marginHorizontal: space.lg, marginTop: space.lg, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primary + '55', overflow: 'hidden' },
  vbInner: { padding: space.md, alignItems: 'center' },
  vbIcon: { width: 54, height: 54, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  vbTag: { alignSelf: 'flex-start', backgroundColor: colors.primary + '33', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginBottom: 4 },
  vbTagTxt: { color: colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  vbTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  vbSub: { color: colors.textDim, fontSize: 12, marginTop: 2, lineHeight: 16 },

  dashCard: { marginHorizontal: space.lg, marginTop: 10, padding: space.md, backgroundColor: colors.card, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  dashIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dashTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  dashSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },

  topPinned: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: 4 },
  topPinnedGrid: { justifyContent: 'space-between', gap: 8 },
  topPin: { flex: 1, backgroundColor: colors.card, paddingVertical: 12, paddingHorizontal: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', gap: 6, minHeight: 86 },
  topPinIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  topPinLabel: { color: colors.text, fontSize: 11, fontWeight: '800', textAlign: 'center', lineHeight: 13 },
});
