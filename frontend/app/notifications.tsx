// In-app notifications inbox
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

export default function Notifications() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { setList(await api('/notifications')); } catch {}
    setLoading(false);
  };

  useEffect(() => {
    if (!guard.ready || !user) return;
    load();
  }, [guard.ready, user]);

  const open = async (n: any) => {
    if (!n.read) { try { await api(`/notifications/${n.id}/read`, { method: 'POST' }); } catch {} }
    if (n.link) router.push(n.link);
    load();
  };

  const markAll = async () => {
    try { await api('/notifications/read-all', { method: 'POST' }); load(); } catch {}
  };

  if (!user) return null;
  const unread = list.filter((n: any) => !n.read).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('notifications')} {unread > 0 && <Text style={{ color: colors.primary }}>({unread})</Text>}</Text>
        {unread > 0 ? <TouchableOpacity testID="mark-all" onPress={markAll}><Text style={styles.markAll}>{t('markAllRead')}</Text></TouchableOpacity> : <View style={{ width: 40 }} />}
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        list.length === 0 ? <View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Ionicons name="notifications-off-outline" size={64} color={colors.textMuted} />
          <Text style={{ color: colors.textDim, marginTop: 12 }}>{t('noNotifications')}</Text>
        </View> :
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 8, paddingBottom: 60 }}>
          {list.map((n: any) => (
            <TouchableOpacity key={n.id} testID={`notif-${n.id}`} style={[styles.card, !n.read && styles.unread]} onPress={() => open(n)}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }]}>
                <View style={[styles.dot, !n.read ? { backgroundColor: colors.primary } : { backgroundColor: 'transparent' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.nTitle, !n.read && { fontWeight: '900' }]}>{n.title}</Text>
                  {n.body ? <Text style={styles.nBody}>{n.body}</Text> : null}
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  markAll: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md },
  unread: { backgroundColor: colors.cardHi, borderLeftWidth: 3, borderLeftColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4 },
  nTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  nBody: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
