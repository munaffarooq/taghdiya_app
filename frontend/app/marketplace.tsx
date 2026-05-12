import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

const TYPES: any = [
  { k: '', label: 'all', icon: 'grid' },
  { k: 'farm', label: 'farms', icon: 'leaf' },
  { k: 'bakery', label: 'bakeries', icon: 'pizza' },
  { k: 'supermarket', label: 'supermarkets', icon: 'cart' },
  { k: 'store', label: 'stores', icon: 'storefront' },
];

export default function Marketplace() {
  const router = useRouter();
  const { type: initType } = useLocalSearchParams<{ type?: string }>();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const [type, setType] = useState<string>(initType || '');
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api(`/vendors${type ? `?type=${type}` : ''}`).then((d: any) => { setVendors(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [type]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('marketplace')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8, paddingVertical: 4 }}>
        {TYPES.map((tp: any) => (
          <TouchableOpacity key={tp.k || 'all'} testID={`filter-${tp.k || 'all'}`}
            onPress={() => setType(tp.k)} style={[styles.chip, type === tp.k && styles.chipActive]}>
            <Ionicons name={tp.icon} size={14} color={type === tp.k ? colors.primaryText : colors.text} />
            <Text style={[styles.chipTxt, type === tp.k && styles.chipTxtActive]}>
              {tp.k ? t(tp.label) : (lang === 'ar' ? 'الكل' : 'All')}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 14, paddingBottom: 60 }}>
          {vendors.map((v: any) => (
            <TouchableOpacity key={v.id} testID={`vendor-${v.id}`} style={styles.vCard}
              onPress={() => router.push(`/vendor/${v.id}`)}>
              <Image source={{ uri: v.cover_url || v.logo_url }} style={styles.vCover} />
              <View style={{ padding: space.md }}>
                <View style={[styles.vRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.vName}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                  {v.verified && <View style={styles.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={12} color={colors.primary} />
                    <Text style={styles.verifiedTxt}>{t('verified')}</Text>
                  </View>}
                </View>
                <Text style={[styles.vDesc, isRTL && { textAlign: 'right' }]} numberOfLines={2}>
                  {lang === 'ar' && v.description_ar ? v.description_ar : v.description}
                </Text>
                <View style={[styles.vMeta, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.vMetaItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="location" size={12} color={colors.textDim} />
                    <Text style={styles.vMetaTxt}>{v.city}, {v.country}</Text>
                  </View>
                  <View style={[styles.vMetaItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="star" size={12} color={colors.accent} />
                    <Text style={styles.vMetaTxt}>{v.rating?.toFixed(1)}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card, borderRadius: radius.full },
  chipActive: { backgroundColor: colors.primary },
  chipTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },
  chipTxtActive: { color: colors.primaryText },
  vCard: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  vCover: { width: '100%', height: 140 },
  vRow: { justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  vName: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(159,232,112,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  verifiedTxt: { color: colors.primary, fontSize: 10, fontWeight: '700' },
  vDesc: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  vMeta: { gap: 14, marginTop: 10 },
  vMetaItem: { alignItems: 'center', gap: 4 },
  vMetaTxt: { color: colors.textDim, fontSize: 12 },
});
