// Forgot password page — sends a reset link to email
import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { colors, radius, space } from '../../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ForgotPassword() {
  const router = useRouter();
  const { lang, isRTL } = useI18n();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [debugLink, setDebugLink] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !email.includes('@')) {
      if (typeof window !== 'undefined') window.alert(lang === 'ar' ? 'بريد إلكتروني غير صحيح' : 'Invalid email');
      else Alert.alert('!', 'Invalid email');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`${API}/api/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setSent(true);
        if (j?.debug_link) setDebugLink(j.debug_link);
      }
      else if (typeof window !== 'undefined') window.alert('Error sending email');
    } catch (e: any) {
      if (typeof window !== 'undefined') window.alert(e.message || 'Network error');
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{lang === 'ar' ? 'نسيت كلمة المرور' : 'Forgot Password'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        {sent ? (
          <>
            <View style={styles.iconBig}><Ionicons name="mail" size={56} color={colors.primary} /></View>
            <Text style={styles.bigTitle}>✓ {lang === 'ar' ? 'تم إرسال البريد' : 'Email Sent'}</Text>
            <Text style={styles.subTxt}>
              {lang === 'ar'
                ? `إذا كان البريد ${email} مسجلاً، فقد أرسلنا رابط إعادة التعيين. تحقق من صندوق الوارد (وspam). الرابط صالح لمدة ساعة واحدة.`
                : `If ${email} is registered, we've sent a reset link. Check your inbox (and spam). The link expires in 1 hour.`}
            </Text>
            <TouchableOpacity testID="back-to-login" style={styles.btn} onPress={() => router.replace('/auth/login' as any)}>
              <Text style={styles.btnTxt}>{lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Login'}</Text>
            </TouchableOpacity>
            {debugLink ? (
              <View style={styles.devBox}>
                <Text style={styles.devTitle}>{lang === 'ar' ? '🛠 وضع التطوير (SMTP غير مُهيأ)' : '🛠 Dev Mode (SMTP not configured)'}</Text>
                <Text style={styles.devTxt}>
                  {lang === 'ar' ? 'استخدم هذا الرابط مباشرة لإعادة التعيين:' : 'Use this link directly to reset:'}
                </Text>
                <TouchableOpacity
                  testID="debug-reset-link"
                  onPress={() => {
                    try {
                      const u = new URL(debugLink);
                      router.replace((u.pathname + u.search) as any);
                    } catch {
                      router.replace(debugLink as any);
                    }
                  }}
                  style={styles.devBtn}
                >
                  <Text style={styles.devBtnTxt}>{lang === 'ar' ? 'فتح رابط إعادة التعيين' : 'Open Reset Link'}</Text>
                </TouchableOpacity>
                <Text style={styles.devUrl} selectable>{debugLink}</Text>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.iconBig}><Ionicons name="key" size={48} color={colors.primary} /></View>
            <Text style={styles.bigTitle}>{lang === 'ar' ? '🔑 استعادة كلمة المرور' : '🔑 Recover Password'}</Text>
            <Text style={styles.subTxt}>
              {lang === 'ar'
                ? 'أدخل بريدك الإلكتروني المسجل وسنرسل لك رابط إعادة تعيين كلمة المرور.'
                : 'Enter your registered email and we will send you a password reset link.'}
            </Text>
            <Text style={styles.lbl}>{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</Text>
            <TextInput
              testID="forgot-email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />
            <TouchableOpacity testID="forgot-submit" style={[styles.btn, { opacity: busy ? 0.6 : 1 }]} onPress={submit} disabled={busy}>
              {busy ? <ActivityIndicator color={colors.primaryText} /> : (
                <Text style={styles.btnTxt}>{lang === 'ar' ? 'إرسال رابط إعادة التعيين' : 'Send Reset Link'}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.replace('/auth/login' as any)} style={{ marginTop: 16, alignSelf: 'center' }}>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>← {lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Login'}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  body: { flex: 1, padding: space.xl, alignItems: 'center', justifyContent: 'center' },
  iconBig: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primary + '22', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  bigTitle: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  subTxt: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 24, maxWidth: 380 },
  lbl: { alignSelf: 'stretch', color: colors.textDim, fontSize: 11, marginBottom: 4, fontWeight: '700', maxWidth: 380 },
  input: { width: '100%', maxWidth: 380, backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, fontSize: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  btn: { width: '100%', maxWidth: 380, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center', marginTop: 8 },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  devBox: { marginTop: 24, width: '100%', maxWidth: 380, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: '#f59e0b55' },
  devTitle: { color: '#f59e0b', fontSize: 12, fontWeight: '800', marginBottom: 6 },
  devTxt: { color: colors.textDim, fontSize: 11, marginBottom: 8, lineHeight: 16 },
  devBtn: { backgroundColor: '#f59e0b', paddingVertical: 10, borderRadius: radius.full, alignItems: 'center', marginBottom: 8 },
  devBtnTxt: { color: '#000', fontWeight: '900', fontSize: 12 },
  devUrl: { color: colors.textDim, fontSize: 9, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
});
