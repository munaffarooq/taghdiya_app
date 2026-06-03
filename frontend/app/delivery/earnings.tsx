import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../../src/i18n';
import { useAuth } from '../../src/auth';
import { useAuthGuard } from '../../src/useAuthGuard';
import { colors, radius, space } from '../../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function DeliveryEarnings() {
  const router = useRouter();
  const { t, lang, isRTL } = useI18n();
  const { user, token } = useAuth();
  const guard = useAuthGuard({ roles: ['delivery', 'admin'] });
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!guard.ready || !token) return;
    fetch(`${API}/api/delivery/earnings`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [guard.ready, token]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.topbar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('earnings')}</Text>
        <View style={{ width: 38 }} />
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 16 }}>
          <View style={styles.bigCard}>
            <MaterialCommunityIcons name="wallet" size={32} color={colors.primary} />
            <Text style={styles.bigLabel}>{t('earnings')}</Text>
            <Text style={styles.bigValue}>${data?.total_earnings?.toFixed?.(2) || '0.00'}</Text>
            <Text style={styles.bigSub}>{data?.total_deliveries || 0} {t('totalDeliveries')}</Text>
          </View>
          <View style={[{ flexDirection: 'row', gap: 10 }]}>
            <View style={styles.smallCard}>
              <MaterialCommunityIcons name="calendar-week" size={22} color={colors.accent} />
              <Text style={styles.smallVal}>${data?.week_earnings?.toFixed?.(2) || '0.00'}</Text>
              <Text style={styles.smallLabel}>{t('thisWeek')}</Text>
            </View>
            <View style={styles.smallCard}>
              <MaterialCommunityIcons name="truck-fast" size={22} color="#7BBED8" />
              <Text style={styles.smallVal}>{data?.week_deliveries || 0}</Text>
              <Text style={styles.smallLabel}>{t('thisWeek')}</Text>
            </View>
          </View>
          <View style={styles.commCard}>
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }]}>
              <MaterialCommunityIcons name="percent" size={20} color={colors.primary} />
              <Text style={styles.commTitle}>{t('commissionRate')}</Text>
            </View>
            <Text style={styles.commValue}>{data?.commission_percent || 75}% {t('driverShare')}</Text>
            <Text style={styles.commDesc}>{lang === 'ar' ? 'تحصل على هذه النسبة من كل رسوم توصيل' : 'You get this share of every delivery fee'}</Text>
          </View>
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topbar: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  bigCard: { backgroundColor: colors.card, padding: space.lg, borderRadius: radius.lg, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.primary + '55' },
  bigLabel: { color: colors.textDim, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  bigValue: { color: colors.primary, fontSize: 38, fontWeight: '900' },
  bigSub: { color: colors.textDim, fontSize: 13 },
  smallCard: { flex: 1, backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, gap: 4, borderWidth: 1, borderColor: colors.border },
  smallVal: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 6 },
  smallLabel: { color: colors.textDim, fontSize: 11 },
  commCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, gap: 6, borderWidth: 1, borderColor: colors.border },
  commTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  commValue: { color: colors.primary, fontSize: 22, fontWeight: '900' },
  commDesc: { color: colors.textDim, fontSize: 11 },
});
