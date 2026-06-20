import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';
import { pickImageAsBase64 } from '../src/imagePicker';

export default function Profile() {
  const router = useRouter();
  const { t, isRTL, lang } = useI18n();
  const { user, logout, api, refreshUser } = useAuth();
  const guard = useAuthGuard();
  const [orders, setOrders] = useState<any[]>([]);
  const [vendorOrders, setVendorOrders] = useState<any[]>([]);
  const [activeSub, setActiveSub] = useState<any>(null);
  const [myVendor, setMyVendor] = useState<any>(null);
  const [uploading, setUploading] = useState<'profile' | 'cover' | null>(null);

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
      // Fetch vendor orders separately (orders FOR my products)
      api('/vendor/orders').then(setVendorOrders).catch(() => {});
    }
  }, [guard.ready, user]);

  const uploadImage = async (kind: 'profile' | 'cover') => {
    const aspect: [number, number] = kind === 'profile' ? [1, 1] : [3, 1];
    const picked = await pickImageAsBase64({ aspect, quality: 0.7, maxBytes: 5 * 1024 * 1024 });
    if (!picked) return;
    setUploading(kind);
    try {
      const body: any = {};
      if (kind === 'profile') body.profile_image = picked.dataUri;
      else body.cover_image = picked.dataUri;
      await api('/users/me/media', { method: 'PUT', body: JSON.stringify(body) });
      await refreshUser?.();
      Alert.alert('✓', lang === 'ar' ? 'تم تحديث الصورة' : 'Image updated');
    } catch (e: any) {
      Alert.alert(lang === 'ar' ? 'فشل التحديث' : 'Update failed', e?.message || 'Error');
    }
    setUploading(null);
  };

  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('profile')}</Text><View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 0 }}>
        {/* Cover + profile header */}
        <View style={styles.coverWrap}>
          {user.cover_image ? (
            <Image source={{ uri: user.cover_image }} style={styles.coverImg} />
          ) : (
            <View style={[styles.coverImg, styles.coverPlaceholder]}>
              <Ionicons name="image-outline" size={40} color={colors.textDim} />
              <Text style={styles.coverHint}>{lang === 'ar' ? 'أضف صورة غلاف' : 'Add a cover photo'}</Text>
            </View>
          )}
          <TouchableOpacity testID="edit-cover" style={[styles.coverBtn, { right: 12 }]} onPress={() => uploadImage('cover')}>
            {uploading === 'cover' ? <ActivityIndicator color="#fff" size="small" /> : (
              <>
                <Ionicons name="camera" size={14} color="#fff" />
                <Text style={styles.coverBtnTxt}>{lang === 'ar' ? 'تغيير الغلاف' : 'Edit cover'}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.avatarRow}>
          <View style={styles.avatarWrap}>
            {user.profile_image ? (
              <Image source={{ uri: user.profile_image }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}><Text style={styles.avatarTxt}>{user.full_name?.[0]?.toUpperCase()}</Text></View>
            )}
            <TouchableOpacity testID="edit-avatar" style={styles.avatarBtn} onPress={() => uploadImage('profile')}>
              {uploading === 'profile' ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="camera" size={14} color="#fff" />}
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.lg, paddingTop: 8, paddingBottom: space.lg }}>
        <View style={styles.userCard}>
          <Text style={styles.userName}>{user.full_name}</Text>
          <Text style={styles.userMeta}>{user.email}</Text>
          <View style={styles.roleBadge}><Text style={styles.roleTxt}>{user.role.toUpperCase()}</Text></View>
          {user.bio ? <Text style={styles.userBio}>{user.bio}</Text> : null}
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

            <TouchableOpacity testID="goto-wallet" style={styles.linkRow} onPress={() => router.push('/wallet')}>
              <Ionicons name="wallet" size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTxt}>{lang === 'ar' ? '💰 محفظتي' : '💰 My Wallet'}</Text>
                <Text style={styles.linkSub}>{lang === 'ar' ? 'الأرصدة وطلب السحب' : 'Balances & withdrawal requests'}</Text>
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

        {/* === Vendor Store Orders (for vendor accounts) — SEPARATE section === */}
        {(user.role === 'vendor' || user.role === 'admin') && (
          <>
            <Text style={styles.section}>📦 {lang === 'ar' ? 'طلبات متجري' : 'My Store Orders'} ({vendorOrders.length})</Text>
            {vendorOrders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="cube-outline" size={28} color={colors.textMuted} />
                <Text style={styles.emptyTxt}>{lang === 'ar' ? 'لا توجد طلبات لمتجرك بعد' : 'No store orders yet'}</Text>
              </View>
            ) : (
              <>
                {vendorOrders.slice(0, 3).map((o: any) => {
                  const phase = o.phase || 'pending';
                  const phaseColor: any = { pending: '#FFB347', preparing: '#7BBED8', in_transit: '#E8B86C', delivered: colors.primary, confirmed: '#82C875', cancelled: '#D87B7B' };
                  const phaseLabelAr: any = { pending: 'قيد التنفيذ', preparing: 'قيد الإعداد', in_transit: 'قيد التوصيل', delivered: 'تم التوصيل', confirmed: 'تم الاستلام', cancelled: 'ملغي' };
                  return (
                    <TouchableOpacity key={o.id} style={styles.orderCard} onPress={() => router.push('/vendor-dashboard' as any)}>
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={styles.orderId}>#{o.id.slice(0, 8)} • ${o.total}</Text>
                        <View style={{ backgroundColor: (phaseColor[phase] || '#777') + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                          <Text style={{ color: phaseColor[phase] || '#777', fontSize: 10, fontWeight: '900' }}>{lang === 'ar' ? phaseLabelAr[phase] : phase}</Text>
                        </View>
                      </View>
                      <Text style={styles.orderItems}>👤 {o.customer_name} • 🛒 {(o.items || []).length} {lang === 'ar' ? 'عنصر' : 'items'}</Text>
                      <Text style={styles.orderMeta}>{lang === 'ar' ? 'انقر لإدارة الطلب' : 'Tap to manage in vendor dashboard'}</Text>
                    </TouchableOpacity>
                  );
                })}
                {vendorOrders.length > 3 && (
                  <TouchableOpacity onPress={() => router.push('/vendor-dashboard' as any)} style={styles.linkRow}>
                    <Ionicons name="open" size={20} color={colors.primary} />
                    <Text style={[styles.linkTxt, { color: colors.primary }]}>{lang === 'ar' ? `عرض جميع الطلبات (${vendorOrders.length})` : `View all orders (${vendorOrders.length})`}</Text>
                    <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.primary} />
                  </TouchableOpacity>
                )}
              </>
            )}
          </>
        )}

        {/* === Customer-side orders (personal purchases) === */}
        <Text style={styles.section}>🛍️ {lang === 'ar' ? 'مشترياتي' : 'My Purchases'} ({orders.length})</Text>
        {orders.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="bag-outline" size={28} color={colors.textMuted} />
            <Text style={styles.emptyTxt}>{lang === 'ar' ? 'لا توجد مشتريات بعد' : 'No purchases yet'}</Text>
          </View>
        )}
        {orders.map((o: any) => (
          <TouchableOpacity key={o.id} testID={`order-${o.id}`} style={styles.orderCard} onPress={() => router.push(`/track/${o.id}`)}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
              <Text style={styles.orderId}>#{o.id.slice(0, 8)}</Text>
              <Text style={[styles.orderStatus, { color: colors.primary }]}>{o.status}</Text>
            </View>
            <Text style={styles.orderItems}>{o.items.length} items • ${o.total}</Text>
            <Text style={styles.orderMeta}>{o.payment_method.toUpperCase()} • {lang === 'ar' ? 'انقر للتتبع' : 'Tap to track'}</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={async () => { await logout(); router.replace('/'); }}>
          <Ionicons name="log-out" size={18} color={colors.danger} />
          <Text style={styles.logoutTxt}>{t('logout')}</Text>
        </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  // Cover + avatar header
  coverWrap: { width: '100%', height: 180, backgroundColor: colors.card, position: 'relative', overflow: 'hidden' },
  coverImg: { width: '100%', height: '100%' },
  coverPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.cardHi },
  coverHint: { color: colors.textDim, fontSize: 12 },
  coverBtn: { position: 'absolute', bottom: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6 },
  coverBtnTxt: { color: '#fff', fontSize: 11, fontWeight: '700' },
  avatarRow: { paddingHorizontal: space.lg, marginTop: -50, alignItems: 'flex-start' },
  avatarWrap: { width: 100, height: 100, borderRadius: 50, position: 'relative', borderWidth: 4, borderColor: colors.bg, backgroundColor: colors.bg },
  avatarImg: { width: '100%', height: '100%', borderRadius: 50 },
  avatarFallback: { width: '100%', height: '100%', borderRadius: 50, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarBtn: { position: 'absolute', bottom: 0, right: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  // User card
  userCard: { alignItems: 'flex-start', padding: space.md, backgroundColor: colors.card, borderRadius: radius.lg, marginTop: 8 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 36 },
  userName: { color: colors.text, fontSize: 20, fontWeight: '800' },
  userBio: { color: colors.textDim, fontSize: 13, marginTop: 6, lineHeight: 18 },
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
  emptyCard: { backgroundColor: colors.card, padding: 18, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', marginBottom: 8 },
  emptyTxt: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 6 },
});
