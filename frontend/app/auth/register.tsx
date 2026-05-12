import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

export default function Register() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { register } = useAuth();
  const [form, setForm] = useState({ email: '', password: '', full_name: '', phone: '', role: 'customer' });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try { await register(form); router.replace('/'); }
    catch (e: any) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.xl }}>
          <TouchableOpacity testID="back-btn" onPress={() => router.back()}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={24} color={colors.text} /></TouchableOpacity>
          <Text style={styles.title}>{t('register')}</Text>

          <TextInput testID="name-input" value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })}
            style={styles.input} placeholder={t('fullName')} placeholderTextColor={colors.textMuted} />
          <TextInput testID="email-input" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })}
            keyboardType="email-address" autoCapitalize="none"
            style={styles.input} placeholder={t('email')} placeholderTextColor={colors.textMuted} />
          <TextInput testID="phone-input" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })}
            keyboardType="phone-pad"
            style={styles.input} placeholder={t('phone')} placeholderTextColor={colors.textMuted} />
          <TextInput testID="password-input" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })}
            secureTextEntry style={styles.input} placeholder={t('password')} placeholderTextColor={colors.textMuted} />

          <Text style={styles.lbl}>{t('role')}</Text>
          <View style={[styles.roleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {['customer', 'vendor'].map(r => (
              <TouchableOpacity key={r} testID={`role-${r}`} style={[styles.roleBtn, form.role === r && styles.roleActive]} onPress={() => setForm({ ...form, role: r })}>
                <Text style={[styles.roleTxt, form.role === r && { color: colors.primaryText }]}>{t(r)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity testID="register-btn" style={styles.btn} onPress={submit} disabled={loading}>
            <Text style={styles.btnTxt}>{loading ? '...' : t('register')}</Text>
          </TouchableOpacity>

          <TouchableOpacity testID="go-login" onPress={() => router.replace('/auth/login')} style={{ marginTop: space.md, alignItems: 'center' }}>
            <Text style={{ color: colors.textDim }}>{t('haveAccount')} <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('login')}</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '900', marginVertical: space.lg },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 10 },
  lbl: { color: colors.textDim, fontSize: 12, marginTop: 6, marginBottom: 6 },
  roleRow: { gap: 10 },
  roleBtn: { flex: 1, backgroundColor: colors.card, padding: 14, borderRadius: radius.md, alignItems: 'center' },
  roleActive: { backgroundColor: colors.primary },
  roleTxt: { color: colors.text, fontWeight: '700' },
  btn: { backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, alignItems: 'center', marginTop: space.lg },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
});
