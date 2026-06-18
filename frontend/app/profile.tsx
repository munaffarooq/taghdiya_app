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
  const { t, isRTL, lang } = useI18n();
  const { user, logout, api } = useAuth();
  const guard = useAuthGuard();
  const [orders, setOrders] = useState<any[]>([]);
  const [activeSub, setActiveSub] = useState<any>(null);
  const [myVendor, setMyVendor] = useState<any>(null);

  useEffect(() => {
    if (!guard.ready || !user) return;
    api('/my/orders').then(setOrders).catch(() => {});
    if (user.role === 'vendor' || user.role === 'admin') {
      api('/vendor-plans/my').then((subs: any[]) => {
        const a = (subs || []).find((s: any) => s.status === 'active');
        setActiveSub(a || null);
      }).catch(() => {});
      api('/my/vendors').then((vs: any[]) => {
        if (vs && vs.length > 0) setMyVendor(vs[0]);
      }).catch(() => {});
    }
  }, [guard.ready, user]);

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

        {(user.role === 'vendor' || user.role === 'admin') && (
          <>
            <Text style={styles.section}>{lang === 'ar' ? 'إدارة متجري' : 'My Store Management'}</Text>

            {/* Subscription status banner */}
            <View style={[styles.subBanner, { borderColor: activeSub ? colors.primary + '55' : '#D87B7B55', backgroundColor: (activeSub ? colors.primary : '#D87B7B') + '15' }]}>
              <Ionicons name={activeSub ? 'checkmark-circle' : 'alert-circle'} size={22} color={activeSub ? colors.primary : '#D87B7B'} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.subBannerTxt, { color: activeSub ? colors.primary : '#D87B7B' }]}>
                  {activeSub
                    ? (lang === 'ar' ? `خطة ${activeSub.plan_name_ar || activeSub.plan_name} نشطة` : `${activeSub.plan_name} plan active`)
                    : (lang === 'ar' ? 'لا يوجد اشتراك نشط — لإضافة منتجات، اشترك أولاً' : 'No active subscription — subscribe to add products')}
                </Text>
                {activeSub ? <Text style={styles.subBannerMeta}>{lang === 'ar' ? 'ينتهي:' : 'Expires:'} {new Date(activeSub.expires_at).toLocaleDateString()}</Text> : null}
              </View>
            </View>

            <TouchableOpacity testID="goto-vendor-dashboard" style={styles.linkRow} onPress={() => router.push('/vendor-dashboard')}>
              <Ionicons name="storefront" size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTxt}>{myVendor ? (lang === 'ar' ? 'منتجاتي (إضافة / تعديل)' : 'My Products (Add / Edit)') : t('createStore')}</Text>
                <Text style={styles.linkSub}>{lang === 'ar' ? 'إدارة المنتجات والمتجر' : 'Manage products and store'}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity testID="goto-add-product" style={styles.linkRow} onPress={() => {
              if (!activeSub) {
                router.push('/vendor-plans');
              } else {
                router.push('/vendor-dashboard?action=add-product' as any);
              }
            }}>
              <Ionicons name="add-circle" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTxt}>{lang === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product'}</Text>
                <Text style={styles.linkSub}>{activeSub ? (lang === 'ar' ? 'يتطلب موافقة الأدمن' : 'Requires admin approval') : (lang === 'ar' ? '⚠️ يتطلب اشتراك نشط' : '⚠️ Active subscription required')}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity testID="goto-vendor-plans" style={styles.linkRow} onPress={() => router.push('/vendor-plans')}>
              <Ionicons name="diamond" size={22} color="#E8B86C" />
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTxt}>{activeSub ? (lang === 'ar' ? 'اشتراكي / ترقية' : 'My Subscription / Upgrade') : (lang === 'ar' ? 'اشترك في باقة' : 'Subscribe to a Plan')}</Text>
                <Text style={styles.linkSub}>{lang === 'ar' ? 'الدفع والاشتراكات' : 'Payment & subscription plans'}</Text>
              </View>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textDim} />
            </TouchableOpacity>

            <TouchableOpacity testID="goto-notifications" style={styles.linkRow} onPress={() => router.push('/notifications')}>
              <Ionicons name="notifications" size={22} color="#7BBED8" />
              <Text style={styles.linkTxt}>{t('notifications')}</Text>
              <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textDim} />
            </TouchableOpacity>
          </>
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
  linkRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginTop: space.sm, gap: 10 },
  linkTxt: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  linkSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  subBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: space.md, borderRadius: radius.md, borderWidth: 1, marginBottom: space.sm },
  subBannerTxt: { fontSize: 13, fontWeight: '800' },
  subBannerMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  section: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: space.lg, marginBottom: space.sm },
  orderCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8 },
  orderId: { color: colors.text, fontWeight: '700', fontSize: 13 },
  orderStatus: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  orderItems: { color: colors.text, fontSize: 14, marginTop: 4 },
  orderMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: space.xl, padding: 14, backgroundColor: colors.card, borderRadius: radius.full },
  logoutTxt: { color: colors.danger, fontWeight: '700' },
});
