// Global search across products, vendors, recipes
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Search() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const [q, setQ] = useState('');
  const [r, setR] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!q) return;
    setLoading(true);
    try { setR(await api(`/search?q=${encodeURIComponent(q)}`)); } catch {}
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('search')}</Text><View style={{ width: 40 }} />
      </View>
      <View style={[styles.searchBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TextInput testID="q-input" value={q} onChangeText={setQ} onSubmitEditing={search} placeholder={t('searchPlaceholder')} placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} returnKeyType="search" />
        <TouchableOpacity testID="go-search" onPress={search} style={styles.go}><Ionicons name="search" size={18} color={colors.primaryText} /></TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} /> :
        r && <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: 14 }}>
          {r.products?.length > 0 && <><Text style={styles.section}>{t('products')} ({r.products.length})</Text>
            {r.products.map((p: any) => (
              <TouchableOpacity key={p.id} testID={`sp-${p.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/product/${p.id}`)}>
                <Image source={{ uri: p.image_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                  <Text style={styles.rMeta}>${p.retail_price} • {p.calories_per_100g} kcal</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
          {r.vendors?.length > 0 && <><Text style={styles.section}>Stores ({r.vendors.length})</Text>
            {r.vendors.map((v: any) => (
              <TouchableOpacity key={v.id} testID={`sv-${v.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/vendor/${v.id}`)}>
                <Image source={{ uri: v.cover_url || v.logo_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                  <Text style={styles.rMeta}>{v.type} • {v.city}, {v.country}</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
          {r.recipes?.length > 0 && <><Text style={styles.section}>{t('recipes')} ({r.recipes.length})</Text>
            {r.recipes.map((rec: any) => (
              <TouchableOpacity key={rec.id} testID={`sr-${rec.id}`} style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} onPress={() => router.push(`/recipes/${rec.id}`)}>
                <Image source={{ uri: rec.image_url }} style={styles.thumb} />
                <View style={{ flex: 1, padding: 10 }}>
                  <Text style={styles.rName}>{lang === 'ar' && rec.name_ar ? rec.name_ar : rec.name}</Text>
                  <Text style={styles.rMeta}>{rec.prep_minutes} min • {rec.calories_per_serving} kcal</Text>
                </View>
              </TouchableOpacity>
            ))}</>}
          {(!r.products?.length && !r.vendors?.length && !r.recipes?.length) && <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 40 }}>No results</Text>}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  searchBar: { paddingHorizontal: space.lg, gap: 8, marginBottom: space.md },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.full, fontSize: 14 },
  go: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  section: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 6 },
  row: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center' },
  thumb: { width: 70, height: 70 },
  rName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  rMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
