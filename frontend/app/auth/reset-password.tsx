// Password reset page — accepts ?token=XYZ and lets user set a new password
import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { colors, radius, space } from '../../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ResetPassword() {
  const router = useRouter();
  const { lang, isRTL } = useI18n();
  const params = useLocalSearchParams<{ token?: string }>();
  // Token: from query OR (web fallback) directly from window.location.search to handle cold loads.
  const initialToken = useMemo(() => {
    if (params?.token) return String(params.token);
    if (typeof window !== 'undefined' && window.location) {
      try {
        const u = new URL(window.location.href);
        return u.searchParams.get('token') || '';
      } catch { /* ignore */ }
    }
    return '';
  }, [params]);

  const [token] = useState<string>(initialToken);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const validate = (): string | null => {
    if (!token) return lang === 'ar' ? 'الرابط غير صالح أو منتهي الصلاحية' : 'Invalid or expired link';
    if (pw.length < 6) return lang === 'ar' ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' : 'Password must be at least 6 characters';
    if (pw !== pw2) return lang === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match';
    return null;
  };

  const submit = async () => {
    setErr(null);
    const v = validate();
    if (v) { setErr(v); return; }
    setBusy(true);
    try {
      const r = await fetch(`${API}/api/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: pw }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setDone(true); }
      else { setErr(j?.detail || (lang === 'ar' ? 'فشلت إعادة التعيين' : 'Reset failed')); }
    } catch (e: any) {
      setErr(e?.message || 'Network error');
    }
    setBusy(false);
  };

  // ---------- Missing token state ----------
  if (!token) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={styles.body}>
          <View style={[styles.iconBig, { backgroundColor: '#ef444422' }]}>
            <Ionicons name="alert-circle" size={56} color="#ef4444" />
          </View>
          <Text style={styles.bigTitle}>{lang === 'ar' ? 'رابط غير صالح' : 'Invalid Link'}</Text>
          <Text style={styles.subTxt}>
            {lang === 'ar'
              ? 'لا يحتوي هذا الرابط على رمز إعادة تعيين صحيح. يرجى طلب رابط جديد.'
              : 'This link does not contain a valid reset token. Please request a new one.'}
          </Text>
          <TouchableOpacity testID="goto-forgot" style={styles.btn} onPress={() => router.replace('/auth/forgot-password' as any)}>
            <Text style={styles.btnTxt}>{lang === 'ar' ? 'طلب رابط جديد' : 'Request New Link'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.replace('/auth/login' as any)} style={{ marginTop: 16 }}>
            <Text style={{ color: colors.textDim, fontSize: 13 }}>← {lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Login'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Success state ----------
  if (done) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={styles.body}>
          <View style={[styles.iconBig, { backgroundColor: colors.primary + '22' }]}>
            <Ionicons name="checkmark-circle" size={64} color={colors.primary} />
          </View>
          <Text style={styles.bigTitle}>{lang === 'ar' ? '✓ تم تغيير كلمة المرور' : '✓ Password Changed'}</Text>
          <Text style={styles.subTxt}>
            {lang === 'ar'
              ? 'تم إعادة تعيين كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.'
              : 'Your password has been successfully reset. You can now log in with your new password.'}
          </Text>
          <TouchableOpacity testID="goto-login" style={styles.btn} onPress={() => router.replace('/auth/login' as any)}>
            <Text style={styles.btnTxt}>{lang === 'ar' ? 'تسجيل الدخول' : 'Go to Login'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Form state ----------
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity onPress={() => router.replace('/auth/login' as any)} style={styles.iconBtn}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{lang === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.iconBig}>
            <Ionicons name="lock-closed" size={48} color={colors.primary} />
          </View>
          <Text style={styles.bigTitle}>{lang === 'ar' ? '🔐 كلمة مرور جديدة' : '🔐 New Password'}</Text>
          <Text style={styles.subTxt}>
            {lang === 'ar'
              ? 'أدخل كلمة المرور الجديدة. يجب أن تكون 6 أحرف على الأقل.'
              : 'Enter your new password. Must be at least 6 characters.'}
          </Text>

          <Text style={styles.lbl}>{lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}</Text>
          <View style={styles.inputRow}>
            <TextInput
              testID="reset-pw"
              value={pw}
              onChangeText={(v) => { setPw(v); setErr(null); }}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              style={styles.inputFlex}
            />
            <TouchableOpacity onPress={() => setShowPw(!showPw)} style={{ padding: 8 }}>
              <Ionicons name={showPw ? 'eye-off' : 'eye'} size={18} color={colors.textDim} />
            </TouchableOpacity>
          </View>

          <Text style={styles.lbl}>{lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm Password'}</Text>
          <View style={styles.inputRow}>
            <TextInput
              testID="reset-pw2"
              value={pw2}
              onChangeText={(v) => { setPw2(v); setErr(null); }}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              style={styles.inputFlex}
            />
          </View>

          {err ? (
            <View style={styles.errBox}>
              <Ionicons name="warning" size={14} color="#ef4444" />
              <Text style={styles.errTxt}>{err}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            testID="reset-submit"
            style={[styles.btn, { opacity: busy ? 0.6 : 1 }]}
            onPress={submit}
            disabled={busy}
          >
            {busy ? <ActivityIndicator color={colors.primaryText} /> : (
              <Text style={styles.btnTxt}>{lang === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace('/auth/login' as any)} style={{ marginTop: 16 }}>
            <Text style={{ color: colors.textDim, fontSize: 13 }}>← {lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Login'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  body: { flexGrow: 1, padding: space.xl, alignItems: 'center', justifyContent: 'center' },
  iconBig: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primary + '22', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  bigTitle: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  subTxt: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 24, maxWidth: 380 },
  lbl: { alignSelf: 'stretch', color: colors.textDim, fontSize: 11, marginBottom: 4, fontWeight: '700', maxWidth: 380, width: '100%' },
  inputRow: { width: '100%', maxWidth: 380, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: 12, paddingRight: 8 },
  inputFlex: { flex: 1, color: colors.text, padding: 14, fontSize: 14 },
  btn: { width: '100%', maxWidth: 380, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center', marginTop: 8 },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  errBox: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#ef444422', borderRadius: radius.sm, padding: 10, marginTop: 4, width: '100%', maxWidth: 380 },
  errTxt: { color: '#ef4444', fontSize: 12, flex: 1 },
});
