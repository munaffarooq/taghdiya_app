// Wallet page — view balance, transactions, and request withdrawals
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

export default function WalletPage() {
  const router = useRouter();
  const { lang, isRTL } = useI18n();
  const { api } = useAuth();
  const guard = useAuthGuard();
  const [wallet, setWallet] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [form, setForm] = useState({ amount: '', holder: '', iban: '', bank: '', swift: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const d = await api('/wallet/me');
      setWallet(d.wallet);
      setTxns(d.transactions || []);
    } catch (_e) { /* */ }
    setLoading(false);
  };

  useEffect(() => { if (guard.ready) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [guard.ready]);

  const submitWithdraw = async () => {
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'المبلغ غير صحيح' : 'Invalid amount'); return; }
    if (amount > (wallet?.balance || 0)) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'الرصيد غير كافٍ' : 'Insufficient balance'); return; }
    if (!form.holder.trim() || !form.iban.trim()) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'اسم المستفيد وIBAN مطلوبان' : 'Holder + IBAN required'); return; }
    setSubmitting(true);
    try {
      await api('/wallet/me/withdraw', { method: 'POST', body: JSON.stringify({
        amount, method: 'bank', bank_account_holder: form.holder, bank_iban: form.iban,
        bank_name: form.bank, bank_swift: form.swift, notes: form.notes,
      })});
      Alert.alert('✓', lang === 'ar' ? 'تم إرسال طلب السحب — سيراجعه الأدمن' : 'Withdrawal request sent — admin will review');
      setShowWithdraw(false);
      setForm({ amount: '', holder: '', iban: '', bank: '', swift: '', notes: '' });
      load();
    } catch (e: any) {
      Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', e.message || 'Failed');
    }
    setSubmitting(false);
  };

  const txnIcon = (type: string, dir: string) => {
    if (type === 'order_payout') return { icon: 'cart', color: colors.primary };
    if (type === 'withdrawal')  return { icon: 'arrow-down-circle', color: '#FFB347' };
    if (type === 'refund')      return { icon: 'return-up-back', color: '#7BBED8' };
    if (type === 'refund_clawback') return { icon: 'arrow-undo', color: '#D87B7B' };
    return { icon: dir === 'credit' ? 'add-circle' : 'remove-circle', color: dir === 'credit' ? colors.primary : '#D87B7B' };
  };

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{lang === 'ar' ? '💰 محفظتي' : '💰 My Wallet'}</Text>
        <TouchableOpacity onPress={load} style={styles.iconBtn}><Ionicons name="refresh" size={20} color={colors.text} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        {/* Balance card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLbl}>{lang === 'ar' ? 'الرصيد المتاح' : 'Available Balance'}</Text>
          <Text style={styles.balanceVal}>${(wallet?.balance || 0).toFixed(2)}</Text>
          <Text style={styles.currencyTxt}>{wallet?.currency || 'USD'}</Text>
          <View style={[{ flexDirection: 'row', gap: 16, marginTop: 16 }]}>
            <View style={styles.statBox}>
              <Text style={styles.statLbl}>{lang === 'ar' ? 'إجمالي الأرباح' : 'Total Earned'}</Text>
              <Text style={styles.statVal}>${(wallet?.total_earned || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLbl}>{lang === 'ar' ? 'إجمالي السحب' : 'Total Withdrawn'}</Text>
              <Text style={styles.statVal}>${(wallet?.total_withdrawn || 0).toFixed(2)}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity testID="withdraw-btn" style={styles.withdrawBtn} onPress={() => setShowWithdraw(true)} disabled={(wallet?.balance || 0) <= 0}>
          <Ionicons name="cash-outline" size={20} color={colors.primaryText} />
          <Text style={styles.withdrawBtnTxt}>{lang === 'ar' ? 'طلب سحب للحساب البنكي' : 'Withdraw to Bank Account'}</Text>
        </TouchableOpacity>

        <Text style={styles.section}>{lang === 'ar' ? '📜 المعاملات' : '📜 Transactions'}</Text>
        {txns.length === 0 ? (
          <Text style={styles.empty}>{lang === 'ar' ? 'لا توجد معاملات بعد' : 'No transactions yet'}</Text>
        ) : txns.map((t) => {
          const { icon, color } = txnIcon(t.type, t.direction);
          return (
            <View key={t.id} style={[styles.txnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name={icon as any} size={26} color={color} />
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={styles.txnDesc} numberOfLines={2}>{t.description}</Text>
                <Text style={styles.txnDate}>{new Date(t.created_at).toLocaleString()}</Text>
              </View>
              <Text style={[styles.txnAmt, { color: t.direction === 'credit' ? colors.primary : '#D87B7B' }]}>
                {t.direction === 'credit' ? '+' : '-'}${(t.amount || 0).toFixed(2)}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      {/* Withdraw Modal */}
      <Modal visible={showWithdraw} animationType="slide" transparent onRequestClose={() => setShowWithdraw(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <View style={styles.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }]}>
                <Text style={styles.modalTitle}>{lang === 'ar' ? '💳 طلب سحب' : '💳 Request Withdrawal'}</Text>
                <TouchableOpacity onPress={() => setShowWithdraw(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              <Text style={styles.lbl}>{lang === 'ar' ? 'المبلغ ($)' : 'Amount ($)'}</Text>
              <TextInput testID="wd-amount" placeholder="100.00" placeholderTextColor={colors.textMuted} value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" style={styles.input} />
              <Text style={styles.lbl}>{lang === 'ar' ? 'اسم صاحب الحساب' : 'Account Holder Name'}</Text>
              <TextInput testID="wd-holder" placeholder={lang === 'ar' ? 'الاسم كما يظهر بالبنك' : 'Name as on bank'} placeholderTextColor={colors.textMuted} value={form.holder} onChangeText={(v) => setForm({ ...form, holder: v })} style={styles.input} />
              <Text style={styles.lbl}>IBAN</Text>
              <TextInput testID="wd-iban" placeholder="EG..." placeholderTextColor={colors.textMuted} value={form.iban} onChangeText={(v) => setForm({ ...form, iban: v.toUpperCase() })} style={styles.input} autoCapitalize="characters" />
              <Text style={styles.lbl}>{lang === 'ar' ? 'اسم البنك (اختياري)' : 'Bank Name (optional)'}</Text>
              <TextInput placeholder="—" placeholderTextColor={colors.textMuted} value={form.bank} onChangeText={(v) => setForm({ ...form, bank: v })} style={styles.input} />
              <Text style={styles.lbl}>SWIFT/BIC (optional)</Text>
              <TextInput placeholder="—" placeholderTextColor={colors.textMuted} value={form.swift} onChangeText={(v) => setForm({ ...form, swift: v.toUpperCase() })} style={styles.input} autoCapitalize="characters" />

              <TouchableOpacity testID="wd-submit" style={styles.submitBtn} onPress={submitWithdraw} disabled={submitting}>
                {submitting ? <ActivityIndicator color={colors.primaryText} /> : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color={colors.primaryText} />
                    <Text style={styles.submitBtnTxt}>{lang === 'ar' ? 'إرسال الطلب' : 'Submit Request'}</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.disclaimer}>
                {lang === 'ar'
                  ? '⏳ سيتم مراجعة طلب السحب من قبل الأدمن، عادةً خلال 1-3 أيام عمل.'
                  : '⏳ Withdrawal will be reviewed by admin, typically within 1-3 business days.'}
              </Text>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  balanceCard: { padding: space.xl, borderRadius: radius.lg, backgroundColor: colors.primary, alignItems: 'center' },
  balanceLbl: { color: colors.primaryText, fontSize: 13, fontWeight: '700', opacity: 0.8 },
  balanceVal: { color: colors.primaryText, fontSize: 44, fontWeight: '900', marginTop: 6 },
  currencyTxt: { color: colors.primaryText, fontSize: 11, opacity: 0.7, marginTop: 2, fontWeight: '700' },
  statBox: { flex: 1, backgroundColor: 'rgba(0,0,0,0.15)', padding: 10, borderRadius: radius.md, alignItems: 'center' },
  statLbl: { color: colors.primaryText, fontSize: 10, fontWeight: '700', opacity: 0.7 },
  statVal: { color: colors.primaryText, fontSize: 14, fontWeight: '900', marginTop: 2 },
  withdrawBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.accent, padding: 14, borderRadius: radius.full, marginTop: space.md },
  withdrawBtnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 13 },
  section: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: space.lg, marginBottom: 10 },
  empty: { color: colors.textDim, textAlign: 'center', fontSize: 13, padding: 20 },
  txnRow: { alignItems: 'center', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8 },
  txnDesc: { color: colors.text, fontSize: 13, fontWeight: '700' },
  txnDate: { color: colors.textDim, fontSize: 10, marginTop: 2 },
  txnAmt: { fontSize: 14, fontWeight: '900' },
  modalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.lg, maxHeight: '92%', borderTopWidth: 1, borderColor: colors.border },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  closeBtn: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  lbl: { color: colors.textDim, fontSize: 11, marginBottom: 4, marginTop: 8, fontWeight: '700' },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 14, borderWidth: 1, borderColor: colors.border },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, marginTop: 18 },
  submitBtnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  disclaimer: { color: colors.textDim, fontSize: 11, textAlign: 'center', marginTop: 14, lineHeight: 16 },
});
