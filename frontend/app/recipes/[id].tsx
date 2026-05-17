import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useCart } from '../../src/cart';
import { colors, radius, space } from '../../src/theme';

export default function RecipeDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const { add } = useCart();
  const [data, setData] = useState<any>(null);

  useEffect(() => { api(`/recipes/${id}`).then(setData).catch(() => {}); }, [id]);

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} /></SafeAreaView>;
  const r = data.recipe;
  const ings = lang === 'ar' && r.ingredients_ar?.length ? r.ingredients_ar : r.ingredients;
  const steps = lang === 'ar' && r.steps_ar?.length ? r.steps_ar : r.steps;

  const addAll = () => {
    data.related_products.forEach((p: any) => add({
      product_id: p.id, name: p.name, name_ar: p.name_ar, image_url: p.image_url,
      quantity: 1, price: p.retail_price, is_wholesale: false
    }));
    Alert.alert('✓', `${data.related_products.length} items added`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView>
        <View style={{ position: 'relative' }}>
          <Image source={{ uri: r.image_url }} style={{ width: '100%', height: 280 }} />
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.backFloat}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={{ padding: space.lg }}>
          <Text style={styles.name}>{lang === 'ar' && r.name_ar ? r.name_ar : r.name}</Text>
          <Text style={styles.desc}>{lang === 'ar' && r.description_ar ? r.description_ar : r.description}</Text>

          <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.mPill}><Ionicons name="time" size={14} color={colors.text} /><Text style={styles.mTxt}>{r.prep_minutes} {t('minutes')}</Text></View>
            <View style={styles.mPill}><Ionicons name="people" size={14} color={colors.text} /><Text style={styles.mTxt}>{r.servings} {t('servings')}</Text></View>
          </View>

          <Text style={styles.section}>{t('nutritionPer')}</Text>
          <View style={[styles.nGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.nBox}><Text style={styles.nVal}>{r.calories_per_serving}</Text><Text style={styles.nLbl}>{t('calories')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{r.protein_g}g</Text><Text style={styles.nLbl}>{t('protein')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{r.carbs_g}g</Text><Text style={styles.nLbl}>{t('carbs')}</Text></View>
            <View style={styles.nBox}><Text style={styles.nVal}>{r.fat_g}g</Text><Text style={styles.nLbl}>{t('fat')}</Text></View>
          </View>

          <Text style={styles.section}>{t('ingredients')}</Text>
          {ings.map((it: string, idx: number) => (
            <View key={idx} style={[styles.bullet, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.dot} /><Text style={styles.bTxt}>{it}</Text>
            </View>
          ))}

          <Text style={styles.section}>{t('steps')}</Text>
          {steps.map((s: string, idx: number) => (
            <View key={idx} style={[styles.step, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.stepNum}><Text style={styles.stepNumTxt}>{idx + 1}</Text></View>
              <Text style={styles.stepTxt}>{s}</Text>
            </View>
          ))}

          {data.related_products?.length > 0 && (
            <>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.lg }]}>
                <Text style={styles.section}>{t('relatedProducts')}</Text>
                <TouchableOpacity testID="add-all-btn" style={styles.addAllBtn} onPress={addAll}>
                  <Ionicons name="bag-add" size={14} color={colors.primaryText} />
                  <Text style={styles.addAllTxt}>{t('addAllToCart')}</Text>
                </TouchableOpacity>
              </View>
              {data.related_products.map((p: any) => (
                <TouchableOpacity key={p.id} testID={`related-${p.id}`} style={[styles.relP, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                  onPress={() => router.push(`/product/${p.id}`)}>
                  <Image source={{ uri: p.image_url }} style={styles.relPImg} />
                  <View style={{ flex: 1, padding: 10 }}>
                    <Text style={styles.relPName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                    <Text style={styles.relPPrice}>${p.retail_price}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backFloat: { position: 'absolute', top: 14, left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 26, fontWeight: '900' },
  desc: { color: colors.textDim, fontSize: 14, marginTop: 6, lineHeight: 20 },
  metaRow: { gap: 8, marginTop: 12, flexWrap: 'wrap' as any },
  mPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full },
  mTxt: { color: colors.text, fontSize: 12, fontWeight: '600' },
  section: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: space.lg, marginBottom: space.sm },
  nGrid: { gap: 8 },
  nBox: { flex: 1, backgroundColor: colors.card, padding: 12, borderRadius: radius.md, alignItems: 'center' },
  nVal: { color: colors.primary, fontWeight: '800', fontSize: 16 },
  nLbl: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  bullet: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  bTxt: { color: colors.text, fontSize: 14, flex: 1 },
  step: { alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepNumTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 12 },
  stepTxt: { color: colors.text, fontSize: 14, flex: 1, lineHeight: 20 },
  addAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  addAllTxt: { color: colors.primaryText, fontSize: 11, fontWeight: '800' },
  relP: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', marginBottom: 8 },
  relPImg: { width: 80, height: 80 },
  relPName: { color: colors.text, fontWeight: '700', fontSize: 13 },
  relPPrice: { color: colors.primary, fontWeight: '800', fontSize: 14, marginTop: 4 },
});
