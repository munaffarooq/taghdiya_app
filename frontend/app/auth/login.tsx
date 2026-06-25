import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

export default function Login() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const u = await login(email, password);
      const role = (u && u.role) || '';
      // Admin / Delivery → their dashboards
      // Vendor / Customer / others → Public Page (marketplace)
      if (role === 'admin') router.replace('/admin');
      else if (role === 'delivery') router.replace('/delivery-dashboard');
      else router.replace('/marketplace');
    }
    catch (e: any) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.xl, justifyContent: 'center' }}>
          <View style={styles.logoMark}><Text style={styles.logoMarkTxt}>T</Text></View>
          <Text style={[styles.title, isRTL && { textAlign: 'right' }]}>{t('welcome')}</Text>
          <Text style={[styles.sub, isRTL && { textAlign: 'right' }]}>{t('appName')}</Text>

          <TextInput testID="email-input" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
            style={styles.input} placeholder={t('email')} placeholderTextColor={colors.textMuted} />
          <TextInput testID="password-input" value={password} onChangeText={setPassword} secureTextEntry
            style={styles.input} placeholder={t('password')} placeholderTextColor={colors.textMuted} />

          <TouchableOpacity testID="login-btn" style={styles.btn} onPress={submit} disabled={loading}>
            <Text style={styles.btnTxt}>{loading ? '...' : t('login')}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.primaryText} />
          </TouchableOpacity>

          <TouchableOpacity testID="go-forgot" onPress={() => router.push('/auth/forgot-password' as any)} style={{ marginTop: space.md, alignItems: 'center' }}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
              {isRTL ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity testID="go-register" onPress={() => router.push('/auth/register')} style={{ marginTop: space.lg, alignItems: 'center' }}>
            <Text style={{ color: colors.textDim }}>{t('noAccount')} <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('register')}</Text></Text>
          </TouchableOpacity>

          <View style={styles.demo}>
            <Text style={styles.demoTitle}>Demo Accounts</Text>
            <Text style={styles.demoTxt}>admin@tayyib.com / Admin@2026</Text>
            <Text style={styles.demoTxt}>vendor@tayyib.com / Vendor@2026</Text>
            <Text style={styles.demoTxt}>customer@tayyib.com / Customer@2026</Text>
            <Text style={styles.demoTxt}>delivery@tayyib.com / Delivery@2026</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  logoMark: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: space.lg },
  logoMarkTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 32 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  sub: { color: colors.textDim, fontSize: 14, textAlign: 'center', marginBottom: space.xl },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, marginBottom: 10, fontSize: 14 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: space.sm },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 15 },
  demo: { marginTop: space.xl, padding: space.md, backgroundColor: colors.card, borderRadius: radius.md },
  demoTitle: { color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 6 },
  demoTxt: { color: colors.textDim, fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
});
