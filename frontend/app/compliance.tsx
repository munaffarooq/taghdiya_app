import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Compliance() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { api } = useAuth();
  const [form, setForm] = useState({ authority_name: '', country: '', contact_person: '', email: '', phone: '', position: '', message: '', regulation_type: '' });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  const submit = async () => {
    if (!form.authority_name || !form.country || !form.contact_person || !form.email || !form.message) {
      Alert.alert('!', 'Please fill required fields'); return;
    }
    setLoading(true);
    try {
      await api('/compliance/submit', { method: 'POST', body: form });
      setDone(true);
    } catch (e: any) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>Compliance</Text><View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        <View style={styles.banner}>
          <View style={styles.officialBadge}>
            <Ionicons name="shield-checkmark" size={14} color={colors.bg} />
            <Text style={styles.officialTxt}>OFFICIAL CHANNEL</Text>
          </View>
          <Text style={[styles.bTitle, isRTL && { textAlign: 'right' }]}>{t('complianceTitle')}</Text>
          <Text style={[styles.bSub, isRTL && { textAlign: 'right' }]}>{t('complianceIntro')}</Text>
        </View>

        {done ? (
          <View style={styles.done} testID="compliance-success">
            <Ionicons name="checkmark-circle" size={64} color={colors.primary} />
            <Text style={styles.doneTitle}>{t('complianceSent')}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/')}>
              <Text style={styles.btnTxt}>{t('home')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {[
              { k: 'authority_name', l: t('authority'), req: true },
              { k: 'country', l: t('country'), req: true },
              { k: 'contact_person', l: t('contactPerson'), req: true },
              { k: 'position', l: t('position') },
              { k: 'email', l: t('email'), req: true, kbd: 'email-address' },
              { k: 'phone', l: t('phone'), kbd: 'phone-pad' },
              { k: 'regulation_type', l: t('regulationType') },
            ].map((f: any) => (
              <View key={f.k}>
                <Text style={styles.lbl}>{f.l}{f.req && ' *'}</Text>
                <TextInput testID={`field-${f.k}`} style={styles.input}
                  value={(form as any)[f.k]} onChangeText={(v) => set(f.k, v)}
                  keyboardType={f.kbd || 'default'}
                  placeholderTextColor={colors.textMuted} />
              </View>
            ))}
            <Text style={styles.lbl}>{t('message')} *</Text>
            <TextInput testID="field-message" style={[styles.input, { minHeight: 120 }]} multiline
              value={form.message} onChangeText={(v) => set('message', v)}
              placeholderTextColor={colors.textMuted} />

            <TouchableOpacity testID="compliance-submit" style={styles.btn} onPress={submit} disabled={loading}>
              {loading ? <ActivityIndicator color={colors.primaryText} /> : <>
                <Ionicons name="send" size={18} color={colors.primaryText} />
                <Text style={styles.btnTxt}>{t('submit')}</Text>
              </>}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  banner: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, borderLeftWidth: 4, borderLeftColor: colors.primary, marginBottom: space.lg },
  officialBadge: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, marginBottom: 10 },
  officialTxt: { color: colors.bg, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  bTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  bSub: { color: colors.textDim, fontSize: 13, lineHeight: 20, marginTop: 8 },
  lbl: { color: colors.textDim, fontSize: 12, fontWeight: '600', marginTop: space.md, marginBottom: 4 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 14 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.lg },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
  done: { alignItems: 'center', paddingVertical: 40, gap: 14 },
  doneTitle: { color: colors.text, fontSize: 16, textAlign: 'center', fontWeight: '600' },
});
