import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

export default function RecipesList() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { api } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/recipes').then((d: any) => { setList(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('recipes')}</Text><View style={{ width: 40 }} />
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 14, paddingBottom: 60 }}>
          {list.map((r: any) => (
            <TouchableOpacity key={r.id} testID={`recipe-${r.id}`} style={styles.card} onPress={() => router.push(`/recipes/${r.id}`)}>
              <Image source={{ uri: r.image_url }} style={styles.img} />
              <View style={styles.overlay} />
              <View style={styles.content}>
                <Text style={styles.rName}>{lang === 'ar' && r.name_ar ? r.name_ar : r.name}</Text>
                <Text style={styles.rDesc} numberOfLines={2}>{lang === 'ar' && r.description_ar ? r.description_ar : r.description}</Text>
                <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.metaPill}><Ionicons name="time" size={11} color={colors.text} /><Text style={styles.metaTxt}>{r.prep_minutes} {t('minutes')}</Text></View>
                  <View style={styles.metaPill}><Ionicons name="people" size={11} color={colors.text} /><Text style={styles.metaTxt}>{r.servings} {t('servings')}</Text></View>
                  <View style={styles.metaPill}><Ionicons name="flame" size={11} color={colors.accent} /><Text style={styles.metaTxt}>{r.calories_per_serving} kcal</Text></View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  card: { borderRadius: radius.lg, overflow: 'hidden', height: 200, position: 'relative' },
  img: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.55)' },
  content: { padding: space.md, marginTop: 'auto' },
  rName: { color: colors.text, fontSize: 18, fontWeight: '900' },
  rDesc: { color: colors.textDim, fontSize: 13, marginTop: 4 },
  metaRow: { gap: 6, marginTop: 8, flexWrap: 'wrap' as any },
  metaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  metaTxt: { color: colors.text, fontSize: 11, fontWeight: '600' },
});
