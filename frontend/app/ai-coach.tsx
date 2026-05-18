import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Image, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function AICoach() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { api, user } = useAuth();
  const [food, setFood] = useState('');
  const [qty, setQty] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [mode, setMode] = useState<'photo' | 'text'>('photo');

  const pickImage = async (source: 'gallery' | 'camera') => {
    try {
      const perm = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(lang === 'ar' ? 'إذن مطلوب' : 'Permission required',
          lang === 'ar' ? 'نحتاج صلاحية الصور لتحليل الطعام' : 'Need photo permission to analyze food');
        return;
      }
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.6,
        base64: true,
        allowsEditing: true,
        aspect: [1, 1],
      };
      const r = source === 'camera'
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
      if (!r.canceled && r.assets && r.assets[0]) {
        const asset = r.assets[0];
        setImageBase64(asset.base64 || null);
        setImagePreview(asset.uri);
        setResult(null);
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to pick image');
    }
  };

  const analyze = async () => {
    if (!user) { router.push('/auth/login'); return; }
    if (!food && !imageBase64) {
      Alert.alert('!', lang === 'ar' ? 'صور أو صف الطعام أولاً' : 'Take a photo or describe the food');
      return;
    }
    setLoading(true); setResult(null);
    try {
      const body: any = {
        food_description: food,
        quantity_grams: qty ? parseFloat(qty) : null,
      };
      if (imageBase64) body.image_base64 = imageBase64;
      const d = await api('/ai/analyze-nutrition', { method: 'POST', body });
      setResult(d);
    } catch (e: any) {
      Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', e.message || 'Analysis failed');
    }
    setLoading(false);
  };

  const clearImage = () => { setImageBase64(null); setImagePreview(null); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('aiAnalyzer')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        {/* HERO ICON */}
        <View style={styles.intro}>
          <View style={styles.iconHero}>
            <MaterialCommunityIcons name="food-apple" size={36} color={colors.bg} />
            <View style={styles.iconSpark}>
              <MaterialCommunityIcons name="brain" size={18} color={colors.primary} />
            </View>
          </View>
          <Text style={styles.introTitle}>{t('aiFeature')}</Text>
          <Text style={styles.introSub}>{t('aiFeatureSub')}</Text>
        </View>

        {/* MODE TOGGLE */}
        <View style={[styles.modeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity testID="mode-photo" style={[styles.modeBtn, mode === 'photo' && styles.modeActive]} onPress={() => setMode('photo')}>
            <MaterialCommunityIcons name="camera" size={16} color={mode === 'photo' ? colors.bg : colors.text} />
            <Text style={[styles.modeTxt, mode === 'photo' && { color: colors.bg }]}>{lang === 'ar' ? 'بالصورة' : 'By Photo'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="mode-text" style={[styles.modeBtn, mode === 'text' && styles.modeActive]} onPress={() => setMode('text')}>
            <MaterialCommunityIcons name="text-box" size={16} color={mode === 'text' ? colors.bg : colors.text} />
            <Text style={[styles.modeTxt, mode === 'text' && { color: colors.bg }]}>{lang === 'ar' ? 'بالوصف' : 'By Text'}</Text>
          </TouchableOpacity>
        </View>

        {/* PHOTO MODE */}
        {mode === 'photo' && (
          <View style={styles.photoSection}>
            {imagePreview ? (
              <View style={styles.previewBox}>
                <Image source={{ uri: imagePreview }} style={styles.preview} />
                <TouchableOpacity testID="clear-image" style={styles.clearBtn} onPress={clearImage}>
                  <Ionicons name="close" size={18} color={colors.text} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.uploadBox}>
                <MaterialCommunityIcons name="image-plus" size={48} color={colors.textMuted} />
                <Text style={styles.uploadTxt}>{lang === 'ar' ? 'التقط أو ارفع صورة طعامك' : 'Snap or upload a food photo'}</Text>
              </View>
            )}
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10, marginTop: 10 }]}>
              {Platform.OS !== 'web' && (
                <TouchableOpacity testID="camera-btn" style={styles.photoBtn} onPress={() => pickImage('camera')}>
                  <Ionicons name="camera" size={18} color={colors.text} />
                  <Text style={styles.photoBtnTxt}>{lang === 'ar' ? 'الكاميرا' : 'Camera'}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity testID="gallery-btn" style={styles.photoBtn} onPress={() => pickImage('gallery')}>
                <Ionicons name="images" size={18} color={colors.text} />
                <Text style={styles.photoBtnTxt}>{lang === 'ar' ? 'المعرض' : 'Gallery'}</Text>
              </TouchableOpacity>
            </View>
            <TextInput testID="food-input-opt" value={food} onChangeText={setFood}
              style={[styles.input, { marginTop: 12 }]}
              placeholder={lang === 'ar' ? 'تفاصيل إضافية (اختياري)' : 'Optional extra details'}
              placeholderTextColor={colors.textMuted} />
          </View>
        )}

        {/* TEXT MODE */}
        {mode === 'text' && (
          <>
            <TextInput testID="food-input" value={food} onChangeText={setFood} multiline
              style={[styles.input, { minHeight: 90 }]}
              placeholder={lang === 'ar' ? 'مثال: قطعة دجاج مشوي مع أرز' : 'e.g. Grilled chicken breast with rice'}
              placeholderTextColor={colors.textMuted} />
          </>
        )}

        <TextInput testID="qty-input" value={qty} onChangeText={setQty} keyboardType="numeric"
          style={styles.input} placeholder={t('quantityG')}
          placeholderTextColor={colors.textMuted} />

        <TouchableOpacity testID="analyze-btn" style={styles.btn} onPress={analyze} disabled={loading}>
          {loading ? <ActivityIndicator color={colors.primaryText} /> : (
            <>
              <MaterialCommunityIcons name="brain" size={20} color={colors.primaryText} />
              <Text style={styles.btnTxt}>{t('analyze')}</Text>
            </>
          )}
        </TouchableOpacity>

        {result && (
          <View style={styles.resultCard} testID="ai-result">
            <Text style={styles.rTitle}>{result.food_name}</Text>
            <View style={[styles.gridR, { flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap' }]}>
              <NutBox label={t('calories')} value={result.calories} unit="" icon="fire" color="#FF6B6B" />
              <NutBox label={t('protein')} value={result.protein_g} unit="g" icon="dumbbell" color="#7BBED8" />
              <NutBox label={t('carbs')} value={result.carbs_g} unit="g" icon="rice" color="#E8B86C" />
              <NutBox label={t('fat')} value={result.fat_g} unit="g" icon="oil" color="#D87BC7" />
              {result.fiber_g != null && <NutBox label={lang === 'ar' ? 'ألياف' : 'Fiber'} value={result.fiber_g} unit="g" icon="leaf" color="#9FE870" />}
              {result.sugar_g != null && <NutBox label={lang === 'ar' ? 'سكر' : 'Sugar'} value={result.sugar_g} unit="g" icon="cube-outline" color="#FFB347" />}
            </View>
            <View style={styles.gradeBig}>
              <MaterialCommunityIcons name="star-four-points" size={28} color={colors.primaryText} />
              <Text style={styles.gradeBigTxt}>{result.quality_grade}/10</Text>
              <Text style={styles.gradeBigLbl}>{t('qualityGrade')} • {result.processing_level}</Text>
            </View>
            {result.health_notes && (
              <View style={styles.notesBox}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="lightbulb-on" size={16} color={colors.primary} />
                  <Text style={styles.section}>{t('healthNotes')}</Text>
                </View>
                <Text style={styles.notes}>{result.health_notes}</Text>
              </View>
            )}
            {result.ingredients_concerns && result.ingredients_concerns !== 'none' && (
              <View style={[styles.notesBox, { borderColor: '#FF6B6B55' }]}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <Ionicons name="warning" size={16} color="#FF6B6B" />
                  <Text style={[styles.section, { color: '#FF6B6B' }]}>{lang === 'ar' ? 'تنبيهات' : 'Concerns'}</Text>
                </View>
                <Text style={styles.notes}>{result.ingredients_concerns}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const NutBox = ({ label, value, unit, icon, color }: any) => (
  <View style={[styles.nBox, { borderColor: color + '55' }]}>
    <MaterialCommunityIcons name={icon} size={16} color={color} />
    <Text style={[styles.nVal, { color }]}>{value}{unit}</Text>
    <Text style={styles.nLbl}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderColor: colors.border },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  intro: { alignItems: 'center', marginBottom: space.lg, gap: 8 },
  iconHero: { width: 80, height: 80, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  iconSpark: { position: 'absolute', top: -6, right: -6, width: 32, height: 32, borderRadius: 12, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  introTitle: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  introSub: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  modeRow: { gap: 8, marginBottom: 12 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.card, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  modeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeTxt: { color: colors.text, fontWeight: '700', fontSize: 13 },
  photoSection: {},
  uploadBox: { backgroundColor: colors.card, borderRadius: radius.md, padding: 30, alignItems: 'center', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', gap: 8 },
  uploadTxt: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  previewBox: { position: 'relative', alignItems: 'center' },
  preview: { width: '100%', height: 240, borderRadius: radius.md },
  clearBtn: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  photoBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.card, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  photoBtnTxt: { color: colors.text, fontWeight: '700', fontSize: 13 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 10, fontSize: 14, borderWidth: 1, borderColor: colors.border },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.sm },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
  resultCard: { marginTop: space.lg, backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  rTitle: { color: colors.text, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  gridR: { gap: 8, marginTop: space.md, justifyContent: 'space-between' },
  nBox: { width: '31%', backgroundColor: colors.cardHi, padding: 10, borderRadius: radius.md, alignItems: 'center', gap: 4, borderWidth: 1, marginBottom: 8 },
  nVal: { fontWeight: '900', fontSize: 15 },
  nLbl: { color: colors.textDim, fontSize: 10 },
  gradeBig: { alignItems: 'center', marginTop: space.lg, backgroundColor: colors.primary, padding: space.lg, borderRadius: radius.md, gap: 4 },
  gradeBigTxt: { color: colors.primaryText, fontSize: 36, fontWeight: '900' },
  gradeBigLbl: { color: colors.primaryText, fontSize: 12, fontWeight: '700' },
  notesBox: { marginTop: space.md, padding: 12, backgroundColor: colors.cardHi, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary + '33', gap: 6 },
  section: { color: colors.text, fontSize: 13, fontWeight: '800' },
  notes: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
});
