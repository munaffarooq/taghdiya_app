import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function AICoach() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { api, user } = useAuth();
  const [food, setFood] = useState('');
  const [qty, setQty] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const analyze = async () => {
    if (!user) { router.push('/auth/login'); return; }
    if (!food) return;
    setLoading(true); setResult(null);
    try {
      const d = await api('/ai/analyze-nutrition', { method: 'POST',
        body: { food_description: food, quantity_grams: qty ? parseFloat(qty) : null }});
      setResult(d);
    } catch (e: any) { alert(e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('ai')}</Text><View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        <View style={styles.intro}>
          <Ionicons name="sparkles" size={28} color={colors.accent} />
          <Text style={styles.introTitle}>{t('aiAnalyzer')}</Text>
          <Text style={styles.introSub}>{t('describeFood')}</Text>
        </View>
        <TextInput testID="food-input" value={food} onChangeText={setFood} multiline
          style={[styles.input, { minHeight: 90 }]} placeholder={t('describeFood')}
          placeholderTextColor={colors.textMuted} />
        <TextInput testID="qty-input" value={qty} onChangeText={setQty} keyboardType="numeric"
          style={styles.input} placeholder={t('quantityG')}
          placeholderTextColor={colors.textMuted} />
        <TouchableOpacity testID="analyze-btn" style={styles.btn} onPress={analyze} disabled={loading}>
          {loading ? <ActivityIndicator color={colors.primaryText} /> : <>
            <Ionicons name="flash" size={18} color={colors.primaryText} />
            <Text style={styles.btnTxt}>{t('analyze')}</Text>
          </>}
        </TouchableOpacity>

        {result && (
          <View style={styles.resultCard} testID="ai-result">
            <Text style={styles.rTitle}>{result.food_name}</Text>
            <View style={[styles.gridR, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.rBox}><Text style={styles.rVal}>{result.calories}</Text><Text style={styles.rLbl}>{t('calories')}</Text></View>
              <View style={styles.rBox}><Text style={styles.rVal}>{result.protein_g}g</Text><Text style={styles.rLbl}>{t('protein')}</Text></View>
              <View style={styles.rBox}><Text style={styles.rVal}>{result.carbs_g}g</Text><Text style={styles.rLbl}>{t('carbs')}</Text></View>
              <View style={styles.rBox}><Text style={styles.rVal}>{result.fat_g}g</Text><Text style={styles.rLbl}>{t('fat')}</Text></View>
            </View>
            <View style={styles.gradeBig}>
              <Text style={styles.gradeBigTxt}>{result.quality_grade}/10</Text>
              <Text style={styles.gradeBigLbl}>{t('qualityGrade')} • {result.processing_level}</Text>
            </View>
            {result.health_notes && <>
              <Text style={styles.section}>{t('healthNotes')}</Text>
              <Text style={styles.notes}>{result.health_notes}</Text>
            </>}
            {result.ingredients_concerns && <Text style={styles.notes}>⚠ {result.ingredients_concerns}</Text>}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  intro: { alignItems: 'center', marginBottom: space.lg, gap: 6 },
  introTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  introSub: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 10, fontSize: 14 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.sm },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
  resultCard: { marginTop: space.lg, backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg },
  rTitle: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  gridR: { gap: 8, marginTop: space.md },
  rBox: { flex: 1, backgroundColor: colors.cardHi, padding: 12, borderRadius: radius.md, alignItems: 'center' },
  rVal: { color: colors.primary, fontWeight: '900', fontSize: 16 },
  rLbl: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  gradeBig: { alignItems: 'center', marginTop: space.lg, backgroundColor: colors.primary, padding: space.lg, borderRadius: radius.md },
  gradeBigTxt: { color: colors.primaryText, fontSize: 38, fontWeight: '900' },
  gradeBigLbl: { color: colors.primaryText, fontSize: 12, fontWeight: '700' },
  section: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: space.md, marginBottom: 4 },
  notes: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 6 },
});
