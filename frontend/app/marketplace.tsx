import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useResponsive } from '../src/responsive';
import { colors, radius, space } from '../src/theme';
import AppHeader from '../components/AppHeader';

// All business categories supported by the platform
const CATS = [
  { k: '',             ar: 'الكل',           en: 'All',             icon: 'grid' },
  { k: 'supermarket',  ar: 'سوبر ماركت',    en: 'Supermarkets',    icon: 'cart-variant' },
  { k: 'restaurant',   ar: 'مطاعم',         en: 'Restaurants',     icon: 'silverware-fork-knife' },
  { k: 'home_food',    ar: 'أكل بيتي',      en: 'Home-cooked',     icon: 'home-heart' },
  { k: 'farm',         ar: 'مزارع',         en: 'Farms',           icon: 'sprout' },
  { k: 'bakery',       ar: 'مخابز',         en: 'Bakeries',        icon: 'bread-slice' },
  { k: 'fruit',        ar: 'فواكه',         en: 'Fruit',           icon: 'fruit-cherries' },
  { k: 'store',        ar: 'متاجر عامة',   en: 'General stores',  icon: 'storefront' },
];

type View = 'products' | 'vendors';

export default function Marketplace() {
  const router = useRouter();
  const { type: initType, view: initView } = useLocalSearchParams<{ type?: string; view?: string }>();
  const { lang, isRTL } = useI18n();
  const { api } = useAuth();

  const [view, setView] = useState<View>((initView as View) || 'products');
  const [cat, setCat] = useState<string>(initType || '');
  const [search, setSearch] = useState<string>('');
  const [nearMe, setNearMe] = useState<boolean>(false);
  const [products, setProducts] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [vendorMap, setVendorMap] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [userCity, setUserCity] = useState<string>('');

  // Responsive product grid: 1 col on mobile (sm/md), 2 cols on tablet/desktop (lg+).
  // Matches user's spec: col-sm-12 col-md-12 col-lg-6
  const r = useResponsive();
  const productCardWidth: any = r.isDesktop || r.isTablet ? '48%' : '100%';

  // Auto-detect user city via IP (once on mount)
  useEffect(() => {
    fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/location/from-ip`)
      .then(r => r.json())
      .then(d => { if (d.city) setUserCity(d.city); })
      .catch(() => {});
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      // Always load vendors to enrich product cards + filter by category
      const vs = await api(`/vendors${cat ? `?type=${cat}` : ''}${search ? `${cat ? '&' : '?'}q=${encodeURIComponent(search)}` : ''}`);
      setVendors(vs);
      const map: Record<string, any> = {};
      vs.forEach((v: any) => { map[v.id] = v; });
      setVendorMap(map);

      // Load products. If category selected, filter products by vendor whose type matches.
      const allowedVendorIds = new Set(vs.map((v: any) => v.id));
      const ps = await api(`/products${search ? `?q=${encodeURIComponent(search)}` : ''}`);
      const filtered = cat ? ps.filter((p: any) => allowedVendorIds.has(p.vendor_id)) : ps;
      setProducts(filtered);
    } catch (e) { console.warn(e); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [cat, search]);

  // Filter by "Near Me" (matching userCity)
  const cityMatch = (s: string) => userCity && s && s.toLowerCase() === userCity.toLowerCase();
  const filteredVendors = nearMe ? vendors.filter((v: any) => cityMatch(v.city)) : vendors;
  const filteredProducts = nearMe
    ? products.filter((p: any) => { const v = vendorMap[p.vendor_id]; return v && cityMatch(v.city); })
    : products;

  // Sort vendors: prefer those in the user's city
  const sortedVendors = userCity
    ? [...filteredVendors].sort((a, b) => {
        const aMatch = (a.city || '').toLowerCase() === userCity.toLowerCase() ? 0 : 1;
        const bMatch = (b.city || '').toLowerCase() === userCity.toLowerCase() ? 0 : 1;
        return aMatch - bMatch;
      })
    : filteredVendors;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title={lang === 'ar' ? 'الصفحة العامة' : 'Public Page'} showBack />

      {/* Toggle: Products / Vendors */}
      <View style={[styles.toggleWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="view-products" style={[styles.toggleBtn, view === 'products' && styles.toggleActive]} onPress={() => setView('products')}>
          <Ionicons name="cube" size={14} color={view === 'products' ? colors.primaryText : colors.text} />
          <Text style={[styles.toggleTxt, view === 'products' && { color: colors.primaryText }]}>{lang === 'ar' ? 'المنتجات' : 'Products'}</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="view-vendors" style={[styles.toggleBtn, view === 'vendors' && styles.toggleActive]} onPress={() => setView('vendors')}>
          <Ionicons name="storefront" size={14} color={view === 'vendors' ? colors.primaryText : colors.text} />
          <Text style={[styles.toggleTxt, view === 'vendors' && { color: colors.primaryText }]}>{lang === 'ar' ? 'الموردون' : 'Vendors'}</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={[styles.searchWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Ionicons name="search" size={18} color={colors.textDim} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={lang === 'ar' ? 'ابحث عن منتج، مورد، مدينة...' : 'Search product, vendor, city...'}
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, isRTL && { textAlign: 'right' }]}
        />
        {userCity ? (
          <View style={[styles.locBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Ionicons name="location" size={11} color={colors.primary} />
            <Text style={styles.locTxt}>{userCity}</Text>
          </View>
        ) : null}
      </View>

      {/* Near Me toggle */}
      {userCity ? (
        <View style={{ paddingHorizontal: space.lg, paddingTop: 8 }}>
          <TouchableOpacity testID="near-me-toggle"
            style={[styles.nearBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }, nearMe && styles.nearBtnActive]}
            onPress={() => setNearMe(!nearMe)}>
            <Ionicons name={nearMe ? "navigate-circle" : "navigate-circle-outline"} size={18} color={nearMe ? colors.primaryText : colors.primary} />
            <Text style={[styles.nearBtnTxt, nearMe && { color: colors.primaryText }]}>
              {lang === 'ar' ? `الأقرب لي${nearMe ? ` (${userCity})` : ''}` : `Near me${nearMe ? ` (${userCity})` : ''}`}
            </Text>
            {nearMe && <Ionicons name="checkmark-circle" size={16} color={colors.primaryText} />}
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Category chips — fixed row of 64px with internal vertical padding for breathing room */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, height: 64 }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8, paddingVertical: 12, alignItems: 'center' }}>
        {CATS.map((c) => (
          <TouchableOpacity key={c.k || 'all'} testID={`cat-${c.k || 'all'}`}
            style={[styles.chip, cat === c.k && styles.chipActive]} onPress={() => setCat(c.k)}>
            <MaterialCommunityIcons name={c.icon as any} size={14} color={cat === c.k ? colors.primaryText : colors.primary} />
            <Text style={[styles.chipTxt, cat === c.k && { color: colors.primaryText }]}>{lang === 'ar' ? c.ar : c.en}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
          {/* ============ PRODUCTS VIEW (grid 2-col) ============ */}
          {view === 'products' && (
            <>
              <Text style={styles.sectionTitle}>
                {lang === 'ar' ? `كل المنتجات (${filteredProducts.length})` : `All Products (${filteredProducts.length})`}
                {nearMe && userCity && <Text style={{ color: colors.primary }}>{lang === 'ar' ? ` • ${userCity}` : ` • ${userCity}`}</Text>}
              </Text>
              {filteredProducts.length === 0 ? (
                <Text style={styles.empty}>{nearMe ? (lang === 'ar' ? `لا توجد منتجات في ${userCity}. جرب إيقاف فلتر "الأقرب لي"` : `No products in ${userCity}. Try disabling "Near me" filter`) : (lang === 'ar' ? 'لا توجد منتجات في هذا التصنيف' : 'No products in this category')}</Text>
              ) : (
                <View style={styles.grid}>
                  {filteredProducts.map((p: any) => {
                    const v = vendorMap[p.vendor_id];
                    return (
                      <TouchableOpacity key={p.id} testID={`prod-${p.id}`} style={[styles.prodCard, { width: productCardWidth }]}
                        onPress={() => router.push(`/product/${p.id}`)}>
                        {p.image_url ? (
                          <Image source={{ uri: p.image_url }} style={styles.prodImg} />
                        ) : (
                          <View style={[styles.prodImg, { alignItems: 'center', justifyContent: 'center' }]}>
                            <Ionicons name="image" size={28} color={colors.textDim} />
                          </View>
                        )}
                        <View style={{ padding: 8 }}>
                          <Text numberOfLines={2} style={styles.prodName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                          <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }]}>
                            <Ionicons name="star" size={11} color={colors.accent} />
                            <Text style={styles.prodMeta}>{(p.rating || 0).toFixed(1)} ({p.review_count || 0})</Text>
                          </View>
                          <Text style={styles.prodPrice}>${p.retail_price}</Text>
                          {v && (
                            <TouchableOpacity onPress={() => router.push(`/vendor/${v.id}` as any)}>
                              <Text style={styles.prodVendor} numberOfLines={1}>🏪 {lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}

          {/* ============ VENDORS VIEW ============ */}
          {view === 'vendors' && (
            <>
              <Text style={styles.sectionTitle}>
                {lang === 'ar' ? `الموردون (${sortedVendors.length})` : `Vendors (${sortedVendors.length})`}
                {userCity ? <Text style={{ color: colors.primary }}>{lang === 'ar' ? ' • مرتب حسب قربك' : ' • sorted by proximity'}</Text> : null}
              </Text>
              {sortedVendors.length === 0 ? (
                <Text style={styles.empty}>{lang === 'ar' ? 'لا يوجد موردون' : 'No vendors yet'}</Text>
              ) : sortedVendors.map((v: any) => (
                <TouchableOpacity key={v.id} testID={`vendor-${v.id}`} style={styles.vCard}
                  onPress={() => router.push(`/vendor/${v.id}`)}>
                  {v.cover_url ? (
                    <Image source={{ uri: v.cover_url }} style={styles.vCover} />
                  ) : (
                    <View style={[styles.vCover, { alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="storefront" size={40} color={colors.primary} />
                    </View>
                  )}
                  <View style={{ padding: space.md }}>
                    <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }]}>
                      <Text style={styles.vName}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                      {v.verified && <Ionicons name="checkmark-circle" size={16} color={colors.primary} />}
                    </View>
                    <View style={[{ flexDirection: 'row', gap: 12, marginTop: 6 }]}>
                      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                        <MaterialCommunityIcons name={(CATS.find(c => c.k === v.type)?.icon as any) || 'store'} size={12} color={colors.accent} />
                        <Text style={styles.vMetaTxt}>{lang === 'ar' ? CATS.find(c => c.k === v.type)?.ar : CATS.find(c => c.k === v.type)?.en || v.type}</Text>
                      </View>
                      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                        <Ionicons name="location" size={12} color={colors.textDim} />
                        <Text style={styles.vMetaTxt}>{v.city || '-'}, {v.country || '-'}</Text>
                      </View>
                      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                        <Ionicons name="star" size={12} color={colors.accent} />
                        <Text style={styles.vMetaTxt}>{(v.rating || 0).toFixed(1)}</Text>
                      </View>
                    </View>
                    {userCity && (v.city || '').toLowerCase() === userCity.toLowerCase() && (
                      <View style={styles.nearBadge}>
                        <Text style={styles.nearTxt}>📍 {lang === 'ar' ? 'قريب منك' : 'Near you'}</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toggleWrap: { paddingHorizontal: space.lg, paddingTop: 8, gap: 8 },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, backgroundColor: colors.card, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  toggleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleTxt: { color: colors.text, fontSize: 13, fontWeight: '800' },

  searchWrap: { marginHorizontal: space.lg, marginTop: 10, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 6 },
  locBadge: { alignItems: 'center', gap: 3, backgroundColor: colors.primary + '22', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  locTxt: { color: colors.primary, fontWeight: '800', fontSize: 10 },

  nearBtn: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, backgroundColor: colors.card, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.primary + '88' },
  nearBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  nearBtnTxt: { color: colors.primary, fontSize: 13, fontWeight: '900' },

  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, height: 36 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },

  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '900', marginBottom: 10 },
  empty: { color: colors.textDim, textAlign: 'center', padding: 40 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  prodCard: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  prodImg: { width: '100%', height: 160, backgroundColor: colors.cardHi },
  prodName: { color: colors.text, fontSize: 13, fontWeight: '800', minHeight: 32 },
  prodMeta: { color: colors.textDim, fontSize: 10, fontWeight: '600' },
  prodPrice: { color: colors.primary, fontSize: 15, fontWeight: '900', marginTop: 4 },
  prodVendor: { color: colors.textDim, fontSize: 10, marginTop: 4, fontWeight: '700' },

  vCard: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  vCover: { width: '100%', height: 100, backgroundColor: colors.cardHi },
  vName: { color: colors.text, fontSize: 15, fontWeight: '900', flex: 1 },
  vMetaTxt: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  nearBadge: { alignSelf: 'flex-start', backgroundColor: colors.primary + '22', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: 6 },
  nearTxt: { color: colors.primary, fontSize: 10, fontWeight: '900' },
});
