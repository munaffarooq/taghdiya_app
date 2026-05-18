// Subscriptions list + subscribe
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Subscriptions() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const [plans, setPlans] = useState<any[]>([]);
  const [mySubs, setMySubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<any>(null);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState(user?.phone || '');

  const load = async () => {
    setLoading(true);
    try {
      const p = await api('/subscriptions/plans'); setPlans(p);
      if (user) { const s = await api('/my/subscriptions'); setMySubs(s); }
    } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, [user]);

  const subscribe = async () => {
    if (!user) { router.push('/auth/login'); return; }
    if (!address || !phone) { Alert.alert('!', 'Address & phone required'); return; }
    try {
      await api('/subscriptions/subscribe', { method: 'POST',
        body: { plan_id: picked.id, delivery_address: address, phone } });
      setPicked(null); setAddress(''); load();
      Alert.alert('✓', 'Subscription started!');
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const cancel = async (sid: string) => {
    if (!confirm('Cancel this subscription?')) return;
    try { await api(`/subscriptions/${sid}/cancel`, { method: 'POST' }); load(); } catch {}
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('subscriptions')}</Text><View style={{ width: 40 }} />
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: 14 }}>
          {mySubs.filter((s: any) => s.status === 'active').length > 0 && (
            <View style={styles.activeBlock}>
              <Text style={styles.subSection}>{t('mySubscriptions')}</Text>
              {mySubs.filter((s: any) => s.status === 'active').map((s: any) => (
                <View key={s.id} testID={`sub-${s.id}`} style={[styles.subRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.subName}>{s.plan_name}</Text>
                    <Text style={styles.subMeta}>${s.price_per_week} {t('perWeek')}</Text>
                  </View>
                  <TouchableOpacity testID={`cancel-${s.id}`} onPress={() => cancel(s.id)} style={styles.cancelBtn}>
                    <Text style={styles.cancelTxt}>{t('cancelSub')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.subSection}>{t('weeklyBoxes')}</Text>
          {plans.map((p: any) => (
            <View key={p.id} testID={`plan-${p.id}`} style={styles.card}>
              <Image source={{ uri: p.image_url }} style={styles.img} />
              <View style={styles.overlay} />
              <View style={styles.cardBody}>
                <Text style={styles.pName}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                <Text style={styles.pDesc} numberOfLines={2}>{lang === 'ar' && p.description_ar ? p.description_ar : p.description}</Text>
                <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.priceTag}><Text style={styles.priceVal}>${p.price_per_week}</Text><Text style={styles.priceUnit}>{p.delivery_frequency === 'monthly' ? t('perMonth') : t('perWeek')}</Text></View>
                  <View style={styles.itemsTag}><Text style={styles.itemsTxt}>{p.items_count} {t('items')}</Text></View>
                  <TouchableOpacity testID={`subscribe-${p.id}`} style={styles.subBtn} onPress={() => setPicked(p)}>
                    <Text style={styles.subBtnTxt}>{t('subscribeNow')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      }

      <Modal visible={!!picked} transparent animationType="slide" onRequestClose={() => setPicked(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{picked?.name}</Text>
            <Text style={styles.modalPrice}>${picked?.price_per_week} {t('perWeek')}</Text>
            <TextInput testID="sub-address" value={address} onChangeText={setAddress} placeholder={t('deliveryAddress')} placeholderTextColor={colors.textMuted} style={styles.input} multiline />
            <TextInput testID="sub-phone" value={phone} onChangeText={setPhone} placeholder={t('phone')} placeholderTextColor={colors.textMuted} style={styles.input} keyboardType="phone-pad" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity testID="confirm-sub" style={styles.btn} onPress={subscribe}>
                <Text style={styles.btnTxt}>{t('subscribeNow')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnGhost} onPress={() => setPicked(null)}>
                <Text style={styles.btnGhostTxt}>{t('cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  subSection: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 6 },
  activeBlock: { backgroundColor: colors.cardHi, padding: space.md, borderRadius: radius.md, gap: 8 },
  subRow: { backgroundColor: colors.card, padding: 12, borderRadius: radius.sm, alignItems: 'center' },
  subName: { color: colors.text, fontWeight: '700' },
  subMeta: { color: colors.primary, fontSize: 12, marginTop: 2 },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1, borderColor: colors.danger },
  cancelTxt: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  card: { height: 240, borderRadius: radius.lg, overflow: 'hidden', position: 'relative' },
  img: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,20,16,0.65)' },
  cardBody: { padding: space.md, marginTop: 'auto' },
  pName: { color: colors.text, fontSize: 18, fontWeight: '900' },
  pDesc: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  metaRow: { gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' as any },
  priceTag: { flexDirection: 'row', alignItems: 'baseline', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  priceVal: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  priceUnit: { color: colors.primaryText, fontSize: 10, fontWeight: '700' },
  itemsTag: { backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  itemsTxt: { color: colors.text, fontSize: 11, fontWeight: '600' },
  subBtn: { marginLeft: 'auto', backgroundColor: colors.text, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.full },
  subBtnTxt: { color: colors.bg, fontWeight: '800', fontSize: 12 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.bg, padding: space.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 10 },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  modalPrice: { color: colors.primary, fontSize: 16, fontWeight: '800' },
  input: { backgroundColor: colors.card, color: colors.text, padding: 14, borderRadius: radius.md, fontSize: 14 },
  btn: { flex: 1, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center' },
  btnTxt: { color: colors.primaryText, fontWeight: '900' },
  btnGhost: { paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  btnGhostTxt: { color: colors.text, fontWeight: '700' },
});
