import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ImageBackground, Pressable, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Index() {
  const router = useRouter();
  const { t, lang, change, isRTL } = useI18n();
  const { user } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.topbar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={[styles.brand, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.logoMark}><Text style={styles.logoMarkTxt}>ط</Text></View>
            <View>
              <Text style={styles.brandTxt}>{t('appName')}</Text>
              <Text style={styles.brandSub}>{lang === 'en' ? 'الطيّب' : 'Tayyib'}</Text>
            </View>
          </View>
          <Pressable testID="lang-toggle-btn" onPress={() => change(lang === 'en' ? 'ar' : 'en')} style={styles.langBtn}>
            <Ionicons name="language" size={16} color={colors.text} />
            <Text style={styles.langBtnTxt}>{lang === 'en' ? 'العربية' : 'EN'}</Text>
          </Pressable>
        </View>

        <ImageBackground
          source={{ uri: 'https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=1600' }}
          style={styles.hero} imageStyle={{ borderRadius: radius.xl, opacity: 0.6 }}>
          <View style={styles.heroOverlay} />
          <View style={styles.heroInner}>
            <View style={styles.pill}><Text style={styles.pillTxt}>{t('tagline')}</Text></View>
            <Text style={[styles.heroTitle, isRTL && { textAlign: 'right' }]}>{t('heroTitle')}</Text>
            <Text style={[styles.heroSub, isRTL && { textAlign: 'right' }]}>{t('heroSub')}</Text>
            <TouchableOpacity testID="explore-marketplace-btn" style={styles.ctaPrimary} onPress={() => router.push('/marketplace')}>
              <Text style={styles.ctaPrimaryTxt}>{t('discover')}</Text>
              <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={18} color={colors.primaryText} />
            </TouchableOpacity>
          </View>
        </ImageBackground>

        <TouchableOpacity testID="compliance-cta" style={styles.complianceCard} onPress={() => router.push('/compliance')}>
          <View style={{ flex: 1 }}>
            <View style={[styles.complianceTag, isRTL && { alignSelf: 'flex-end' }]}>
              <Ionicons name="shield-checkmark" size={12} color={colors.bg} />
              <Text style={styles.complianceTagTxt}>OFFICIAL</Text>
            </View>
            <Text style={[styles.complianceTitle, isRTL && { textAlign: 'right' }]}>{t('cta_compliance')}</Text>
            <Text style={[styles.complianceSub, isRTL && { textAlign: 'right' }]}>{t('cta_compliance_sub')}</Text>
          </View>
          <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={28} color={colors.primary} />
        </TouchableOpacity>

        <Text style={[styles.section, isRTL && { textAlign: 'right' }]}>{t('categories')}</Text>
        <View style={[styles.catRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {([
            { k: 'farm', label: t('farms'), icon: 'leaf', img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400' },
            { k: 'bakery', label: t('bakeries'), icon: 'restaurant', img: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=400' },
            { k: 'supermarket', label: t('supermarkets'), icon: 'fish', img: 'https://images.unsplash.com/photo-1535140728325-a4d3707eee94?w=400' },
            { k: 'store', label: t('stores'), icon: 'restaurant', img: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=400' },
          ] as any).map((c: any) => (
            <TouchableOpacity testID={`cat-${c.k}`} key={c.k} style={styles.catCard}
              onPress={() => router.push({ pathname: '/marketplace', params: { type: c.k } })}>
              <Image source={{ uri: c.img }} style={styles.catImg} />
              <View style={styles.catOverlay} />
              <Text style={styles.catTxt}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ paddingHorizontal: space.lg, gap: 12 }}>
          <TouchableOpacity testID="search-cta" style={styles.linkCard} onPress={() => router.push('/search')}>
            <Ionicons name="search" size={22} color={colors.accent} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('search')}</Text>
              <Text style={styles.linkSub}>{t('searchPlaceholder')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="favorites-cta" style={styles.linkCard} onPress={() => router.push('/favorites')}>
            <Ionicons name="heart" size={22} color={colors.danger} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('favorites')}</Text>
              <Text style={styles.linkSub}>{t('products')} • {t('recipes')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="notifications-cta" style={styles.linkCard} onPress={() => router.push('/notifications')}>
            <Ionicons name="notifications" size={22} color={colors.accent} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('notifications')}</Text>
              <Text style={styles.linkSub}>{t('orders')} • {t('delivered')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="recipes-cta" style={styles.linkCard} onPress={() => router.push('/recipes')}>
            <Ionicons name="book" size={22} color={colors.accent} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('recipes')}</Text>
              <Text style={styles.linkSub}>{t('ingredients')} • {t('steps')} • {t('relatedProducts')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="subscriptions-cta" style={styles.linkCard} onPress={() => router.push('/subscriptions')}>
            <Ionicons name="cube" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('subscriptions')}</Text>
              <Text style={styles.linkSub}>{t('weeklyBoxes')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="community-cta" style={styles.linkCard} onPress={() => router.push('/community')}>
            <Ionicons name="people" size={22} color={colors.accent} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('community')}</Text>
              <Text style={styles.linkSub}>{t('stories')} • {t('comments')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="locator-cta" style={styles.linkCard} onPress={() => router.push('/store-locator')}>
            <Ionicons name="map" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('storeLocator')}</Text>
              <Text style={styles.linkSub}>{t('searchCity')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="ai-cta" style={styles.linkCard} onPress={() => router.push('/ai-coach')}>
            <Ionicons name="sparkles" size={22} color={colors.accent} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('aiAnalyzer')}</Text>
              <Text style={styles.linkSub}>{t('calories')} • {t('protein')} • {t('qualityGrade')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="cart-cta" style={styles.linkCard} onPress={() => router.push('/cart')}>
            <Ionicons name="bag-handle" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{t('yourCart')}</Text>
              <Text style={styles.linkSub}>{t('retail')} / {t('wholesale')} • {t('online')} / {t('cod')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          <TouchableOpacity testID="profile-cta" style={styles.linkCard} onPress={() => router.push(user ? '/profile' : '/auth/login')}>
            <Ionicons name="person-circle" size={22} color={colors.text} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.linkTitle}>{user ? user.full_name : t('login')}</Text>
              <Text style={styles.linkSub}>{user ? user.role : t('noAccount')}</Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.textDim} />
          </TouchableOpacity>

          {user?.role === 'vendor' && (
            <TouchableOpacity testID="vendor-dash-cta" style={[styles.linkCard, { borderColor: colors.accent, borderWidth: 1 }]} onPress={() => router.push('/vendor-dashboard')}>
              <Ionicons name="storefront" size={22} color={colors.accent} />
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={styles.linkTitle}>{t('vendorDashboard')}</Text>
                <Text style={styles.linkSub}>{t('myStore')} • {t('products')}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.accent} />
            </TouchableOpacity>
          )}

          {user?.role === 'delivery' && (
            <TouchableOpacity testID="delivery-cta" style={[styles.linkCard, { borderColor: colors.accent, borderWidth: 1 }]} onPress={() => router.push('/delivery-dashboard')}>
              <Ionicons name="bicycle" size={22} color={colors.accent} />
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={styles.linkTitle}>{t('deliveryDashboard')}</Text>
                <Text style={styles.linkSub}>{t('availableOrders')} • {t('myDeliveries')}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.accent} />
            </TouchableOpacity>
          )}

          {user?.role === 'admin' && (
            <TouchableOpacity testID="admin-cta" style={[styles.linkCard, { borderColor: colors.primary, borderWidth: 1 }]} onPress={() => router.push('/admin')}>
              <Ionicons name="shield" size={22} color={colors.primary} />
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={styles.linkTitle}>{t('adminDashboard')}</Text>
                <Text style={styles.linkSub}>{t('users')} • {t('orders')} • {t('submissions')}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topbar: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  brand: { alignItems: 'center', gap: 10 },
  logoMark: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoMarkTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 22 },
  brandTxt: { color: colors.text, fontSize: 22, fontWeight: '800', marginHorizontal: 8 },
  brandSub: { color: colors.textMuted, fontSize: 11, marginHorizontal: 8 },
  langBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full },
  langBtnTxt: { color: colors.text, fontSize: 13, fontWeight: '600' },
  hero: { marginHorizontal: space.lg, height: 320, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#1d2820', justifyContent: 'flex-end' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.55)', borderRadius: radius.xl },
  heroInner: { padding: space.lg, gap: 10 },
  pill: { alignSelf: 'flex-start', backgroundColor: 'rgba(159,232,112,0.18)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1, borderColor: colors.primary },
  pillTxt: { color: colors.primary, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  heroTitle: { color: colors.text, fontSize: 30, fontWeight: '900', lineHeight: 34 },
  heroSub: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  ctaPrimary: { marginTop: 8, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 12, borderRadius: radius.full },
  ctaPrimaryTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 14 },
  complianceCard: { marginHorizontal: space.lg, marginTop: space.lg, padding: space.lg, backgroundColor: colors.card, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', borderLeftWidth: 4, borderLeftColor: colors.primary },
  complianceTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 8 },
  complianceTagTxt: { color: colors.bg, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  complianceTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  complianceSub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', paddingHorizontal: space.lg, marginTop: space.xl, marginBottom: space.md },
  catRow: { paddingHorizontal: space.lg, gap: 10, marginBottom: space.lg },
  catCard: { flex: 1, height: 110, borderRadius: radius.md, overflow: 'hidden', position: 'relative' },
  catImg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  catOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.55)' },
  catTxt: { position: 'absolute', bottom: 8, left: 8, right: 8, color: colors.text, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  linkCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center' },
  linkTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  linkSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
