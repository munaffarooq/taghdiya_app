import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useCart } from '../../src/cart';
import { colors, radius, space } from '../../src/theme';
import Reviews from '../../components/Reviews';
import Gallery from '../../components/Gallery';

export default function ProductDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const { add } = useCart();
  const [data, setData] = useState<any>(null);
  const [wholesale, setWholesale] = useState(false);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    api(`/products/${id}`).then(setData).catch(() => {});
    // Fire-and-forget view tracker (deduped server-side per 1h+IP)
    fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/track/view`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'product', id }),
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} /></SafeAreaView>;
  const p = data.product;
  const price = wholesale && p.wholesale_price > 0 ? p.wholesale_price : p.retail_price;
  const minQty = wholesale ? p.wholesale_min_qty : 1;
  const galleryImages = (p.gallery && p.gallery.length) ? p.gallery : [p.image_url];

  const addToCart = () => {
    if (qty < minQty) { Alert.alert('Min qty', `${t('minQty')}: ${minQty}`); return; }
    add({ product_id: p.id, name: p.name, name_ar: p.name_ar, image_url: p.image_url,
      quantity: qty, price, is_wholesale: wholesale });
    // Redirect to cart (checkout) after adding
    router.push('/cart');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView>
        <View style={{ position: 'relative' }}>
          <Gallery images={galleryImages} video={p.video_url} />
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.backFloat}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={{ padding: space.lg }}>
          <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }]}>
            <View style={[styles.grade, { backgroundColor: p.quality_grade >= 8 ? colors.primary : colors.accent }]}>
              <Ionicons name="ribbon" size={14} color={colors.bg} />
              <Text style={styles.gradeTxt}>{p.quality_grade}/10</Text>
            </View>
            <Text style={styles.cat}>{p.category}</Text>
            {p.rating > 0 && (
              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                <Ionicons name="star" size={14} color={colors.accent} />
                <Text style={[styles.cat, { color: colors.text }]}>{p.rating.toFixed(1)} ({p.review_count})</Text>
              </View>
            )}
          </View>
          <Text style={styles.name}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
          <Text style={styles.desc}>{lang === 'ar' && p.description_ar ? p.description_ar : p.description}</Text>

          <Text style={styles.section}>{t('calories')} ({t('perHundredG')})</Text>
          <View style={[styles.nutriGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.nBox}><Text style={styles.nVal}>{p.calories_per_100g}</Text><Text style={styles.nLbl}>{t('calories')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{p.protein_g}g</Text><Text style={styles.nLbl}>{t('protein')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{p.carbs_g}g</Text><Text style={styles.nLbl}>{t('carbs')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{p.fat_g}g</Text><Text style={styles.nLbl}>{t('fat')}</Text></View>
          </View>

          <Text style={styles.section}>{`${t('retail')} / ${t('wholesale')}`}</Text>
          <View style={[styles.toggleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity testID="retail-toggle" style={[styles.toggle, !wholesale && styles.toggleActive]} onPress={() => { setWholesale(false); setQty(1); }}>
              <Text style={[styles.toggleTxt, !wholesale && styles.toggleTxtActive]}>{t('retail')}</Text>
              <Text style={[styles.togglePrice, !wholesale && styles.toggleTxtActive]}>${p.retail_price}</Text>
            </TouchableOpacity>
            {p.wholesale_price > 0 && <TouchableOpacity testID="wholesale-toggle" style={[styles.toggle, wholesale && styles.toggleActive]} onPress={() => { setWholesale(true); setQty(p.wholesale_min_qty); }}>
              <Text style={[styles.toggleTxt, wholesale && styles.toggleTxtActive]}>{t('wholesale')}</Text>
              <Text style={[styles.togglePrice, wholesale && styles.toggleTxtActive]}>${p.wholesale_price}</Text>
              <Text style={[styles.toggleHint, wholesale && { color: colors.bg }]}>{t('minQty')}: {p.wholesale_min_qty}</Text>
            </TouchableOpacity>}
          </View>

          <View style={[styles.qtyRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity testID="qty-minus" style={styles.qtyBtn} onPress={() => setQty(Math.max(minQty, qty - 1))}><Text style={styles.qtyBtnTxt}>−</Text></TouchableOpacity>
            <Text style={styles.qtyNum}>{qty}</Text>
            <TouchableOpacity testID="qty-plus" style={styles.qtyBtn} onPress={() => setQty(qty + 1)}><Text style={styles.qtyBtnTxt}>+</Text></TouchableOpacity>
            <Text style={styles.qtyTotal}>${(price * qty).toFixed(2)}</Text>
          </View>

          <TouchableOpacity testID="add-to-cart" style={styles.addBtn} onPress={addToCart}>
            <Ionicons name="bag-add" size={18} color={colors.primaryText} />
            <Text style={styles.addBtnTxt}>{t('addToCart')}</Text>
          </TouchableOpacity>

          <Reviews targetType="product" targetId={p.id} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backFloat: { position: 'absolute', top: 14, left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  grade: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  gradeTxt: { color: colors.bg, fontWeight: '900', fontSize: 12 },
  cat: { color: colors.textDim, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: 10 },
  desc: { color: colors.textDim, fontSize: 14, lineHeight: 20, marginTop: 6 },
  section: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: space.lg, marginBottom: space.sm },
  nutriGrid: { gap: 8 },
  nBox: { flex: 1, backgroundColor: colors.card, padding: 12, borderRadius: radius.md, alignItems: 'center' },
  nVal: { color: colors.primary, fontWeight: '800', fontSize: 16 },
  nLbl: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  toggleRow: { gap: 10 },
  toggle: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border },
  toggleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleTxt: { color: colors.text, fontSize: 13, fontWeight: '700' },
  toggleTxtActive: { color: colors.primaryText },
  togglePrice: { color: colors.text, fontSize: 16, fontWeight: '900', marginTop: 4 },
  toggleHint: { color: colors.textDim, fontSize: 10, marginTop: 2 },
  qtyRow: { alignItems: 'center', gap: 14, marginTop: space.lg },
  qtyBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  qtyBtnTxt: { color: colors.text, fontSize: 22, fontWeight: '700' },
  qtyNum: { color: colors.text, fontSize: 18, fontWeight: '800', minWidth: 30, textAlign: 'center' },
  qtyTotal: { color: colors.primary, fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'right' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.lg },
  addBtnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
});
