// Payment result page — polls Stripe checkout status after redirect
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;
const MAX_ATTEMPTS = 10;
const POLL_MS = 2000;

type State = 'polling' | 'success' | 'cancel' | 'expired' | 'error';

export default function PaymentResult() {
  const router = useRouter();
  const { lang, isRTL } = useI18n();
  const { token } = useAuth();
  const params = useLocalSearchParams<{ status?: string; session_id?: string }>();
  const [state, setState] = useState<State>('polling');
  const [info, setInfo] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const attemptsRef = useRef(0);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (params?.status === 'cancel') {
      setState('cancel');
      return;
    }
    if (!params?.session_id || !token) {
      setState('error');
      setError(lang === 'ar' ? 'بيانات الدفع غير مكتملة' : 'Missing payment data');
      return;
    }
    pollStatus();
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.session_id, params?.status, token]);

  const pollStatus = async () => {
    if (!params?.session_id) return;
    attemptsRef.current += 1;
    if (attemptsRef.current > MAX_ATTEMPTS) {
      setState('expired');
      return;
    }
    try {
      const r = await fetch(`${API}/api/payments/checkout/status/${params.session_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        // 5xx errors: retry silently; 4xx errors: surface
        if (r.status >= 500) {
          timerRef.current = setTimeout(pollStatus, POLL_MS);
          return;
        }
        const err = await r.json().catch(() => ({}));
        setError(err.detail || `Status check failed (${r.status})`);
        setState('error');
        return;
      }
      const data = await r.json();
      setInfo(data);
      if (data.payment_status === 'paid' || data.status === 'complete') {
        setState('success');
        return;
      }
      if (data.status === 'expired') {
        setState('expired');
        return;
      }
      // Still pending — poll again
      timerRef.current = setTimeout(pollStatus, POLL_MS);
    } catch (e: any) {
      // Network error — retry silently
      timerRef.current = setTimeout(pollStatus, POLL_MS);
    }
  };

  const nextRoute = () => {
    if (info?.kind === 'vendor_plan') return '/vendor-dashboard';
    if (info?.kind === 'order') return `/track/${info.reference_id}`;
    return '/';
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.container}>
        {state === 'polling' && (
          <View style={styles.box}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>{lang === 'ar' ? 'جاري التحقق من الدفع...' : 'Verifying payment...'}</Text>
            <Text style={styles.sub}>{lang === 'ar' ? 'يرجى الانتظار، لا تغلق الصفحة.' : 'Please wait. Do not close this page.'}</Text>
          </View>
        )}

        {state === 'success' && (
          <View style={styles.box}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primary + '22', borderColor: colors.primary }]}>
              <Ionicons name="checkmark-circle" size={64} color={colors.primary} />
            </View>
            <Text style={styles.titleSuccess}>{lang === 'ar' ? 'تم الدفع بنجاح ✓' : 'Payment Successful ✓'}</Text>
            <Text style={styles.sub}>
              {info?.kind === 'vendor_plan'
                ? (lang === 'ar' ? 'تم تفعيل اشتراكك. يمكنك الآن إضافة المنتجات.' : 'Your subscription is active. You can now add products.')
                : (lang === 'ar' ? 'تم تأكيد دفعتك بنجاح.' : 'Your payment has been confirmed.')}
            </Text>
            {info?.amount_total ? (
              <View style={styles.amountBox}>
                <Text style={styles.amountLbl}>{lang === 'ar' ? 'المبلغ المدفوع' : 'Amount Paid'}</Text>
                <Text style={styles.amountVal}>${(info.amount_total / 100).toFixed(2)} {info.currency?.toUpperCase()}</Text>
              </View>
            ) : null}
            <TouchableOpacity testID="continue-btn" style={styles.btn} onPress={() => router.replace(nextRoute() as any)}>
              <Text style={styles.btnTxt}>
                {info?.kind === 'vendor_plan'
                  ? (lang === 'ar' ? 'الذهاب للمتجر' : 'Go to Dashboard')
                  : (lang === 'ar' ? 'تتبع الطلب' : 'Track Order')}
              </Text>
              <Ionicons name={isRTL ? 'arrow-back' : 'arrow-forward'} size={18} color={colors.primaryText} />
            </TouchableOpacity>
          </View>
        )}

        {state === 'cancel' && (
          <View style={styles.box}>
            <View style={[styles.iconCircle, { backgroundColor: '#D87B7B22', borderColor: '#D87B7B' }]}>
              <Ionicons name="close-circle" size={64} color="#D87B7B" />
            </View>
            <Text style={[styles.titleSuccess, { color: '#D87B7B' }]}>{lang === 'ar' ? 'تم إلغاء الدفع' : 'Payment Cancelled'}</Text>
            <Text style={styles.sub}>{lang === 'ar' ? 'لم يتم خصم أي مبلغ من حسابك.' : 'No charge was made on your account.'}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/vendor-plans' as any)}>
              <Text style={styles.btnTxt}>{lang === 'ar' ? 'العودة للباقات' : 'Back to Plans'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {state === 'expired' && (
          <View style={styles.box}>
            <View style={[styles.iconCircle, { backgroundColor: '#E8B86C22', borderColor: '#E8B86C' }]}>
              <Ionicons name="time" size={64} color="#E8B86C" />
            </View>
            <Text style={[styles.titleSuccess, { color: '#E8B86C' }]}>{lang === 'ar' ? 'انتهت صلاحية الجلسة' : 'Session Expired'}</Text>
            <Text style={styles.sub}>{lang === 'ar' ? 'يرجى المحاولة مرة أخرى.' : 'Please try again.'}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/vendor-plans' as any)}>
              <Text style={styles.btnTxt}>{lang === 'ar' ? 'حاول مجدداً' : 'Try Again'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {state === 'error' && (
          <View style={styles.box}>
            <View style={[styles.iconCircle, { backgroundColor: '#D87B7B22', borderColor: '#D87B7B' }]}>
              <Ionicons name="alert-circle" size={64} color="#D87B7B" />
            </View>
            <Text style={[styles.titleSuccess, { color: '#D87B7B' }]}>{lang === 'ar' ? 'خطأ' : 'Error'}</Text>
            <Text style={styles.sub}>{error || (lang === 'ar' ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.')}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/' as any)}>
              <Text style={styles.btnTxt}>{lang === 'ar' ? 'الصفحة الرئيسية' : 'Home'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  box: { width: '100%', maxWidth: 400, alignItems: 'center', backgroundColor: colors.card, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  iconCircle: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  title: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 18, textAlign: 'center' },
  titleSuccess: { color: colors.primary, fontSize: 20, fontWeight: '900', marginTop: 16, textAlign: 'center' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 8, textAlign: 'center', lineHeight: 20 },
  amountBox: { marginTop: 18, padding: 12, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', minWidth: 200 },
  amountLbl: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  amountVal: { color: colors.primary, fontSize: 22, fontWeight: '900', marginTop: 2 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: radius.full, marginTop: 22 },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
});
