// Store locator: search by city/country, open in Google Maps
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function StoreLocator() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (country) params.set('country', country);
      if (city) params.set('city', city);
      const d = await api(`/vendors/nearby/search?${params.toString()}`);
      setList(d);
    } catch {}
    setLoading(false);
  };
  useEffect(() => { search(); }, []);

  const openMap = (v: any) => {
    const url = v.latitude && v.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${v.latitude},${v.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name} ${v.city} ${v.country}`)}`;
    if (Platform.OS === 'web') window.open(url, '_blank'); else Linking.openURL(url);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('storeLocator')}</Text><View style={{ width: 40 }} />
      </View>

      <View style={styles.searchBar}>
        <View style={[styles.searchRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TextInput testID="search-country" value={country} onChangeText={setCountry} placeholder={t('country')} placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} />
          <TextInput testID="search-city" value={city} onChangeText={setCity} placeholder={t('searchCity')} placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} />
        </View>
        <TouchableOpacity testID="do-search" onPress={search} style={styles.searchBtn}>
          <Ionicons name="search" size={16} color={colors.primaryText} />
          <Text style={styles.searchBtnTxt}>{t('search')}</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator color={colors.primary} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: 12 }}>
          {list.map((v: any) => (
            <View key={v.id} testID={`loc-${v.id}`} style={styles.card}>
              <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vName}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                  <View style={[styles.metaLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="location" size={12} color={colors.textDim} />
                    <Text style={styles.meta}>{v.city}, {v.country}</Text>
                  </View>
                  {v.latitude > 0 && (
                    <Text style={styles.coords}>📍 {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}</Text>
                  )}
                </View>
                <View style={{ gap: 6 }}>
                  <TouchableOpacity testID={`view-${v.id}`} onPress={() => router.push(`/vendor/${v.id}`)} style={styles.linkBtn}>
                    <Text style={styles.linkBtnTxt}>{t('seeMore') || 'View'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`map-${v.id}`} onPress={() => openMap(v)} style={[styles.linkBtn, { backgroundColor: colors.accent }]}>
                    <Ionicons name="map" size={12} color={colors.bg} />
                    <Text style={[styles.linkBtnTxt, { color: colors.bg }]}>{t('openInMaps')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
          {list.length === 0 && <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 40 }}>No stores found</Text>}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  searchBar: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: 8 },
  searchRow: { gap: 8 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 14 },
  searchBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 12, borderRadius: radius.full },
  searchBtnTxt: { color: colors.primaryText, fontWeight: '900' },
  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md },
  row: { gap: 12, alignItems: 'center' },
  vName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  metaLine: { alignItems: 'center', gap: 4, marginTop: 4 },
  meta: { color: colors.textDim, fontSize: 13 },
  coords: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  linkBtnTxt: { color: colors.primaryText, fontSize: 11, fontWeight: '800' },
});
