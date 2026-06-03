import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

export default function Profile() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { user, logout, api } = useAuth();
  const guard = useAuthGuard();
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => { if (guard.ready && user) api('/my/orders').then(setOrders).catch(() => {}); }, [guard.ready, user]);

  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('profile')}</Text><View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg }}>
        <View style={styles.userCard}>
          <View style={styles.avatar}><Text style={styles.avatarTxt}>{user.full_name?.[0]?.toUpperCase()}</Text></View>
          <Text style={styles.userName}>{user.full_name}</Text>
          <Text style={styles.userMeta}>{user.email}</Text>
          <View style={styles.roleBadge}><Text style={styles.roleTxt}>{user.role.toUpperCase()}</Text></View>
        </View>

        {user.role === 'admin' && (
          <TouchableOpacity testID="admin-btn" style={styles.linkRow} onPress={() => router.push('/admin')}>
            <Ionicons name="shield" size={22} color={colors.primary} />
            <Text style={styles.linkTxt}>{t('adminDashboard')}</Text>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textDim} />
          </TouchableOpacity>
        )}

        <Text style={styles.section}>{t('myOrders')} ({orders.length})</Text>
        {orders.map((o: any) => (
          <TouchableOpacity key={o.id} testID={`order-${o.id}`} style={styles.orderCard} onPress={() => router.push(`/track/${o.id}`)}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
              <Text style={styles.orderId}>#{o.id.slice(0, 8)}</Text>
              <Text style={[styles.orderStatus, { color: colors.primary }]}>{o.status}</Text>
            </View>
            <Text style={styles.orderItems}>{o.items.length} items • ${o.total}</Text>
            <Text style={styles.orderMeta}>{o.payment_method.toUpperCase()} • Tap to track</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={async () => { await logout(); router.replace('/'); }}>
          <Ionicons name="log-out" size={18} color={colors.danger} />
          <Text style={styles.logoutTxt}>{t('logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  userCard: { alignItems: 'center', padding: space.xl, backgroundColor: colors.card, borderRadius: radius.lg },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 32 },
  userName: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 12 },
  userMeta: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  roleBadge: { marginTop: 10, backgroundColor: colors.cardHi, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full },
  roleTxt: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  linkRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginTop: space.md, gap: 10 },
  linkTxt: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  section: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: space.lg, marginBottom: space.sm },
  orderCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8 },
  orderId: { color: colors.text, fontWeight: '700', fontSize: 13 },
  orderStatus: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  orderItems: { color: colors.text, fontSize: 14, marginTop: 4 },
  orderMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: space.xl, padding: 14, backgroundColor: colors.card, borderRadius: radius.full },
  logoutTxt: { color: colors.danger, fontWeight: '700' },
});
