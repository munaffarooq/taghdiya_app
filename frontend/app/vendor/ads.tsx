import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Image, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useAuthGuard } from '../../src/useAuthGuard';
import { colors, radius, space } from '../../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function VendorAds() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, token } = useAuth();
  const guard = useAuthGuard({ roles: ['vendor', 'admin'] });
  const [ads, setAds] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '', title_ar: '', image_url: '', vendor_id: '',
    budget: '50', duration_days: '7', placement: 'home_featured'
  });

  const load = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const r1 = await fetch(`${API}/api/my/vendors`, { headers: { Authorization: `Bearer ${token}` } });
      const vs = await r1.json();
      setVendors(vs);
      if (vs.length > 0 && !form.vendor_id) setForm(f => ({ ...f, vendor_id: vs[0].id }));
      const r2 = await fetch(`${API}/api/ads/my`, { headers: { Authorization: `Bearer ${token}` } });
      setAds(await r2.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { if (guard.ready && token) load(); }, [guard.ready, token]);

  const create = async () => {
    if (!form.title || !form.image_url || !form.vendor_id) {
      Alert.alert('!', lang === 'ar' ? 'املأ الحقول' : 'Fill required fields'); return;
    }
    setSubmitting(true);
    try {
      const r = await fetch(`${API}/api/ads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          vendor_id: form.vendor_id, target_type: 'vendor', target_id: form.vendor_id,
          title: form.title, title_ar: form.title_ar,
          image_url: form.image_url, placement: form.placement,
          budget: parseFloat(form.budget), duration_days: parseInt(form.duration_days),
          daily_budget: 10, cost_per_click: 0.5
        })
      });
      if (r.ok) {
        setShowForm(false);
        setForm({ ...form, title: '', title_ar: '', image_url: '' });
        load();
        Alert.alert(lang === 'ar' ? 'تم' : 'Done', lang === 'ar' ? 'تم نشر الإعلان' : 'Ad published');
      } else {
        const err = await r.json();
        Alert.alert('Error', err.detail || 'Failed');
      }
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSubmitting(false);
  };

  const pause = async (id: string) => {
    await fetch(`${API}/api/ads/${id}/pause`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    load();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.topbar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('myAds')}</Text>
        <TouchableOpacity testID="new-ad-btn" onPress={() => setShowForm(true)} style={[styles.backBtn, { backgroundColor: colors.primary }]}>
          <Ionicons name="add" size={22} color={colors.bg} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, gap: 12 }}>
        {loading ? <ActivityIndicator color={colors.primary} /> :
          ads.length === 0 ? (
            <View style={styles.empty}>
              <MaterialCommunityIcons name="bullhorn-outline" size={48} color={colors.textMuted} />
              <Text style={styles.emptyTxt}>{lang === 'ar' ? 'لا يوجد إعلانات. أنشئ إعلانك الأول!' : 'No ads yet. Create your first one!'}</Text>
              <TouchableOpacity style={styles.createBtn} onPress={() => setShowForm(true)}>
                <Text style={styles.createBtnTxt}>{t('createAd')}</Text>
              </TouchableOpacity>
            </View>
          ) : ads.map(ad => (
            <View key={ad.id} style={styles.adCard}>
              <Image source={{ uri: ad.image_url }} style={styles.adImg} />
              <View style={{ padding: 12 }}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <View style={[styles.status, { backgroundColor: ad.status === 'active' ? colors.primary + '33' : colors.textMuted + '33' }]}>
                    <Text style={[styles.statusTxt, { color: ad.status === 'active' ? colors.primary : colors.textMuted }]}>{ad.status}</Text>
                  </View>
                  <Text style={styles.placement}>{ad.placement}</Text>
                </View>
                <Text style={styles.adTitle}>{lang === 'ar' && ad.title_ar ? ad.title_ar : ad.title}</Text>
                <View style={[styles.stats, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.stat}><Text style={styles.statN}>{ad.impressions}</Text><Text style={styles.statL}>{t('impressions')}</Text></View>
                  <View style={styles.stat}><Text style={styles.statN}>{ad.clicks}</Text><Text style={styles.statL}>{t('clicks')}</Text></View>
                  <View style={styles.stat}><Text style={styles.statN}>${ad.budget}</Text><Text style={styles.statL}>{t('adBudget')}</Text></View>
                </View>
                {ad.status === 'active' && (
                  <TouchableOpacity onPress={() => pause(ad.id)} style={styles.pauseBtn}>
                    <Text style={styles.pauseBtnTxt}>{t('pauseAd')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        }
      </ScrollView>

      <Modal visible={showForm} animationType="slide" transparent={false}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={[styles.topbar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity onPress={() => setShowForm(false)} style={styles.backBtn}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.title}>{t('createAd')}</Text>
            <View style={{ width: 38 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: 12 }}>
            <Text style={styles.label}>{lang === 'ar' ? 'عنوان الإعلان (EN)' : 'Ad Title (EN)'}</Text>
            <TextInput style={styles.input} value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Pure Olive Oil" placeholderTextColor={colors.textMuted} />
            <Text style={styles.label}>{lang === 'ar' ? 'العنوان (AR)' : 'Title (AR)'}</Text>
            <TextInput style={styles.input} value={form.title_ar} onChangeText={(v) => setForm({ ...form, title_ar: v })} placeholder="زيت زيتون نقي" placeholderTextColor={colors.textMuted} />
            <Text style={styles.label}>{t('imageUrl')}</Text>
            <TextInput style={styles.input} value={form.image_url} onChangeText={(v) => setForm({ ...form, image_url: v })} placeholder="https://..." placeholderTextColor={colors.textMuted} />
            <Text style={styles.label}>{t('adBudget')} ($)</Text>
            <TextInput style={styles.input} value={form.budget} onChangeText={(v) => setForm({ ...form, budget: v })} keyboardType="numeric" />
            <Text style={styles.label}>{lang === 'ar' ? 'مدة (أيام)' : 'Duration (days)'}</Text>
            <TextInput style={styles.input} value={form.duration_days} onChangeText={(v) => setForm({ ...form, duration_days: v })} keyboardType="numeric" />
            <Text style={styles.label}>{lang === 'ar' ? 'مكان الظهور' : 'Placement'}</Text>
            <View style={[{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }]}>
              {['home_hero', 'home_featured', 'category_top', 'search_top'].map(p => (
                <TouchableOpacity key={p} style={[styles.chip, form.placement === p && styles.chipActive]} onPress={() => setForm({ ...form, placement: p })}>
                  <Text style={[styles.chipTxt, form.placement === p && { color: colors.bg }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity disabled={submitting} style={styles.submit} onPress={create}>
              <Text style={styles.submitTxt}>{submitting ? '...' : t('createAd')}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topbar: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  empty: { padding: 60, alignItems: 'center', gap: 12 },
  emptyTxt: { color: colors.textDim, textAlign: 'center' },
  createBtn: { backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius.full, marginTop: 8 },
  createBtnTxt: { color: colors.primaryText, fontWeight: '800' },
  adCard: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  adImg: { width: '100%', height: 140 },
  status: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  statusTxt: { fontSize: 10, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  placement: { color: colors.textDim, fontSize: 11 },
  adTitle: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 6 },
  stats: { gap: 18, marginTop: 10 },
  stat: {},
  statN: { color: colors.text, fontSize: 16, fontWeight: '800' },
  statL: { color: colors.textDim, fontSize: 10 },
  pauseBtn: { marginTop: 10, backgroundColor: colors.cardHi, padding: 8, borderRadius: radius.sm, alignItems: 'center' },
  pauseBtnTxt: { color: colors.text, fontWeight: '700', fontSize: 12 },
  label: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTxt: { color: colors.text, fontSize: 12, fontWeight: '700' },
  submit: { marginTop: 16, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center' },
  submitTxt: { color: colors.primaryText, fontSize: 14, fontWeight: '800' },
});
