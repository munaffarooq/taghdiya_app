// Order tracking timeline for customer
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { colors, radius, space } from '../../src/theme';

export default function TrackOrder() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, isRTL } = useI18n();
  const { api } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => { api(`/orders/${id}/track`).then(setData).catch(() => {}); }, [id]);

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} /></SafeAreaView>;
  const o = data.order;
  const labels: any = { new: t('orderPlaced'), assigned: t('driverAssigned'), in_transit: t('onTheWay'), delivered: t('delivered') };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('trackOrder')}</Text><View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        <View style={styles.summary}>
          <Text style={styles.orderId}>#{o.id.slice(0, 8)}</Text>
          <Text style={styles.total}>${o.total} • {o.items.length} items</Text>
          <Text style={styles.meta}>{o.payment_method.toUpperCase()} • {o.payment_status}</Text>
          {o.delivery_assignee_name && <Text style={styles.driver}>🚚 {o.delivery_assignee_name}</Text>}
        </View>

        <Text style={styles.section}>Status</Text>
        <View style={styles.timeline}>
          {data.timeline.map((step: any, idx: number) => (
            <View key={step.step} style={[styles.tlRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={[styles.tlIconCol]}>
                <View style={[styles.tlIcon, step.done && styles.tlIconDone]}>
                  {step.done ? <Ionicons name="checkmark" size={14} color={colors.bg} /> : <Text style={styles.tlNum}>{idx + 1}</Text>}
                </View>
                {idx < data.timeline.length - 1 && <View style={[styles.tlLine, step.done && { backgroundColor: colors.primary }]} />}
              </View>
              <View style={{ flex: 1, paddingVertical: 4 }}>
                <Text style={[styles.tlLabel, step.done && { color: colors.text }]}>{labels[step.step] || step.label}</Text>
                {step.ts && <Text style={styles.tlTs}>{new Date(step.ts).toLocaleString()}</Text>}
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.section}>{t('deliveryAddress')}</Text>
        <View style={styles.addrCard}>
          <Ionicons name="location" size={18} color={colors.primary} />
          <Text style={styles.addr}>{o.delivery_address}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  summary: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, gap: 4 },
  orderId: { color: colors.text, fontSize: 18, fontWeight: '800' },
  total: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  meta: { color: colors.textDim, fontSize: 12 },
  driver: { color: colors.accent, fontSize: 13, marginTop: 8, fontWeight: '700' },
  section: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: space.lg, marginBottom: 8 },
  timeline: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md },
  tlRow: { alignItems: 'flex-start', gap: 12 },
  tlIconCol: { alignItems: 'center', width: 26 },
  tlIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  tlIconDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  tlNum: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  tlLine: { width: 2, height: 30, backgroundColor: colors.border, marginVertical: 2 },
  tlLabel: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  tlTs: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  addrCard: { flexDirection: 'row', gap: 10, backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, alignItems: 'center' },
  addr: { color: colors.text, fontSize: 13, flex: 1 },
});
