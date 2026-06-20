// Vendor dashboard: create store if none, manage existing store products
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';

type Mode = 'overview' | 'create-store' | 'add-product';
const VTYPES = ['store', 'bakery', 'supermarket', 'farm'];

export default function VendorDashboard() {
  const router = useRouter();
  const params = useLocalSearchParams<{ action?: string }>();
  const { t, isRTL, lang } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard({ roles: ['vendor', 'admin'] });
  const [mode, setMode] = useState<Mode>('overview');
  const [loading, setLoading] = useState(true);
  const [myVendor, setMyVendor] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Store form
  const [store, setStore] = useState({ name: '', name_ar: '', type: 'store', description: '', city: '', country: '', cover_url: '', logo_url: '', video_url: '' });
  // Product form
  const [prod, setProd] = useState({ name: '', name_ar: '', retail_price: '', wholesale_price: '', wholesale_min_qty: '10', stock: '100', calories_per_100g: '0', protein_g: '0', carbs_g: '0', fat_g: '0', quality_grade: '8', category: '', image_url: '', video_url: '', description: '' });
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!guard.ready || !user) return;
    if (user.role !== 'vendor' && user.role !== 'admin') return;
    load();
  }, [guard.ready, user]);

  const load = async () => {
    setLoading(true);
    try {
      const vs = await api('/my/vendors');
      if (vs.length > 0) {
        setMyVendor(vs[0]);
        // Vendor sees ALL their products including pending / rejected ones
        const ps = await api(`/products?vendor_id=${vs[0].id}&include_pending=true`);
        setProducts(ps);
        loadOrders();
        // Auto-open add-product if requested via query param
        if (params?.action === 'add-product') {
          setMode('add-product');
        }
      }
    } catch {}
    setLoading(false);
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const o = await api('/vendor/orders');
      setOrders(Array.isArray(o) ? o : []);
    } catch (_e) {
      setOrders([]);
    }
    setOrdersLoading(false);
  };

  const acceptOrder = async (oid: string) => {
    try {
      await api(`/orders/${oid}/vendor-action`, { method: 'POST', body: JSON.stringify({ action: 'accept' }) });
      Alert.alert('✓', lang === 'ar' ? 'تم تأكيد توفر المنتج. الأدمن سيختار شركة الشحن.' : 'Stock confirmed. Admin will assign a shipping company.');
      loadOrders();
    } catch (e: any) { Alert.alert('Error', e.message || 'Failed'); }
  };

  const rejectOrder = async (oid: string) => {
    try {
      await api(`/orders/${oid}/vendor-action`, { method: 'POST', body: JSON.stringify({ action: 'reject', reason: 'Out of stock' }) });
      Alert.alert('✓', lang === 'ar' ? 'تم الرفض' : 'Rejected');
      loadOrders();
    } catch (e: any) { Alert.alert('Error', e.message || 'Failed'); }
  };

  const createStore = async () => {
    if (!store.name || !store.city || !store.country) { Alert.alert('!', 'Name, city and country required'); return; }
    setSubmitting(true);
    try {
      const v = await api('/vendors', { method: 'POST', body: store });
      setMyVendor(v); setMode('overview');
      Alert.alert('✓', 'Store created');
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSubmitting(false);
  };

  const addProduct = async () => {
    if (!prod.name || !prod.retail_price) { Alert.alert('!', 'Name and price required'); return; }
    setSubmitting(true);
    try {
      const payload = { ...prod, vendor_id: myVendor.id,
        retail_price: parseFloat(prod.retail_price) || 0,
        wholesale_price: parseFloat(prod.wholesale_price) || 0,
        wholesale_min_qty: parseInt(prod.wholesale_min_qty) || 10,
        stock: parseInt(prod.stock) || 0,
        calories_per_100g: parseFloat(prod.calories_per_100g) || 0,
        protein_g: parseFloat(prod.protein_g) || 0,
        carbs_g: parseFloat(prod.carbs_g) || 0,
        fat_g: parseFloat(prod.fat_g) || 0,
        quality_grade: parseInt(prod.quality_grade) || 5,
      };
      await (editingProductId
        ? api(`/products/${editingProductId}`, { method: 'PUT', body: payload })
        : api('/products', { method: 'POST', body: payload }));
      setProd({ ...prod, name: '', name_ar: '', retail_price: '', wholesale_price: '', image_url: '', description: '' });
      setEditingProductId(null);
      setMode('overview'); load();
      Alert.alert('✓', editingProductId ? (isRTL ? 'تم تحديث المنتج، يحتاج موافقة الأدمن' : 'Product updated, awaiting admin approval') : (isRTL ? 'تم إرسال المنتج للمراجعة' : 'Product submitted for review'));
    } catch (e: any) {
      const msg = String(e?.message || e || '');
      if (msg.includes('subscription') || msg.includes('Active subscription') || msg.includes('402') || msg.includes('Payment Required')) {
        Alert.alert(
          isRTL ? 'يلزم اشتراك نشط' : 'Active Subscription Required',
          isRTL ? 'لإضافة منتجات، يجب الاشتراك في إحدى باقات البائعين أولاً.' : 'You must subscribe to a vendor plan before adding products.',
          [
            { text: isRTL ? 'لاحقاً' : 'Later', style: 'cancel' },
            { text: isRTL ? 'عرض الباقات' : 'View Plans', onPress: () => router.push('/vendor-plans') }
          ]
        );
      } else {
        Alert.alert('Error', msg);
      }
    }
    setSubmitting(false);
  };

  const removeProduct = async (pid: string) => {
    if (!confirm('Delete?')) return;
    try { await api(`/products/${pid}`, { method: 'DELETE' }); load(); } catch (e: any) { Alert.alert('Error', e.message); }
  };

  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => { if (mode === 'overview') router.back(); else { setEditingProductId(null); setMode('overview'); } }} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('vendorDashboard')}</Text><View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        {loading ? <ActivityIndicator color={colors.primary} /> :
         mode === 'overview' ? (
          <>
            {!myVendor ? (
              <View style={styles.empty}>
                <Ionicons name="storefront-outline" size={64} color={colors.textMuted} />
                <Text style={styles.emptyTxt}>No store yet</Text>
                <TouchableOpacity testID="open-create-store" style={styles.btn} onPress={() => setMode('create-store')}>
                  <Ionicons name="add-circle" size={18} color={colors.primaryText} />
                  <Text style={styles.btnTxt}>{t('createStore')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.storeCard}>
                  {myVendor.cover_url ? <Image source={{ uri: myVendor.cover_url }} style={styles.storeCover} /> : null}
                  <View style={{ padding: space.md }}>
                    <Text style={styles.storeName}>{myVendor.name}</Text>
                    <Text style={styles.storeMeta}>{myVendor.type} • {myVendor.city}, {myVendor.country}</Text>
                    <Text style={styles.storeMeta}>⭐ {myVendor.rating?.toFixed(1) || '—'} ({myVendor.review_count || 0})</Text>
                  </View>
                </View>

                {/* Vendor Tools: Plans + Ads + Analytics */}
                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10, marginTop: space.md }]}>
                  <TouchableOpacity testID="vendor-plans-link" style={styles.toolCard} onPress={() => router.push('/vendor-plans')}>
                    <Ionicons name="diamond" size={22} color={colors.primary} />
                    <Text style={styles.toolTitle}>{t('vendorPlans')}</Text>
                    <Text style={styles.toolSub}>{t('upgrade')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID="vendor-ads-link" style={styles.toolCard} onPress={() => router.push('/vendor/ads')}>
                    <Ionicons name="megaphone" size={22} color={colors.accent} />
                    <Text style={styles.toolTitle}>{t('myAds')}</Text>
                    <Text style={styles.toolSub}>{t('advertiseWithUs')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID="vendor-analytics-link" style={styles.toolCard} onPress={() => router.push('/vendor/analytics')}>
                    <Ionicons name="bar-chart" size={22} color="#7BBED8" />
                    <Text style={styles.toolTitle}>{lang === 'ar' ? 'التحليلات' : 'Analytics'}</Text>
                    <Text style={styles.toolSub}>{lang === 'ar' ? 'مبيعات وزوار' : 'Sales & visitors'}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.lg }]}>
                  <Text style={styles.section}>📦 {lang === 'ar' ? 'طلباتي' : 'My Orders'} ({orders.length})</Text>
                  <TouchableOpacity onPress={loadOrders} style={[styles.smallBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                    <Ionicons name="refresh" size={14} color={colors.text} />
                    <Text style={[styles.smallBtnTxt, { color: colors.text }]}>{lang === 'ar' ? 'تحديث' : 'Refresh'}</Text>
                  </TouchableOpacity>
                </View>
                {ordersLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 10 }} /> : null}
                {!ordersLoading && orders.length === 0 && (
                  <View style={{ backgroundColor: colors.card, padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 8, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' }}>
                    <Ionicons name="receipt-outline" size={36} color={colors.textMuted} />
                    <Text style={{ color: colors.textDim, marginTop: 6, fontSize: 12, fontWeight: '700' }}>
                      {lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}
                    </Text>
                  </View>
                )}
                {orders.map((o: any) => {
                  const phase = o.phase || 'pending';
                  const phaseColor: any = { pending: '#FFB347', preparing: '#7BBED8', in_transit: '#E8B86C', delivered: colors.primary, confirmed: '#82C875', cancelled: '#D87B7B' };
                  const phaseLabelAr: any = { pending: 'قيد التنفيذ', preparing: 'قيد الإعداد', in_transit: 'قيد التوصيل', delivered: 'تم التوصيل', confirmed: 'تم الاستلام', cancelled: 'ملغي' };
                  return (
                    <View key={o.id} style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', backgroundColor: colors.card, borderRadius: 12, padding: 12, marginTop: 8, borderWidth: 1, borderColor: colors.border, gap: 10 }]}>
                      <Ionicons name="cube" size={28} color={phaseColor[phase] || colors.textDim} />
                      <View style={{ flex: 1 }}>
                        <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }]}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>#{o.id.slice(0, 8)} • ${o.total}</Text>
                          <View style={{ backgroundColor: (phaseColor[phase] || '#777') + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                            <Text style={{ color: phaseColor[phase] || '#777', fontSize: 10, fontWeight: '900' }}>{lang === 'ar' ? phaseLabelAr[phase] : phase}</Text>
                          </View>
                        </View>
                        <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 4 }}>👤 {o.customer_name} • 📞 {o.phone || '—'}</Text>
                        <Text style={{ color: colors.textDim, fontSize: 11 }}>📍 {o.delivery_address || `${o.city || '—'}`}</Text>
                        <Text style={{ color: colors.textDim, fontSize: 11 }}>🛒 {(o.items || []).length} {lang === 'ar' ? 'عنصر' : 'items'}</Text>
                        {o.delivery_partner_name ? (
                          <Text style={{ color: colors.accent, fontSize: 11, marginTop: 2 }}>🚚 {o.delivery_partner_name}</Text>
                        ) : null}
                        {phase === 'pending' && (
                          <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 6, marginTop: 8 }]}>
                            <TouchableOpacity testID={`vendor-accept-${o.id}`} style={{ flex: 1, flexDirection: 'row', gap: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primary, padding: 8, borderRadius: 8 }} onPress={() => acceptOrder(o.id)}>
                              <Ionicons name="checkmark-circle" size={14} color={colors.primaryText} />
                              <Text style={{ color: colors.primaryText, fontWeight: '900', fontSize: 11 }}>{lang === 'ar' ? 'تأكيد التوفر' : 'Confirm Stock'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity testID={`vendor-reject-${o.id}`} style={{ flex: 1, flexDirection: 'row', gap: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: '#D87B7B', padding: 8, borderRadius: 8 }} onPress={() => rejectOrder(o.id)}>
                              <Ionicons name="close-circle" size={14} color="#fff" />
                              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>{lang === 'ar' ? 'رفض' : 'Reject'}</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}

                <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.lg }]}>
                  <Text style={styles.section}>{t('products')} ({products.length})</Text>
                  <TouchableOpacity testID="open-add-product" style={styles.smallBtn} onPress={() => setMode('add-product')}>
                    <Ionicons name="add" size={16} color={colors.primaryText} />
                    <Text style={styles.smallBtnTxt}>{t('addProduct')}</Text>
                  </TouchableOpacity>
                </View>

                {products.length === 0 && (
                  <View style={{ backgroundColor: colors.card, padding: 24, borderRadius: 12, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' }}>
                    <Ionicons name="cube-outline" size={42} color={colors.textMuted} />
                    <Text style={{ color: colors.textDim, marginTop: 8, fontSize: 13, fontWeight: '700' }}>
                      {isRTL ? 'لا توجد منتجات بعد. أضف أول منتج لك!' : 'No products yet. Add your first one!'}
                    </Text>
                  </View>
                )}
                {products.map((p: any) => {
                  const status = p.approval_status || 'approved';
                  const statusColor = status === 'approved' ? colors.primary : (status === 'pending' ? colors.accent : '#D87B7B');
                  const statusLabel = status === 'approved' ? (isRTL ? 'منشور' : 'Published')
                                    : status === 'pending' ? (isRTL ? '⏳ قيد المراجعة' : '⏳ Pending review')
                                    : (isRTL ? '✗ مرفوض' : '✗ Rejected');
                  return (
                    <View key={p.id} style={[styles.pRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]} testID={`my-product-${p.id}`}>
                      {p.image_url ? <Image source={{ uri: p.image_url }} style={styles.pImg} />
                                   : <View style={[styles.pImg, { alignItems: 'center', justifyContent: 'center' }]}><Ionicons name="image" size={22} color={colors.textDim} /></View>}
                      <View style={{ flex: 1, padding: 10 }}>
                        <Text style={styles.pName} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.pMeta}>${p.retail_price} • Stock: {p.stock}</Text>
                        <View style={[{ alignSelf: 'flex-start', backgroundColor: statusColor + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginTop: 4 }]}>
                          <Text style={{ color: statusColor, fontSize: 10, fontWeight: '900' }}>{statusLabel}</Text>
                        </View>
                        {p.approval_note ? <Text style={[styles.pMeta, { color: '#D87B7B', marginTop: 4, fontSize: 10 }]} numberOfLines={2}>📝 {p.approval_note}</Text> : null}
                      </View>
                      <View style={[{ gap: 4, padding: 6 }]}>
                        <TouchableOpacity testID={`edit-${p.id}`} onPress={() => { setProd({
                          name: p.name || '', name_ar: p.name_ar || '',
                          retail_price: String(p.retail_price || ''), wholesale_price: String(p.wholesale_price || ''),
                          wholesale_min_qty: String(p.wholesale_min_qty || 10), stock: String(p.stock || 0),
                          calories_per_100g: String(p.calories_per_100g || 0), protein_g: String(p.protein_g || 0),
                          carbs_g: String(p.carbs_g || 0), fat_g: String(p.fat_g || 0),
                          quality_grade: String(p.quality_grade || 8), category: p.category || '',
                          image_url: p.image_url || '', video_url: p.video_url || '',
                          description: p.description || ''
                        }); setEditingProductId(p.id); setMode('add-product'); }}
                          style={[{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }]}>
                          <Ionicons name="pencil" size={14} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity testID={`del-${p.id}`} onPress={() => removeProduct(p.id)} style={[{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: '#D87B7B', alignItems: 'center', justifyContent: 'center' }]}>
                          <Ionicons name="trash" size={14} color={'#D87B7B'} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        ) : mode === 'create-store' ? (
          <>
            <Text style={styles.section}>{t('createStore')}</Text>
            <TextInput testID="store-name" placeholder={t('storeName')} placeholderTextColor={colors.textMuted} style={styles.input} value={store.name} onChangeText={(v) => setStore({ ...store, name: v })} />
            <TextInput testID="store-name-ar" placeholder={t('storeNameAr')} placeholderTextColor={colors.textMuted} style={styles.input} value={store.name_ar} onChangeText={(v) => setStore({ ...store, name_ar: v })} />
            <Text style={styles.lbl}>{t('storeType')}</Text>
            <View style={[styles.typeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {VTYPES.map((tp) => (
                <TouchableOpacity key={tp} testID={`type-${tp}`} style={[styles.typeBtn, store.type === tp && styles.typeActive]} onPress={() => setStore({ ...store, type: tp })}>
                  <Text style={[styles.typeTxt, store.type === tp && { color: colors.primaryText }]}>{tp}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput testID="store-desc" placeholder={t('storeDescription')} placeholderTextColor={colors.textMuted} style={[styles.input, { minHeight: 80 }]} multiline value={store.description} onChangeText={(v) => setStore({ ...store, description: v })} />
            <TextInput testID="store-city" placeholder={t('storeCity')} placeholderTextColor={colors.textMuted} style={styles.input} value={store.city} onChangeText={(v) => setStore({ ...store, city: v })} />
            <TextInput testID="store-country" placeholder={t('storeCountry')} placeholderTextColor={colors.textMuted} style={styles.input} value={store.country} onChangeText={(v) => setStore({ ...store, country: v })} />
            <TextInput testID="store-cover" placeholder="Cover image URL" placeholderTextColor={colors.textMuted} style={styles.input} value={store.cover_url} onChangeText={(v) => setStore({ ...store, cover_url: v })} />
            <TextInput testID="store-video" placeholder={t('videoUrl')} placeholderTextColor={colors.textMuted} style={styles.input} value={store.video_url} onChangeText={(v) => setStore({ ...store, video_url: v })} />
            <TouchableOpacity testID="submit-store" style={styles.btn} onPress={createStore} disabled={submitting}>
              <Text style={styles.btnTxt}>{submitting ? '...' : t('save')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.section}>{editingProductId ? (isRTL ? 'تعديل منتج' : 'Edit Product') : t('addProduct')}</Text>
            <View style={{ backgroundColor: colors.primary + '15', padding: 10, borderRadius: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.primary + '44' }}>
              <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                {isRTL ? '⏳ سيقوم الأدمن بمراجعة المنتج قبل النشر' : '⏳ Admin will review your product before it goes live'}
              </Text>
            </View>

            {/* ===== REQUIRED FIELDS ===== */}
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '900', marginBottom: 6 }}>{isRTL ? '* الحقول المطلوبة' : '* Required fields'}</Text>
            <TextInput testID="p-name" placeholder={isRTL ? '* اسم المنتج' : '* Product name'} placeholderTextColor={colors.textMuted} style={styles.input} value={prod.name} onChangeText={(v) => setProd({ ...prod, name: v })} />
            <TextInput testID="p-retail" placeholder={isRTL ? '* السعر ($)' : '* Price ($)'} keyboardType="numeric" placeholderTextColor={colors.textMuted} style={styles.input} value={prod.retail_price} onChangeText={(v) => setProd({ ...prod, retail_price: v })} />
            <TextInput testID="p-desc" placeholder={isRTL ? '* وصف المنتج' : '* Product description'} placeholderTextColor={colors.textMuted} style={[styles.input, { minHeight: 80 }]} multiline value={prod.description} onChangeText={(v) => setProd({ ...prod, description: v })} />

            {/* ===== OPTIONAL: ADVANCED ===== */}
            <TouchableOpacity onPress={() => setShowAdvanced(!showAdvanced)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12, marginTop: 6, backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.border }]}>
              <Ionicons name={showAdvanced ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.text} />
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{isRTL ? 'حقول اختيارية (صورة، مخزون، تغذية...)' : 'Optional fields (image, stock, nutrition...)'}</Text>
            </TouchableOpacity>

            {showAdvanced && (
              <View style={{ marginTop: 10 }}>
                <TextInput testID="p-name-ar" placeholder={isRTL ? 'اسم المنتج (إنجليزي)' : 'Product name (Arabic)'} placeholderTextColor={colors.textMuted} style={styles.input} value={prod.name_ar} onChangeText={(v) => setProd({ ...prod, name_ar: v })} />
                <TextInput testID="p-image" placeholder={t('imageUrl')} placeholderTextColor={colors.textMuted} style={styles.input} value={prod.image_url} onChangeText={(v) => setProd({ ...prod, image_url: v })} />
                <TextInput testID="p-video" placeholder={t('videoUrl')} placeholderTextColor={colors.textMuted} style={styles.input} value={prod.video_url} onChangeText={(v) => setProd({ ...prod, video_url: v })} />
                <View style={[styles.row2, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TextInput testID="p-wholesale" placeholder={t('wholesalePrice')} keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.wholesale_price} onChangeText={(v) => setProd({ ...prod, wholesale_price: v })} />
                  <TextInput testID="p-stock" placeholder={t('stock')} keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.stock} onChangeText={(v) => setProd({ ...prod, stock: v })} />
                </View>
                <TextInput testID="p-category" placeholder={isRTL ? 'الفئة (مثل: خضار، فواكه)' : 'Category (e.g. vegetables, fruits)'} placeholderTextColor={colors.textMuted} style={styles.input} value={prod.category} onChangeText={(v) => setProd({ ...prod, category: v })} />
                <View style={[styles.row2, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TextInput testID="p-cal" placeholder={`${t('calories')}/100g`} keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.calories_per_100g} onChangeText={(v) => setProd({ ...prod, calories_per_100g: v })} />
                  <TextInput testID="p-grade" placeholder={`${t('qualityGrade')} 1-10`} keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.quality_grade} onChangeText={(v) => setProd({ ...prod, quality_grade: v })} />
                </View>
                <View style={[styles.row2, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TextInput testID="p-protein" placeholder="Protein g" keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.protein_g} onChangeText={(v) => setProd({ ...prod, protein_g: v })} />
                  <TextInput testID="p-carbs" placeholder="Carbs g" keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.carbs_g} onChangeText={(v) => setProd({ ...prod, carbs_g: v })} />
                  <TextInput testID="p-fat" placeholder="Fat g" keyboardType="numeric" placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={prod.fat_g} onChangeText={(v) => setProd({ ...prod, fat_g: v })} />
                </View>
              </View>
            )}

            <TouchableOpacity testID="submit-product" style={styles.btn} onPress={addProduct} disabled={submitting}>
              <Text style={styles.btnTxt}>{submitting ? '...' : (isRTL ? 'إرسال للمراجعة' : 'Submit for Review')}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  empty: { alignItems: 'center', gap: 14, paddingVertical: 40 },
  emptyTxt: { color: colors.textDim },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.full, marginTop: space.md },
  btnTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  smallBtnTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 12 },
  section: { color: colors.text, fontSize: 16, fontWeight: '800' },
  storeCard: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  storeCover: { width: '100%', height: 140 },
  storeName: { color: colors.text, fontSize: 18, fontWeight: '800' },
  storeMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  pRow: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', marginBottom: 8, alignItems: 'center' },
  pImg: { width: 60, height: 60 },
  pName: { color: colors.text, fontWeight: '700', fontSize: 13 },
  pMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, marginBottom: 8, fontSize: 14 },
  lbl: { color: colors.textDim, fontSize: 12, marginTop: 4, marginBottom: 4 },
  typeRow: { gap: 6, marginBottom: 8 },
  typeBtn: { flex: 1, backgroundColor: colors.card, padding: 10, borderRadius: radius.md, alignItems: 'center' },
  typeActive: { backgroundColor: colors.primary },
  typeTxt: { color: colors.text, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  row2: { gap: 6 },
  toolCard: { flex: 1, backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, gap: 4, alignItems: 'flex-start' },
  toolTitle: { color: colors.text, fontWeight: '800', fontSize: 13, marginTop: 6 },
  toolSub: { color: colors.textDim, fontSize: 11 },
});
