// Favorites: list of saved products/vendors/recipes
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

export default function Favorites() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard();
  const [data, setData] = useState<any>({ products: [], vendors: [], recipes: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!guard.ready || !user) return;
    api('/favorites').then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [guard.ready, user]);

  const total = (data.products?.length || 0) + (data.vendors?.length || 0) + (data.recipes?.length || 0);
  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('favorites')}</Text><View style={{ width: 40 }} />
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        total === 0 ? <View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Ionicons name="heart-outline" size={64} color={colors.textMuted} />
          <Text style={{ color: colors.textDim, marginTop: 12 }}>{t('noFavorites')}</Text>
        </View> :
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: 14 }}>
          {data.products?.length > 0 && <><Text style={styles.section}>{t('products')} ({data.products.length})</Text>
            {data.products.map((p: any) => (
              <TouchableOpacity key={p.id} testID={`fp-${p.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/product/${p.id}`)}>
                <Image source={{ uri: p.image_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                  <Text style={styles.rMeta}>${p.retail_price}</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
          {data.vendors?.length > 0 && <><Text style={styles.section}>Stores ({data.vendors.length})</Text>
            {data.vendors.map((v: any) => (
              <TouchableOpacity key={v.id} testID={`fv-${v.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/vendor/${v.id}`)}>
                <Image source={{ uri: v.cover_url || v.logo_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                  <Text style={styles.rMeta}>{v.city}, {v.country}</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
          {data.recipes?.length > 0 && <><Text style={styles.section}>{t('recipes')} ({data.recipes.length})</Text>
            {data.recipes.map((rec: any) => (
              <TouchableOpacity key={rec.id} testID={`fr-${rec.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/recipes/${rec.id}`)}>
                <Image source={{ uri: rec.image_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && rec.name_ar ? rec.name_ar : rec.name}</Text>
                  <Text style={styles.rMeta}>{rec.prep_minutes} min</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  section: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 4 },
  row: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center' },
  thumb: { width: 70, height: 70 },
  rName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  rMeta: { color: colors.primary, fontSize: 13, marginTop: 2 },
});
