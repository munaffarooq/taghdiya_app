import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useAuthGuard } from '../src/useAuthGuard';
import { colors, radius, space } from '../src/theme';
import AppHeader from '../components/AppHeader';

type Tab = 'overview' | 'users' | 'vendors' | 'pending-vendors' | 'products' | 'pending-products' | 'orders' | 'tracking' | 'returns' | 'withdrawals' | 'reviews' | 'ads' | 'partners' | 'plans' | 'subscriptions' | 'commission' | 'contact' | 'banking' | 'coupons';

export default function Admin() {
  const router = useRouter();
  // Dispatch modal state (Admin → assign shipping company)
  const [dispatchOrder, setDispatchOrder] = useState<any>(null);
  const [eligiblePartners, setEligiblePartners] = useState<any[]>([]);
  const [chosenPartnerId, setChosenPartnerId] = useState<string>('');
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState<string>('');
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const { t, lang, isRTL } = useI18n();
  const { user, api } = useAuth();
  const guard = useAuthGuard({ roles: ['admin'] });
  const [stats, setStats] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [commission, setCommission] = useState<any>(null);
  const [contact, setContact] = useState<any>(null);
  const [editItem, setEditItem] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  // Vendor subscriptions kill-switch state
  const [subsGloballyPaused, setSubsGloballyPaused] = useState(false);

  // Fetch global subs state once
  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    api('/admin/platform/subscriptions-state').then(d => setSubsGloballyPaused(!!d.globally_paused)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!guard.ready || !user || user.role !== 'admin') return;
    api('/admin/stats').then(setStats).catch(() => {});
  }, [guard.ready, user]);

  const reload = async () => {
    if (!user || user.role !== 'admin') return;
    if (tab === 'overview' || tab === 'banking') return;
    setLoading(true); setData([]);
    try {
      let path = '';
      if (tab === 'users') path = '/admin/users';
      else if (tab === 'vendors') path = '/vendors?include_pending=true';
      else if (tab === 'pending-vendors') path = '/admin/vendors/pending';
      else if (tab === 'products') path = '/products?include_pending=true';
      else if (tab === 'pending-products') path = '/admin/products/pending';
      else if (tab === 'orders') path = '/admin/orders';
      else if (tab === 'tracking') path = '/admin/orders/tracking';
      else if (tab === 'returns') path = '/admin/returns';
      else if (tab === 'withdrawals') path = '/admin/withdrawals';
      else if (tab === 'reviews') path = '/reviews';
      else if (tab === 'plans') path = '/vendor-plans';
      else if (tab === 'partners') path = '/delivery/partners';
      else if (tab === 'coupons') path = '/admin/coupons';
      else if (tab === 'subscriptions') path = '/admin/vendor-subscriptions';
      else if (tab === 'ads') {
        const a = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/ads/featured?placement=home_hero`).then(r => r.json());
        const b = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/ads/featured?placement=home_featured`).then(r => r.json());
        setData([...a, ...b]); setLoading(false); return;
      }
      else if (tab === 'commission') {
        const c = await api('/delivery/settings'); setCommission(c); setLoading(false); return;
      }
      else if (tab === 'contact') {
        const r = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_URL}/api/platform/contact`).then(x => x.json());
        setContact(r); setLoading(false); return;
      }
      const list = await api(path);
      // Tracking endpoint returns {orders, by_phase, total} — unwrap
      if (tab === 'tracking' && list && list.orders) {
        setData(list.orders);
      } else {
        setData(list || []);
      }
    } catch (e: any) { console.warn(e); }
    setLoading(false);
  };

  useEffect(() => { reload(); }, [tab]);

  // ---- CRUD ACTIONS ----
  const openCreate = () => { setEditItem({ __new: true }); setShowForm(true); };
  const openEdit = (item: any) => { setEditItem({ ...item }); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditItem(null); };

  const confirmDelete = (label: string, onYes: () => void) => {
    Alert.alert(
      lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete',
      lang === 'ar' ? `هل تريد حذف "${label}"؟` : `Delete "${label}"?`,
      [
        { text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
        { text: lang === 'ar' ? 'حذف' : 'Delete', style: 'destructive', onPress: onYes }
      ]
    );
  };

  const submitForm = async () => {
    if (!editItem) return;
    try {
      if (tab === 'users') {
        if (editItem.__new) {
          await api('/auth/register', { method: 'POST', body: {
            email: editItem.email, password: editItem.password || 'Pass@2026',
            full_name: editItem.full_name, role: editItem.role || 'customer', phone: editItem.phone || ''
          }});
        } else {
          await api(`/admin/users/${editItem.id}`, { method: 'PUT', body: {
            full_name: editItem.full_name, role: editItem.role, phone: editItem.phone,
            ...(editItem.password ? { password: editItem.password } : {})
          }});
        }
      } else if (tab === 'vendors') {
        if (editItem.__new) {
          Alert.alert('!', lang === 'ar' ? 'البائعون يُنشأون من حسابهم' : 'Vendors create their own stores');
          return;
        }
        await api(`/admin/vendors/${editItem.id}`, { method: 'PUT', body: {
          name: editItem.name, name_ar: editItem.name_ar, type: editItem.type,
          city: editItem.city, country: editItem.country, phone: editItem.phone,
          verified: editItem.verified
        }});
      } else if (tab === 'products') {
        if (editItem.__new) {
          await api('/products', { method: 'POST', body: {
            vendor_id: editItem.vendor_id, name: editItem.name, name_ar: editItem.name_ar || '',
            description: editItem.description || '', retail_price: parseFloat(editItem.retail_price) || 0,
            wholesale_price: parseFloat(editItem.wholesale_price) || 0,
            stock: parseInt(editItem.stock) || 100,
            calories_per_100g: parseFloat(editItem.calories) || 0,
            quality_grade: parseInt(editItem.quality_grade) || 5, category: editItem.category || 'other',
            image_url: editItem.image_url || ''
          }});
        } else {
          // Partial update — send only editable fields (backend now accepts partial dict).
          // CRITICAL: include image_url, category, and use the correct field name `calories_per_100g`.
          await api(`/products/${editItem.id}`, { method: 'PUT', body: {
            name: editItem.name,
            name_ar: editItem.name_ar,
            description: editItem.description || '',
            image_url: editItem.image_url || '',
            category: editItem.category || '',
            retail_price: parseFloat(editItem.retail_price) || 0,
            wholesale_price: parseFloat(editItem.wholesale_price) || 0,
            stock: parseInt(editItem.stock) || 0,
            quality_grade: parseInt(editItem.quality_grade) || 5,
            calories_per_100g: parseFloat(editItem.calories) || 0,
          }});
        }
      } else if (tab === 'orders') {
        await api(`/admin/orders/${editItem.id}/status`, { method: 'PUT', body: { status: editItem.status, note: editItem.admin_note || '' }});
      } else if (tab === 'reviews') {
        await api(`/reviews/${editItem.id}`, { method: 'PUT', body: { rating: parseFloat(editItem.rating), comment: editItem.comment }});
      } else if (tab === 'plans') {
        if (editItem.__new) {
          await api('/vendor-plans', { method: 'POST', body: editItem });
        }
      } else if (tab === 'partners') {
        const payload: any = {
          company_name: editItem.company_name,
          contact_person: editItem.contact_person || '',
          email: editItem.email,
          phone: editItem.phone || '',
          country: editItem.country || '',
          city: editItem.city || '',
          fleet_size: parseInt(editItem.fleet_size) || 1,
          status: editItem.status || 'active',
          commission_percent: parseFloat(editItem.commission_percent) || 15,
          coverage_cities: typeof editItem.coverage_cities === 'string' ? editItem.coverage_cities.split(',').map((s: string) => s.trim()).filter(Boolean) : (editItem.coverage_cities || []),
          avg_delivery_time_minutes: parseInt(editItem.avg_delivery_time_minutes) || 30,
          rating: parseFloat(editItem.rating) || 0,
          commercial_registration_url: editItem.commercial_registration_url,
          business_license_url: editItem.business_license_url,
          national_id_url: editItem.national_id_url,
          tax_card_url: editItem.tax_card_url,
          company_logo_url: editItem.company_logo_url,
        };
        if (editItem.__new || !editItem.id) {
          if (!payload.company_name || !payload.email || !payload.city) {
            Alert.alert('!', lang === 'ar' ? 'الاسم والبريد والمدينة مطلوبة' : 'Name, email, city required');
            return;
          }
          await api('/admin/delivery/partners', { method: 'POST', body: payload });
        } else {
          await api(`/delivery/partners/${editItem.id}`, { method: 'PUT', body: payload });
        }
      } else if (tab === 'ads') {
        await api(`/ads/${editItem.id}`, { method: 'PUT', body: {
          title: editItem.title, title_ar: editItem.title_ar, image_url: editItem.image_url,
          budget: parseFloat(editItem.budget) || 0, status: editItem.status
        }});
      } else if (tab === 'coupons') {
        if (!editItem.code) { Alert.alert('!', 'Code required'); return; }
        if (editItem.__new || !editItem.id) {
          await api('/admin/coupons', { method: 'POST', body: {
            code: editItem.code,
            title: editItem.title || '', title_ar: editItem.title_ar || '',
            discount_type: editItem.discount_type || 'percent',
            discount_value: parseFloat(editItem.discount_value) || 0,
            min_order: parseFloat(editItem.min_order) || 0,
            max_discount: parseFloat(editItem.max_discount) || 0,
            usage_limit: parseInt(editItem.usage_limit) || 0,
            audience: editItem.audience || 'all',
          }});
        } else {
          await api(`/admin/coupons/${editItem.id}`, { method: 'PUT', body: {
            title: editItem.title, title_ar: editItem.title_ar,
            discount_type: editItem.discount_type,
            discount_value: parseFloat(editItem.discount_value) || 0,
            min_order: parseFloat(editItem.min_order) || 0,
            usage_limit: parseInt(editItem.usage_limit) || 0,
            audience: editItem.audience,
            active: editItem.active !== false,
          }});
        }
      }
      closeForm();
      reload();
      Alert.alert(lang === 'ar' ? 'تم' : 'Done');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed');
    }
  };

  const deleteItem = async (item: any) => {
    try {
      if (tab === 'users') await api(`/admin/users/${item.id}`, { method: 'DELETE' });
      else if (tab === 'vendors') await api(`/admin/vendors/${item.id}`, { method: 'DELETE' });
      else if (tab === 'products') await api(`/products/${item.id}`, { method: 'DELETE' });
      else if (tab === 'orders') await api(`/admin/orders/${item.id}`, { method: 'DELETE' });
      else if (tab === 'reviews') await api(`/reviews/${item.id}`, { method: 'DELETE' });
      else if (tab === 'ads') await api(`/ads/${item.id}`, { method: 'DELETE' });
      else if (tab === 'partners') await api(`/delivery/partners/${item.id}`, { method: 'DELETE' });
      reload();
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const cancelOrder = async (oid: string) => {
    try {
      await api(`/orders/${oid}/cancel`, { method: 'POST', body: { reason: 'Cancelled by admin' }});
      reload();
      Alert.alert(lang === 'ar' ? 'تم الإلغاء' : 'Cancelled');
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const saveCommission = async () => {
    try {
      await api('/delivery/settings', { method: 'PUT', body: commission });
      Alert.alert(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const saveContact = async () => {
    try {
      await api('/admin/platform/contact', { method: 'PUT', body: contact });
      Alert.alert(lang === 'ar' ? 'تم الحفظ' : 'Saved');
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  // ---- APPROVAL ACTIONS ----
  const approveVendor = async (vid: string) => {
    try { await api(`/admin/vendors/${vid}/approve`, { method: 'POST', body: { note: '' }}); reload(); Alert.alert(lang === 'ar' ? 'تمت الموافقة' : 'Approved'); }
    catch (e: any) { Alert.alert('Error', e.message); }
  };
  const rejectVendor = async (vid: string) => {
    const note = lang === 'ar' ? 'تم الرفض من قِبَل الأدمن' : 'Rejected by admin';
    Alert.alert(lang === 'ar' ? 'تأكيد الرفض' : 'Confirm Reject', '',
      [{ text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
       { text: lang === 'ar' ? 'رفض' : 'Reject', style: 'destructive', onPress: async () => {
        try { await api(`/admin/vendors/${vid}/reject`, { method: 'POST', body: { note }}); reload(); }
        catch (e: any) { Alert.alert('Error', e.message); }
      }}]);
  };
  const approveProduct = async (pid: string) => {
    try { await api(`/admin/products/${pid}/approve`, { method: 'POST', body: { note: '' }}); reload(); Alert.alert(lang === 'ar' ? 'تمت الموافقة' : 'Approved'); }
    catch (e: any) { Alert.alert('Error', e.message); }
  };
  const rejectProduct = async (pid: string) => {
    const note = lang === 'ar' ? 'تم الرفض من قِبَل الأدمن' : 'Rejected by admin';
    Alert.alert(lang === 'ar' ? 'تأكيد الرفض' : 'Confirm Reject', '',
      [{ text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
       { text: lang === 'ar' ? 'رفض' : 'Reject', style: 'destructive', onPress: async () => {
        try { await api(`/admin/products/${pid}/reject`, { method: 'POST', body: { note }}); reload(); }
        catch (e: any) { Alert.alert('Error', e.message); }
      }}]);
  };

  if (!user || user.role !== 'admin') return null;

  const TABS = [
    { k: 'overview', l: lang === 'ar' ? 'نظرة عامة' : 'Overview', i: 'stats-chart' },
    { k: 'pending-vendors', l: lang === 'ar' ? '⏳ موردون قيد الموافقة' : '⏳ Pending Vendors', i: 'time' },
    { k: 'pending-products', l: lang === 'ar' ? '⏳ منتجات قيد الموافقة' : '⏳ Pending Products', i: 'time' },
    { k: 'users', l: lang === 'ar' ? 'مستخدمون' : 'Users', i: 'people' },
    { k: 'vendors', l: lang === 'ar' ? 'بائعون' : 'Vendors', i: 'storefront' },
    { k: 'products', l: lang === 'ar' ? 'منتجات' : 'Products', i: 'cube' },
    { k: 'orders', l: lang === 'ar' ? 'طلبات' : 'Orders', i: 'receipt' },
    { k: 'tracking', l: lang === 'ar' ? '🗺️ تتبع الطلبات' : '🗺️ Order Tracking', i: 'map' },
    { k: 'returns', l: lang === 'ar' ? '↩️ المرتجعات' : '↩️ Returns', i: 'return-up-back' },
    { k: 'withdrawals', l: lang === 'ar' ? '💸 طلبات السحب' : '💸 Withdrawals', i: 'cash' },
    { k: 'reviews', l: lang === 'ar' ? 'تقييمات' : 'Reviews', i: 'star' },
    { k: 'ads', l: lang === 'ar' ? 'إعلانات' : 'Ads', i: 'megaphone' },
    { k: 'coupons', l: lang === 'ar' ? '🎟️ كوبونات' : '🎟️ Coupons', i: 'pricetag' },
    { k: 'partners', l: lang === 'ar' ? 'شركاء التوصيل' : 'Partners', i: 'bicycle' },
    { k: 'plans', l: lang === 'ar' ? 'باقات' : 'Plans', i: 'diamond' },
    { k: 'subscriptions', l: lang === 'ar' ? '💼 اشتراكات الموردين' : '💼 Vendor Subs', i: 'card' },
    { k: 'commission', l: lang === 'ar' ? 'عمولات' : 'Commission', i: 'cash' },
    { k: 'contact', l: lang === 'ar' ? 'تواصل' : 'Contact', i: 'call' },
    { k: 'banking', l: lang === 'ar' ? 'بنك' : 'Banking', i: 'card' },
  ];

  const CREATABLE: Tab[] = ['users', 'products', 'plans', 'partners', 'coupons', 'ads'];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title={lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'} showBack />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, height: 56 }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8, paddingVertical: 8 }}>
        {TABS.map((x: any) => (
          <TouchableOpacity key={x.k} testID={`tab-${x.k}`} style={[styles.tab, tab === x.k && styles.tabActive]} onPress={() => setTab(x.k)}>
            <Ionicons name={x.i} size={14} color={tab === x.k ? colors.primaryText : colors.text} />
            <Text style={[styles.tabTxt, tab === x.k && { color: colors.primaryText }]}>{x.l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}>
        {/* ============ HEADER WITH CREATE BUTTON ============ */}
        {CREATABLE.includes(tab) && (
          <TouchableOpacity testID="btn-create" style={styles.createBtn} onPress={openCreate}>
            <Ionicons name="add-circle" size={20} color={colors.primaryText} />
            <Text style={styles.createTxt}>{lang === 'ar' ? '+ إضافة جديد' : '+ Create New'}</Text>
          </TouchableOpacity>
        )}
        {tab === 'banking' && (
          <TouchableOpacity testID="open-banking" style={styles.createBtn} onPress={() => router.push('/admin/banking')}>
            <MaterialCommunityIcons name="bank" size={20} color={colors.primaryText} />
            <Text style={styles.createTxt}>{lang === 'ar' ? 'فتح صفحة البنك والمدفوعات' : 'Open Banking Page'}</Text>
          </TouchableOpacity>
        )}

        {/* ============ OVERVIEW ============ */}
        {tab === 'overview' && stats && (
          <View style={{ gap: 10 }}>
            <Row><Stat label={lang==='ar'?'مستخدمون':'Users'} value={stats.users} icon="people" /><Stat label={lang==='ar'?'بائعون':'Vendors'} value={stats.vendors} icon="storefront" /></Row>
            <Row><Stat label={lang==='ar'?'منتجات':'Products'} value={stats.products} icon="cube" /><Stat label={lang==='ar'?'طلبات':'Orders'} value={stats.orders} icon="receipt" /></Row>
            <Row><Stat label={lang==='ar'?'موافقات':'Compliance'} value={stats.compliance_submissions} icon="shield" /><Stat label={lang==='ar'?'إيرادات':'Revenue'} value={`$${stats.revenue || 0}`} icon="cash" hi /></Row>
          </View>
        )}

        {loading && <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />}

        {/* ============ USERS ============ */}
        {tab === 'users' && data.map((u: any) => (
          <ItemCard key={u.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{u.full_name}</Text>
                <Text style={styles.itemMeta}>{u.email}</Text>
                <View style={[{ flexDirection: 'row', gap: 6, marginTop: 4 }]}>
                  <RoleBadge role={u.role} />
                  {u.phone && <Text style={styles.itemMeta}>📱 {u.phone}</Text>}
                </View>
              </View>
              <ActionBtns onEdit={() => openEdit(u)} onDelete={() => confirmDelete(u.full_name, () => deleteItem(u))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ VENDORS ============ */}
        {tab === 'vendors' && data.map((v: any) => (
          <ItemCard key={v.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name} {v.verified && <Ionicons name="checkmark-circle" size={14} color={colors.primary} />}</Text>
                <Text style={styles.itemMeta}>{v.type} • {v.city}, {v.country}</Text>
                <Text style={styles.itemMeta}>⭐ {v.rating?.toFixed(1) || '—'} ({v.review_count || 0})</Text>
                {v.approval_status && v.approval_status !== 'approved' && (
                  <View style={[styles.statusPill, { backgroundColor: v.approval_status === 'pending' ? colors.accent + '33' : '#D87B7B33', marginTop: 4, alignSelf: 'flex-start' }]}>
                    <Text style={[styles.statusPillTxt, { color: v.approval_status === 'pending' ? colors.accent : '#D87B7B' }]}>{v.approval_status}</Text>
                  </View>
                )}
              </View>
              <ActionBtns onEdit={() => openEdit(v)} onDelete={() => confirmDelete(v.name, () => deleteItem(v))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ PENDING VENDORS ============ */}
        {tab === 'pending-vendors' && data.length === 0 && !loading && (
          <Text style={{ color: colors.textDim, textAlign: 'center', padding: 40 }}>{lang === 'ar' ? '✅ لا توجد موردين قيد الانتظار' : '✅ No pending vendors'}</Text>
        )}
        {tab === 'pending-vendors' && data.map((v: any) => (
          <ItemCard key={v.id}>
            <View>
              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                <View style={[styles.dashIcon || { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.accent + '22', alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="storefront" size={22} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{lang === 'ar' && v.name_ar ? v.name_ar : v.name}</Text>
                  <Text style={styles.itemMeta}>{v.type} • {v.city || '-'}, {v.country || '-'}</Text>
                  <Text style={[styles.itemMeta, { color: colors.accent, fontWeight: '900' }]}>⏳ {lang === 'ar' ? 'في انتظار الموافقة' : 'Awaiting approval'}</Text>
                </View>
              </View>

              {(v.business_license_url || v.national_id_url) && (
                <View style={[{ flexDirection: 'row', gap: 8, marginTop: 10 }]}>
                  {v.business_license_url ? (
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.textDim, fontSize: 10, marginBottom: 4, fontWeight: '700' }}>{lang === 'ar' ? 'الرخصة التجارية' : 'Business License'}</Text>
                      <Image source={{ uri: v.business_license_url }} style={{ width: '100%', height: 110, borderRadius: 8, backgroundColor: colors.bg }} />
                    </View>
                  ) : <View style={{ flex: 1 }}><Text style={{ color: '#D87B7B', fontSize: 11, fontWeight: '700' }}>❌ {lang === 'ar' ? 'لا توجد رخصة' : 'No license'}</Text></View>}
                  {v.national_id_url ? (
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.textDim, fontSize: 10, marginBottom: 4, fontWeight: '700' }}>{lang === 'ar' ? 'البطاقة الشخصية' : 'National ID'}</Text>
                      <Image source={{ uri: v.national_id_url }} style={{ width: '100%', height: 110, borderRadius: 8, backgroundColor: colors.bg }} />
                    </View>
                  ) : <View style={{ flex: 1 }}><Text style={{ color: '#D87B7B', fontSize: 11, fontWeight: '700' }}>❌ {lang === 'ar' ? 'لا توجد هوية' : 'No ID'}</Text></View>}
                </View>
              )}

              <View style={[{ flexDirection: 'row', gap: 8, marginTop: 12 }]}>
                <TouchableOpacity testID={`approve-${v.id}`} style={[{ flex: 1, backgroundColor: colors.primary, padding: 10, borderRadius: 10, alignItems: 'center' }]} onPress={() => approveVendor(v.id)}>
                  <Text style={{ color: colors.primaryText, fontWeight: '900' }}>✓ {lang === 'ar' ? 'موافقة' : 'Approve'}</Text>
                </TouchableOpacity>
                <TouchableOpacity testID={`reject-${v.id}`} style={[{ flex: 1, backgroundColor: '#D87B7B', padding: 10, borderRadius: 10, alignItems: 'center' }]} onPress={() => rejectVendor(v.id)}>
                  <Text style={{ color: '#fff', fontWeight: '900' }}>✗ {lang === 'ar' ? 'رفض' : 'Reject'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[{ backgroundColor: colors.card, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }]} onPress={() => router.push(`/vendor/${v.id}` as any)}>
                  <Ionicons name="open-outline" size={18} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>
          </ItemCard>
        ))}

        {/* ============ VENDOR SUBSCRIPTIONS ============ */}
        {tab === 'subscriptions' && (
          <>
            {/* Platform-wide kill switch */}
            <View style={[{ backgroundColor: subsGloballyPaused ? '#D87B7B22' : colors.card, padding: 14, borderRadius: 12, marginBottom: 14, borderWidth: 1, borderColor: subsGloballyPaused ? '#D87B7B' : colors.border }]}>
              <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }]}>
                <Ionicons name={subsGloballyPaused ? 'pause-circle' : 'shield-checkmark'} size={28} color={subsGloballyPaused ? '#D87B7B' : colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { fontSize: 14 }]}>{lang === 'ar' ? 'حالة الاشتراكات على المنصة' : 'Platform Subscriptions Status'}</Text>
                  <Text style={[styles.itemMeta, { color: subsGloballyPaused ? '#D87B7B' : colors.primary, fontWeight: '900' }]}>
                    {subsGloballyPaused ? (lang === 'ar' ? '⏸ موقوفة لجميع الموردين' : '⏸ PAUSED for ALL vendors') : (lang === 'ar' ? '✓ نشطة' : '✓ Active')}
                  </Text>
                </View>
              </View>
              <View style={[{ flexDirection: 'row', gap: 8, marginTop: 12 }]}>
                {!subsGloballyPaused ? (
                  <TouchableOpacity testID="pause-all-subs" style={[{ flex: 1, backgroundColor: '#D87B7B', padding: 12, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }]}
                    onPress={() => {
                      Alert.alert(
                        lang === 'ar' ? '⚠ إيقاف جميع الاشتراكات' : '⚠ Pause ALL Subscriptions',
                        lang === 'ar' ? 'سيتم إيقاف اشتراكات كل الموردين فوراً. لن يستطيعوا إضافة منتجات حتى استئناف الاشتراكات.' : 'This will pause every vendor subscription immediately. No vendor will be able to add products until resumed.',
                        [{ text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
                         { text: lang === 'ar' ? 'نعم، إيقاف' : 'Yes, Pause All', style: 'destructive', onPress: async () => {
                          try { const r = await api('/admin/platform/subscriptions-pause-all', { method: 'POST', body: { reason: 'Admin manual pause' } });
                                setSubsGloballyPaused(true); Alert.alert('✓', `${r.paused_count} subscriptions paused`); reload(); }
                          catch (e: any) { Alert.alert('Error', e.message); }
                        }}]
                      );
                    }}>
                    <Ionicons name="pause-circle" size={18} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{lang === 'ar' ? 'إيقاف الكل' : 'Pause ALL Vendors'}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity testID="resume-all-subs" style={[{ flex: 1, backgroundColor: colors.primary, padding: 12, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }]}
                    onPress={async () => {
                      try { const r = await api('/admin/platform/subscriptions-resume-all', { method: 'POST', body: {} });
                            setSubsGloballyPaused(false); Alert.alert('✓', `${r.resumed_count} subscriptions resumed`); reload(); }
                      catch (e: any) { Alert.alert('Error', e.message); }
                    }}>
                    <Ionicons name="play-circle" size={18} color={colors.primaryText} />
                    <Text style={{ color: colors.primaryText, fontWeight: '900', fontSize: 13 }}>{lang === 'ar' ? 'استئناف الكل' : 'Resume ALL'}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {data.length === 0 && !loading && (
              <Text style={{ color: colors.textDim, textAlign: 'center', padding: 30 }}>
                {lang === 'ar' ? 'لا توجد اشتراكات حالياً' : 'No active subscriptions yet'}
              </Text>
            )}
            {data.map((s: any) => {
              const pillColor = s.status === 'active' ? colors.primary : (s.status === 'paused' ? colors.accent : '#D87B7B');
              return (
                <ItemCard key={s.id}>
                  <View style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }]}>
                    <View style={[{ width: 44, height: 44, borderRadius: 12, backgroundColor: pillColor + '22', alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="diamond" size={20} color={pillColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{s.vendor_name} <Text style={{ color: pillColor, fontSize: 11 }}>• {s.status}</Text></Text>
                      <Text style={styles.itemMeta}>{s.plan_name} ({s.tier}) — ${s.price}/{s.frequency}</Text>
                      <Text style={styles.itemMeta}>{s.owner_email}</Text>
                      <Text style={styles.itemMeta}>{lang === 'ar' ? 'ينتهي' : 'Expires'}: {s.expires_at ? new Date(s.expires_at).toLocaleDateString() : '—'}</Text>
                    </View>
                  </View>
                  <View style={[{ flexDirection: 'row', gap: 8, marginTop: 12 }]}>
                    {s.status === 'active' ? (
                      <TouchableOpacity style={[{ flex: 1, backgroundColor: colors.accent, padding: 10, borderRadius: 10, alignItems: 'center' }]}
                        onPress={async () => { try { await api(`/admin/vendor-subscriptions/${s.id}/pause`, { method: 'POST', body: {} }); reload(); } catch (e: any) { Alert.alert('Error', e.message); } }}>
                        <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>⏸ {lang === 'ar' ? 'إيقاف' : 'Pause'}</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={[{ flex: 1, backgroundColor: colors.primary, padding: 10, borderRadius: 10, alignItems: 'center' }]}
                        onPress={async () => { try { await api(`/admin/vendor-subscriptions/${s.id}/resume`, { method: 'POST', body: {} }); reload(); } catch (e: any) { Alert.alert('Error', e.message); } }}>
                        <Text style={{ color: colors.primaryText, fontWeight: '900', fontSize: 12 }}>▶ {lang === 'ar' ? 'تفعيل' : 'Activate'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </ItemCard>
              );
            })}
          </>
        )}

        {/* ============ COUPONS ============ */}
        {tab === 'coupons' && (
          <>
            <TouchableOpacity testID="new-coupon-btn" style={styles.createBtn} onPress={() => { setEditItem(null); setShowForm(true); }}>
              <Ionicons name="add-circle" size={18} color={colors.primaryText} />
              <Text style={styles.createTxt}>{lang === 'ar' ? '+ كوبون خصم جديد' : '+ New Discount Coupon'}</Text>
            </TouchableOpacity>
            {data.length === 0 && !loading && (
              <Text style={{ color: colors.textDim, textAlign: 'center', padding: 30 }}>
                {lang === 'ar' ? 'لا توجد كوبونات. أنشئ كوبونك الأول!' : 'No coupons yet. Create your first one!'}
              </Text>
            )}
            {data.map((c: any) => (
              <ItemCard key={c.id}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
                  <View style={[{ width: 50, height: 50, borderRadius: 12, backgroundColor: colors.accent + '22', alignItems: 'center', justifyContent: 'center' }]}>
                    <Ionicons name="pricetag" size={22} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { letterSpacing: 1 }]}>{c.code}</Text>
                    <Text style={styles.itemMeta}>
                      {c.discount_type === 'percent' ? `${c.discount_value}%` : `$${c.discount_value}`} {lang === 'ar' ? 'خصم' : 'off'}
                      {c.min_order > 0 ? ` • ${lang === 'ar' ? 'حد أدنى' : 'min'} $${c.min_order}` : ''}
                    </Text>
                    <Text style={styles.itemMeta}>{lang === 'ar' ? 'الجمهور' : 'Audience'}: <Text style={{ color: colors.primary }}>{c.audience}</Text> • {lang === 'ar' ? 'استُخدم' : 'used'}: {c.used_count || 0}{c.usage_limit ? `/${c.usage_limit}` : ''}</Text>
                  </View>
                </View>
                <View style={[{ flexDirection: 'row', gap: 8, marginTop: 10 }]}>
                  <TouchableOpacity testID={`broadcast-${c.id}`} style={[{ flex: 1, backgroundColor: colors.primary, padding: 10, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }]}
                    onPress={async () => {
                      try {
                        const r = await api(`/admin/coupons/${c.id}/broadcast`, { method: 'POST', body: {} });
                        Alert.alert(lang === 'ar' ? '✓ تم الإرسال' : '✓ Sent', lang === 'ar' ? `أُرسل الكوبون إلى ${r.delivered_to} مستخدم` : `Broadcast to ${r.delivered_to} users`);
                      } catch (e: any) { Alert.alert('Error', e.message); }
                    }}>
                    <Ionicons name="send" size={14} color={colors.primaryText} />
                    <Text style={{ color: colors.primaryText, fontWeight: '900', fontSize: 12 }}>{lang === 'ar' ? 'بث / إرسال' : 'Broadcast'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D87B7B' }]}
                    onPress={() => confirmDelete(c.code, async () => { try { await api(`/admin/coupons/${c.id}`, { method: 'DELETE' }); reload(); } catch (e: any) { Alert.alert('Error', e.message); } })}>
                    <Ionicons name="trash" size={16} color="#D87B7B" />
                  </TouchableOpacity>
                </View>
              </ItemCard>
            ))}
          </>
        )}

        {tab === 'pending-products' && data.length === 0 && !loading && (
          <Text style={{ color: colors.textDim, textAlign: 'center', padding: 40 }}>{lang === 'ar' ? '✅ لا توجد منتجات قيد الانتظار' : '✅ No pending products'}</Text>
        )}
        {tab === 'pending-products' && data.map((p: any) => (
          <ItemCard key={p.id}>
            <View style={[{ flexDirection: 'row', gap: 10 }]}>
              {p.image_url ? <Image source={{ uri: p.image_url }} style={styles.prodImg} /> : <View style={[styles.prodImg, { alignItems: 'center', justifyContent: 'center' }]}><Ionicons name="image" size={20} color={colors.textDim} /></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                <Text style={styles.itemMeta}>${p.retail_price} • Stock: {p.stock}</Text>
                <Text style={styles.itemMeta}>🏪 {p.vendor_name || p.vendor_id}</Text>
                <Text style={[styles.itemMeta, { color: colors.accent, fontWeight: '900' }]}>⏳ {lang === 'ar' ? 'في انتظار الموافقة' : 'Awaiting approval'}</Text>
              </View>
            </View>
            <View style={[{ flexDirection: 'row', gap: 8, marginTop: 12 }]}>
              <TouchableOpacity testID={`approve-p-${p.id}`} style={[{ flex: 1, backgroundColor: colors.primary, padding: 10, borderRadius: 10, alignItems: 'center' }]} onPress={() => approveProduct(p.id)}>
                <Text style={{ color: colors.primaryText, fontWeight: '900' }}>✓ {lang === 'ar' ? 'موافقة' : 'Approve'}</Text>
              </TouchableOpacity>
              <TouchableOpacity testID={`reject-p-${p.id}`} style={[{ flex: 1, backgroundColor: '#D87B7B', padding: 10, borderRadius: 10, alignItems: 'center' }]} onPress={() => rejectProduct(p.id)}>
                <Text style={{ color: '#fff', fontWeight: '900' }}>✗ {lang === 'ar' ? 'رفض' : 'Reject'}</Text>
              </TouchableOpacity>
            </View>
          </ItemCard>
        ))}

        {/* ============ PRODUCTS ============ */}
        {tab === 'products' && data.map((p: any) => (
          <ItemCard key={p.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              {p.image_url && <Image source={{ uri: p.image_url }} style={styles.prodImg} />}
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <Text style={styles.itemTitle}>{lang === 'ar' && p.name_ar ? p.name_ar : p.name}</Text>
                <Text style={styles.itemMeta}>${p.retail_price} • Stock: {p.stock}</Text>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }]}>
                  <MaterialCommunityIcons name="star-four-points" size={12} color={colors.accent} />
                  <Text style={styles.itemMeta}>Quality: {p.quality_grade}/10 • {p.calories} kcal</Text>
                </View>
                <Text style={styles.itemMeta}>⭐ {p.rating?.toFixed?.(1) || '—'} ({p.review_count || 0})</Text>
              </View>
              <ActionBtns onEdit={() => openEdit(p)} onDelete={() => confirmDelete(p.name, () => deleteItem(p))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ ORDERS ============ */}
        {tab === 'orders' && data.map((o: any) => (
          <ItemCard key={o.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>#{o.id.slice(0, 8)} — ${o.total}</Text>
                <Text style={styles.itemMeta}>{o.customer_name} • {o.phone}</Text>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }]}>
                  <View style={[styles.statusPill, { backgroundColor: o.status === 'delivered' ? colors.primary + '33' : o.status === 'cancelled' ? '#FF6B6B33' : '#FFB34733' }]}>
                    <Text style={[styles.statusPillTxt, { color: o.status === 'delivered' ? colors.primary : o.status === 'cancelled' ? '#FF6B6B' : '#FFB347' }]}>{o.status}</Text>
                  </View>
                  <Text style={styles.itemMeta}>{o.payment_method}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <ActionBtn icon="create-outline" color={colors.accent} onPress={() => openEdit(o)} />
                {o.status !== 'cancelled' && o.status !== 'delivered' && (
                  <ActionBtn icon="close-circle-outline" color="#FF6B6B" onPress={() => confirmDelete(`Order #${o.id.slice(0,8)}`, () => cancelOrder(o.id))} />
                )}
                <ActionBtn icon="trash-outline" color={colors.danger} onPress={() => confirmDelete(`Order #${o.id.slice(0,8)}`, () => deleteItem(o))} />
              </View>
            </View>
          </ItemCard>
        ))}

        {/* ============ ORDER TRACKING (4-phase view) ============ */}
        {tab === 'tracking' && (
          <>
            {data.map((o: any) => {
              const PHASE_COLORS: any = { pending: '#FFB347', preparing: '#7BBED8', in_transit: '#E8B86C', delivered: colors.primary, confirmed: '#82C875', cancelled: '#D87B7B' };
              const ph = o.phase || 'pending';
              return (
                <ItemCard key={o.id}>
                  <View style={[styles.rowTop, { flexDirection: 'row' }]}>
                    <MaterialCommunityIcons name="package-variant" size={28} color={PHASE_COLORS[ph] || colors.textDim} />
                    <View style={{ flex: 1, marginHorizontal: 8 }}>
                      <Text style={styles.itemTitle}>#{o.id.slice(0, 8)} — ${o.total}</Text>
                      <Text style={styles.itemMeta}>{lang === 'ar' ? 'العميل:' : 'Customer:'} {o.customer_name || '—'} • {o.phone || '—'}</Text>
                      <Text style={styles.itemMeta}>📍 {o.city || '—'}, {o.country || '—'}</Text>
                      {o.delivery_partner_name ? (
                        <Text style={styles.itemMeta}>🚚 {o.delivery_partner_name} {o.estimated_delivery_minutes ? `• ETA ${o.estimated_delivery_minutes}m` : ''}</Text>
                      ) : null}
                      <View style={[styles.statusPill, { backgroundColor: (PHASE_COLORS[ph] || '#777') + '33', alignSelf: 'flex-start', marginTop: 6 }]}>
                        <Text style={[styles.statusPillTxt, { color: PHASE_COLORS[ph] || '#777' }]}>{ph}</Text>
                      </View>
                      {o.return_requested ? (
                        <View style={[styles.statusPill, { backgroundColor: '#D87B7B33', alignSelf: 'flex-start', marginTop: 4 }]}>
                          <Text style={[styles.statusPillTxt, { color: '#D87B7B' }]}>↩️ {lang === 'ar' ? 'طلب استرجاع' : 'Return Requested'}</Text>
                        </View>
                      ) : null}
                      {/* Admin action buttons: Cancel, Change Status, Dispatch */}
                      <View style={[{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }]}>
                        {/* Cancel order — any non-terminal status */}
                        {!['cancelled', 'confirmed', 'delivered'].includes(ph) && (
                          <TouchableOpacity testID={`cancel-${o.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#D87B7B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }} onPress={async () => {
                            const ok = (typeof window !== 'undefined' && window.confirm)
                              ? window.confirm(lang === 'ar' ? `هل تريد إلغاء الطلب #${o.id.slice(0,8)}؟` : `Cancel order #${o.id.slice(0,8)}?`)
                              : true;
                            if (!ok) return;
                            try {
                              await api(`/admin/orders/${o.id}/cancel`, { method: 'POST', body: JSON.stringify({}) });
                              if (typeof window !== 'undefined' && window.alert) window.alert(lang === 'ar' ? '✓ تم الإلغاء' : '✓ Cancelled');
                              reload();
                            } catch (e: any) {
                              if (typeof window !== 'undefined' && window.alert) window.alert(`Error: ${e.message}`);
                            }
                          }}>
                            <Ionicons name="close-circle" size={13} color="#fff" />
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</Text>
                          </TouchableOpacity>
                        )}

                        {/* Change status — manual override */}
                        <TouchableOpacity testID={`status-${o.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }} onPress={async () => {
                          const opts = lang === 'ar'
                            ? '1) قيد التنفيذ\n2) قيد الإعداد\n3) قيد التوصيل\n4) تم التوصيل\n\nاكتب الرقم (1-4):'
                            : '1) pending\n2) preparing\n3) in_transit\n4) delivered\n\nEnter number (1-4):';
                          const choice = (typeof window !== 'undefined' && window.prompt)
                            ? window.prompt(opts, '')
                            : '';
                          if (!choice) return;
                          const map: Record<string, string> = { '1': 'pending', '2': 'preparing', '3': 'in_transit', '4': 'delivered' };
                          const status = map[choice.trim()];
                          if (!status) {
                            if (typeof window !== 'undefined' && window.alert) window.alert(lang === 'ar' ? 'رقم غير صحيح' : 'Invalid number');
                            return;
                          }
                          try {
                            await api(`/admin/orders/${o.id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
                            if (typeof window !== 'undefined' && window.alert) window.alert(`✓ → ${status}`);
                            reload();
                          } catch (e: any) {
                            if (typeof window !== 'undefined' && window.alert) window.alert(`Error: ${e.message}`);
                          }
                        }}>
                          <Ionicons name="swap-vertical" size={13} color={colors.primaryText} />
                          <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 11 }}>{lang === 'ar' ? 'تغيير الحالة' : 'Change Status'}</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Admin can dispatch when phase=preparing (vendor confirmed stock) */}
                      {ph === 'preparing' && !o.delivery_partner_id && (
                        <TouchableOpacity testID={`dispatch-${o.id}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, marginTop: 8, alignSelf: 'flex-start' }} onPress={async () => {
                          try {
                            const r = await api(`/orders/${o.id}/eligible-partners`);
                            const partners = (r && r.partners) || [];
                            if (partners.length === 0) {
                              const msg = lang === 'ar' ? `لا توجد شركة شحن تغطي ${o.city || 'هذه المنطقة'}.` : `No active partner covers ${o.city || 'this area'}.`;
                              if (typeof window !== 'undefined' && window.alert) window.alert(msg);
                              else Alert.alert('!', msg);
                              return;
                            }
                            // Open the dispatch modal
                            setDispatchOrder(o);
                            setEligiblePartners(partners);
                            setChosenPartnerId(r.recommended_partner_id || partners[0].id);
                            const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
                            setScheduledAt(tomorrow.toISOString().slice(0, 16));
                            setDispatchNotes('');
                          } catch (e: any) {
                            if (typeof window !== 'undefined' && window.alert) window.alert(`Error: ${e.message}`);
                          }
                        }}>
                          <Ionicons name="car" size={14} color={colors.primaryText} />
                          <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 11 }}>{lang === 'ar' ? '🚚 تعيين شركة شحن' : '🚚 Assign Shipping'}</Text>
                        </TouchableOpacity>
                      )}
                      <Text style={[styles.itemMeta, { marginTop: 6, fontSize: 10 }]}>{new Date(o.created_at).toLocaleString()}</Text>
                    </View>
                    <TouchableOpacity onPress={() => router.push(`/track/${o.id}` as any)} style={[styles.actionBtn, { borderColor: colors.primary + '55' }]}>
                      <Ionicons name="eye" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                </ItemCard>
              );
            })}
            {data.length === 0 && !loading && (
              <Text style={[styles.itemMeta, { textAlign: 'center', marginTop: 24 }]}>{lang === 'ar' ? 'لا توجد طلبات' : 'No orders'}</Text>
            )}
          </>
        )}

        {/* ============ RETURNS ============ */}
        {tab === 'returns' && (
          <>
            {data.map((o: any) => {
              const RST: any = { pending_admin_review: '#FFB347', pickup_scheduled: '#7BBED8', in_transit_to_vendor: '#E8B86C', completed: colors.primary, rejected: '#D87B7B' };
              const rs = o.return_status || 'pending_admin_review';
              return (
                <ItemCard key={o.id}>
                  <View style={[styles.rowTop, { flexDirection: 'row' }]}>
                    <MaterialCommunityIcons name="package-variant-closed-remove" size={28} color={RST[rs] || colors.textDim} />
                    <View style={{ flex: 1, marginHorizontal: 8 }}>
                      <Text style={styles.itemTitle}>#{o.id.slice(0, 8)} — ${o.total}</Text>
                      <Text style={styles.itemMeta}>{o.customer_name || '—'} • 📍 {o.city || '—'}</Text>
                      <Text style={styles.itemMeta}>{lang === 'ar' ? 'السبب:' : 'Reason:'} {o.return_reason || '—'}</Text>
                      {o.return_partner_name ? <Text style={styles.itemMeta}>🚚 {o.return_partner_name}</Text> : null}
                      <View style={[styles.statusPill, { backgroundColor: (RST[rs] || '#777') + '33', alignSelf: 'flex-start', marginTop: 4 }]}>
                        <Text style={[styles.statusPillTxt, { color: RST[rs] || '#777' }]}>{rs}</Text>
                      </View>
                      {rs === 'pending_admin_review' && (
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={async () => {
                            try { await api(`/admin/returns/${o.id}/decide`, { method: 'POST', body: { action: 'approve', refund_method: 'wallet' } }); reload(); Alert.alert('✓', lang === 'ar' ? 'تمت الموافقة وتعيين شركة شحن' : 'Approved + partner assigned'); } catch (e: any) { Alert.alert('Error', e.message); }
                          }}>
                            <Ionicons name="checkmark-circle" size={14} color={colors.primaryText} />
                            <Text style={[styles.smallBtnTxt, { color: colors.primaryText }]}>{lang === 'ar' ? 'موافقة' : 'Approve'}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: '#D87B7B' }]} onPress={async () => {
                            try { await api(`/admin/returns/${o.id}/decide`, { method: 'POST', body: { action: 'reject', reason: 'Out of policy', refund_method: 'wallet' } }); reload(); Alert.alert('✓', lang === 'ar' ? 'تم الرفض' : 'Rejected'); } catch (e: any) { Alert.alert('Error', e.message); }
                          }}>
                            <Ionicons name="close-circle" size={14} color="#fff" />
                            <Text style={[styles.smallBtnTxt, { color: '#fff' }]}>{lang === 'ar' ? 'رفض' : 'Reject'}</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      <Text style={[styles.itemMeta, { fontSize: 10, marginTop: 6 }]}>{o.return_requested_at ? new Date(o.return_requested_at).toLocaleString() : ''}</Text>
                    </View>
                  </View>
                </ItemCard>
              );
            })}
            {data.length === 0 && !loading && (
              <Text style={[styles.itemMeta, { textAlign: 'center', marginTop: 24 }]}>{lang === 'ar' ? 'لا توجد طلبات استرجاع' : 'No return requests'}</Text>
            )}
          </>
        )}

        {/* ============ WITHDRAWALS ============ */}
        {tab === 'withdrawals' && (
          <>
            {data.map((w: any) => {
              const WST: any = { pending: '#FFB347', approved: colors.primary, rejected: '#D87B7B' };
              return (
                <ItemCard key={w.id}>
                  <View style={[styles.rowTop, { flexDirection: 'row' }]}>
                    <Ionicons name="cash-outline" size={28} color={WST[w.status] || colors.textDim} />
                    <View style={{ flex: 1, marginHorizontal: 8 }}>
                      <Text style={styles.itemTitle}>${(w.amount || 0).toFixed(2)} • {w.method}</Text>
                      <Text style={styles.itemMeta}>{lang === 'ar' ? 'المستفيد:' : 'Holder:'} {w.bank_account_holder || '—'}</Text>
                      <Text style={styles.itemMeta}>IBAN: {w.bank_iban || w.bank_account_number || '—'}</Text>
                      {w.bank_name ? <Text style={styles.itemMeta}>{lang === 'ar' ? 'البنك:' : 'Bank:'} {w.bank_name}</Text> : null}
                      <View style={[styles.statusPill, { backgroundColor: (WST[w.status] || '#777') + '33', alignSelf: 'flex-start', marginTop: 4 }]}>
                        <Text style={[styles.statusPillTxt, { color: WST[w.status] || '#777' }]}>{w.status}</Text>
                      </View>
                      {w.status === 'pending' && (
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={async () => {
                            try { await api(`/admin/withdrawals/${w.id}/process`, { method: 'POST', body: { action: 'approve' } }); reload(); Alert.alert('✓', lang === 'ar' ? 'تمت الموافقة' : 'Approved'); } catch (e: any) { Alert.alert('Error', e.message); }
                          }}>
                            <Ionicons name="checkmark-circle" size={14} color={colors.primaryText} />
                            <Text style={[styles.smallBtnTxt, { color: colors.primaryText }]}>{lang === 'ar' ? 'موافقة + خصم' : 'Approve + Debit'}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: '#D87B7B' }]} onPress={async () => {
                            try { await api(`/admin/withdrawals/${w.id}/process`, { method: 'POST', body: { action: 'reject', reason: 'Bank details invalid' } }); reload(); Alert.alert('✓', lang === 'ar' ? 'تم الرفض' : 'Rejected'); } catch (e: any) { Alert.alert('Error', e.message); }
                          }}>
                            <Ionicons name="close-circle" size={14} color="#fff" />
                            <Text style={[styles.smallBtnTxt, { color: '#fff' }]}>{lang === 'ar' ? 'رفض' : 'Reject'}</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      <Text style={[styles.itemMeta, { fontSize: 10, marginTop: 6 }]}>{w.created_at ? new Date(w.created_at).toLocaleString() : ''}</Text>
                    </View>
                  </View>
                </ItemCard>
              );
            })}
            {data.length === 0 && !loading && (
              <Text style={[styles.itemMeta, { textAlign: 'center', marginTop: 24 }]}>{lang === 'ar' ? 'لا توجد طلبات سحب' : 'No withdrawal requests'}</Text>
            )}
          </>
        )}
        {/* ============ REVIEWS ============ */}
        {tab === 'reviews' && data.map((r: any) => (
          <ItemCard key={r.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <View style={{ flex: 1 }}>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  {[1, 2, 3, 4, 5].map(i => (
                    <Ionicons key={i} name={i <= r.rating ? 'star' : 'star-outline'} size={14} color={colors.accent} />
                  ))}
                  <Text style={styles.itemMeta}>{r.rating}/5</Text>
                </View>
                <Text style={styles.itemTitle}>{r.user_name || 'Anonymous'}</Text>
                <Text style={styles.itemMeta}>{r.target_type}: {r.target_id?.slice?.(0, 8)}</Text>
                {r.comment && <Text style={styles.itemDesc}>"{r.comment}"</Text>}
              </View>
              <ActionBtns onEdit={() => openEdit(r)} onDelete={() => confirmDelete('this review', () => deleteItem(r))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ ADS ============ */}
        {tab === 'ads' && data.map((a: any) => (
          <ItemCard key={a.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              {a.image_url && <Image source={{ uri: a.image_url }} style={styles.prodImg} />}
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <Text style={styles.itemTitle}>{lang === 'ar' && a.title_ar ? a.title_ar : a.title}</Text>
                <Text style={styles.itemMeta}>{a.vendor_name} • {a.placement}</Text>
                <Text style={styles.itemMeta}>👁 {a.impressions} • 🖱 {a.clicks} • 💰 ${a.budget}</Text>
                <Text style={[styles.itemMeta, { color: a.status === 'active' ? colors.primary : colors.textMuted }]}>● {a.status}</Text>
              </View>
              <ActionBtns onEdit={() => openEdit(a)} onDelete={() => confirmDelete(a.title, () => deleteItem(a))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ PARTNERS ============ */}
        {tab === 'partners' && data.map((p: any) => (
          <ItemCard key={p.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <MaterialCommunityIcons name="truck" size={28} color={p.status === 'active' ? colors.primary : colors.textMuted} />
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <Text style={styles.itemTitle}>{p.company_name}</Text>
                <Text style={styles.itemMeta}>👤 {p.contact_person || '—'} • 📧 {p.email}</Text>
                <Text style={styles.itemMeta}>📞 {p.phone || '—'} • {p.city}, {p.country} • Fleet: {p.fleet_size}</Text>
                <Text style={styles.itemMeta}>💰 {p.commission_percent}% • ⏱ {p.avg_delivery_time_minutes}m • ⭐ {p.rating?.toFixed?.(1)}</Text>
                <Text style={styles.itemMeta}>📍 {lang === 'ar' ? 'المناطق:' : 'Coverage:'} {(p.coverage_cities || []).join(', ') || (lang === 'ar' ? 'لا توجد' : 'None')}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  <View style={[styles.statusPill, { backgroundColor: p.status === 'active' ? colors.primary + '33' : p.status === 'rejected' ? '#D87B7B33' : '#FFB34733' }]}>
                    <Text style={[styles.statusPillTxt, { color: p.status === 'active' ? colors.primary : p.status === 'rejected' ? '#D87B7B' : '#FFB347' }]}>{p.status}</Text>
                  </View>
                  {p.commercial_registration_url ? (
                    <View style={[styles.statusPill, { backgroundColor: '#7BBED833' }]}>
                      <Text style={[styles.statusPillTxt, { color: '#7BBED8' }]}>📄 {lang === 'ar' ? 'سجل تجاري' : 'CR'}</Text>
                    </View>
                  ) : null}
                  {p.business_license_url ? (
                    <View style={[styles.statusPill, { backgroundColor: '#7BBED833' }]}>
                      <Text style={[styles.statusPillTxt, { color: '#7BBED8' }]}>📄 {lang === 'ar' ? 'ترخيص' : 'License'}</Text>
                    </View>
                  ) : null}
                  {p.national_id_url ? (
                    <View style={[styles.statusPill, { backgroundColor: '#7BBED833' }]}>
                      <Text style={[styles.statusPillTxt, { color: '#7BBED8' }]}>📄 {lang === 'ar' ? 'هوية' : 'ID'}</Text>
                    </View>
                  ) : null}
                </View>
                {(p.status === 'pending' || p.approval_status === 'pending') && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity testID={`approve-${p.id}`} style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={async () => {
                      try { await api(`/delivery/partners/${p.id}/approve`, { method: 'POST' }); reload(); Alert.alert('✓', lang === 'ar' ? 'تمت الموافقة' : 'Approved'); } catch (e: any) { Alert.alert('Error', e.message); }
                    }}>
                      <Ionicons name="checkmark-circle" size={14} color={colors.primaryText} />
                      <Text style={[styles.smallBtnTxt, { color: colors.primaryText }]}>{lang === 'ar' ? 'موافقة' : 'Approve'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity testID={`reject-${p.id}`} style={[styles.smallBtn, { backgroundColor: '#D87B7B' }]} onPress={async () => {
                      try { await api(`/delivery/partners/${p.id}/reject?reason=${encodeURIComponent('Documents incomplete')}`, { method: 'POST' }); reload(); Alert.alert('✓', lang === 'ar' ? 'تم الرفض' : 'Rejected'); } catch (e: any) { Alert.alert('Error', e.message); }
                    }}>
                      <Ionicons name="close-circle" size={14} color="#fff" />
                      <Text style={[styles.smallBtnTxt, { color: '#fff' }]}>{lang === 'ar' ? 'رفض' : 'Reject'}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <ActionBtns onEdit={() => openEdit(p)} onDelete={() => confirmDelete(p.company_name, () => deleteItem(p))} />
            </View>
          </ItemCard>
        ))}

        {/* ============ PLANS ============ */}
        {tab === 'plans' && data.map((pl: any) => (
          <ItemCard key={pl.id}>
            <View style={[styles.rowTop, { flexDirection: 'row' }]}>
              <MaterialCommunityIcons name="diamond-stone" size={28} color={colors.primary} />
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <Text style={styles.itemTitle}>{lang === 'ar' && pl.name_ar ? pl.name_ar : pl.name}</Text>
                <Text style={styles.itemMeta}>{pl.tier} • ${pl.price}/{pl.frequency}</Text>
                <Text style={styles.itemMeta}>📦 {pl.max_products} products • 📢 {pl.max_ads} ads</Text>
              </View>
            </View>
          </ItemCard>
        ))}

        {/* ============ COMMISSION ============ */}
        {tab === 'commission' && commission && (
          <View style={{ gap: 12 }}>
            <Text style={styles.label}>{lang === 'ar' ? 'عمولة المنصة %' : 'Platform Fee %'}</Text>
            <TextInput style={styles.input} value={String(commission.platform_fee_percent)} onChangeText={(v) => setCommission({ ...commission, platform_fee_percent: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.label}>{lang === 'ar' ? 'نسبة السائق %' : 'Driver Commission %'}</Text>
            <TextInput style={styles.input} value={String(commission.driver_commission_percent)} onChangeText={(v) => setCommission({ ...commission, driver_commission_percent: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.label}>{lang === 'ar' ? 'الحد الأدنى للتوصيل $' : 'Min Delivery Fee $'}</Text>
            <TextInput style={styles.input} value={String(commission.minimum_delivery_fee)} onChangeText={(v) => setCommission({ ...commission, minimum_delivery_fee: parseFloat(v) || 0 })} keyboardType="numeric" />
            <Text style={styles.label}>{lang === 'ar' ? 'سعر الكم $' : 'Per KM Rate $'}</Text>
            <TextInput style={styles.input} value={String(commission.per_km_rate)} onChangeText={(v) => setCommission({ ...commission, per_km_rate: parseFloat(v) || 0 })} keyboardType="numeric" />
            <TouchableOpacity style={styles.saveBtn} onPress={saveCommission}>
              <Text style={styles.saveBtnTxt}>{lang === 'ar' ? 'حفظ' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ============ CONTACT ============ */}
        {tab === 'contact' && contact && (
          <View style={{ gap: 10 }}>
            <Text style={styles.lblSection}>{lang === 'ar' ? 'معلومات التواصل (تظهر للعملاء)' : 'Public Contact (shown to users)'}</Text>
            {[
              { k: 'phone', l: 'Phone' }, { k: 'whatsapp', l: 'WhatsApp' }, { k: 'email', l: 'Email' },
              { k: 'address', l: 'Address' }, { k: 'facebook', l: 'Facebook URL' },
              { k: 'instagram', l: 'Instagram URL' }, { k: 'twitter', l: 'Twitter URL' }, { k: 'support_hours', l: 'Support Hours' }
            ].map(f => (
              <View key={f.k}>
                <Text style={styles.label}>{f.l}</Text>
                <TextInput style={styles.input} value={contact[f.k] || ''} onChangeText={(v) => setContact({ ...contact, [f.k]: v })} placeholderTextColor={colors.textMuted} />
              </View>
            ))}
            <TouchableOpacity testID="save-contact" style={styles.saveBtn} onPress={saveContact}>
              <Text style={styles.saveBtnTxt}>{lang === 'ar' ? 'حفظ' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* ============ EDIT FORM MODAL ============ */}
      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }]}>
              <Text style={styles.modalTitle}>{editItem?.__new ? (lang === 'ar' ? 'إضافة جديد' : 'Create New') : (lang === 'ar' ? 'تعديل' : 'Edit')} {tab}</Text>
              <TouchableOpacity onPress={closeForm}><Ionicons name="close" size={22} color={colors.text} /></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {editItem && tab === 'users' && (
                <>
                  <Field label="Full Name" value={editItem.full_name} onChange={(v: string) => setEditItem({ ...editItem, full_name: v })} />
                  <Field label="Email" value={editItem.email} onChange={(v: string) => setEditItem({ ...editItem, email: v })} kb="email-address" disabled={!editItem.__new} />
                  <Field label="Phone" value={editItem.phone} onChange={(v: string) => setEditItem({ ...editItem, phone: v })} kb="phone-pad" />
                  <Text style={styles.label}>Role</Text>
                  <View style={[{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }]}>
                    {['admin', 'vendor', 'customer', 'delivery'].map(r => (
                      <TouchableOpacity key={r} style={[styles.roleChip, editItem.role === r && styles.roleChipActive]} onPress={() => setEditItem({ ...editItem, role: r })}>
                        <Text style={[styles.roleChipTxt, editItem.role === r && { color: colors.primaryText }]}>{r}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Field label={editItem.__new ? "Password" : "New Password (optional)"} value={editItem.password || ''} onChange={(v: string) => setEditItem({ ...editItem, password: v })} secure />
                </>
              )}
              {editItem && tab === 'vendors' && (
                <>
                  <Field label="Name (EN)" value={editItem.name} onChange={(v: string) => setEditItem({ ...editItem, name: v })} />
                  <Field label="Name (AR)" value={editItem.name_ar} onChange={(v: string) => setEditItem({ ...editItem, name_ar: v })} />
                  <Field label="Type" value={editItem.type} onChange={(v: string) => setEditItem({ ...editItem, type: v })} />
                  <Field label="City" value={editItem.city} onChange={(v: string) => setEditItem({ ...editItem, city: v })} />
                  <Field label="Country" value={editItem.country} onChange={(v: string) => setEditItem({ ...editItem, country: v })} />
                  <Field label="Phone" value={editItem.phone} onChange={(v: string) => setEditItem({ ...editItem, phone: v })} />
                  <TouchableOpacity style={[styles.toggle, editItem.verified && { backgroundColor: colors.primary + '33' }]} onPress={() => setEditItem({ ...editItem, verified: !editItem.verified })}>
                    <Text style={styles.toggleTxt}>{editItem.verified ? '✓ Verified' : 'Unverified'}</Text>
                  </TouchableOpacity>
                </>
              )}
              {editItem && tab === 'products' && (
                <>
                  {editItem.__new && (
                    <>
                      <Field label="Vendor ID" value={editItem.vendor_id} onChange={(v: string) => setEditItem({ ...editItem, vendor_id: v })} />
                      <Field label="Category" value={editItem.category} onChange={(v: string) => setEditItem({ ...editItem, category: v })} />
                    </>
                  )}
                  <Field label="Name (EN)" value={editItem.name} onChange={(v: string) => setEditItem({ ...editItem, name: v })} />
                  <Field label="Name (AR)" value={editItem.name_ar} onChange={(v: string) => setEditItem({ ...editItem, name_ar: v })} />
                  <Field label="Description" value={editItem.description} onChange={(v: string) => setEditItem({ ...editItem, description: v })} multi />
                  <Field label="Retail Price $" value={String(editItem.retail_price || '')} onChange={(v: string) => setEditItem({ ...editItem, retail_price: v })} kb="numeric" />
                  <Field label="Wholesale Price $" value={String(editItem.wholesale_price || '')} onChange={(v: string) => setEditItem({ ...editItem, wholesale_price: v })} kb="numeric" />
                  <Field label="Stock" value={String(editItem.stock || '')} onChange={(v: string) => setEditItem({ ...editItem, stock: v })} kb="numeric" />
                  <Field label="Calories (per 100g)" value={String(editItem.calories_per_100g ?? editItem.calories ?? '')} onChange={(v: string) => setEditItem({ ...editItem, calories_per_100g: v })} kb="numeric" />
                  <Field label="Quality Grade (1-10)" value={String(editItem.quality_grade || '')} onChange={(v: string) => setEditItem({ ...editItem, quality_grade: v })} kb="numeric" />
                  <Field label="Image URL" value={editItem.image_url} onChange={(v: string) => setEditItem({ ...editItem, image_url: v })} />
                </>
              )}
              {editItem && tab === 'orders' && (
                <>
                  <Text style={styles.label}>Status</Text>
                  <View style={[{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }]}>
                    {['pending', 'accepted_by_vendor', 'dispatched', 'in_transit', 'delivered', 'cancelled', 'rejected'].map(s => (
                      <TouchableOpacity key={s} style={[styles.roleChip, editItem.status === s && styles.roleChipActive]} onPress={() => setEditItem({ ...editItem, status: s })}>
                        <Text style={[styles.roleChipTxt, editItem.status === s && { color: colors.primaryText }]}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Field label="Admin Note" value={editItem.admin_note} onChange={(v: string) => setEditItem({ ...editItem, admin_note: v })} multi />
                </>
              )}
              {editItem && tab === 'reviews' && (
                <>
                  <Field label="Rating (1-5)" value={String(editItem.rating)} onChange={(v: string) => setEditItem({ ...editItem, rating: v })} kb="numeric" />
                  <Field label="Comment" value={editItem.comment} onChange={(v: string) => setEditItem({ ...editItem, comment: v })} multi />
                </>
              )}
              {editItem && tab === 'partners' && (
                <>
                  <Field label={lang === 'ar' ? 'اسم الشركة *' : 'Company Name *'} value={editItem.company_name || ''} onChange={(v: string) => setEditItem({ ...editItem, company_name: v })} />
                  <Field label={lang === 'ar' ? 'الشخص المسؤول' : 'Contact Person'} value={editItem.contact_person || ''} onChange={(v: string) => setEditItem({ ...editItem, contact_person: v })} />
                  <Field label="Email *" value={editItem.email || ''} onChange={(v: string) => setEditItem({ ...editItem, email: v })} kb="email-address" />
                  <Field label={lang === 'ar' ? 'الهاتف' : 'Phone'} value={editItem.phone || ''} onChange={(v: string) => setEditItem({ ...editItem, phone: v })} kb="phone-pad" />
                  <Field label={lang === 'ar' ? 'البلد' : 'Country'} value={editItem.country || ''} onChange={(v: string) => setEditItem({ ...editItem, country: v })} />
                  <Field label={lang === 'ar' ? 'المدينة *' : 'City *'} value={editItem.city || ''} onChange={(v: string) => setEditItem({ ...editItem, city: v })} />
                  <Field label={lang === 'ar' ? 'حجم الأسطول' : 'Fleet Size'} value={String(editItem.fleet_size || 1)} onChange={(v: string) => setEditItem({ ...editItem, fleet_size: v })} kb="numeric" />
                  <Text style={styles.label}>Status</Text>
                  <View style={[{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }]}>
                    {['pending', 'active', 'suspended', 'rejected'].map(s => (
                      <TouchableOpacity key={s} style={[styles.roleChip, editItem.status === s && styles.roleChipActive]} onPress={() => setEditItem({ ...editItem, status: s })}>
                        <Text style={[styles.roleChipTxt, editItem.status === s && { color: colors.primaryText }]}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Field label={lang === 'ar' ? 'العمولة %' : 'Commission %'} value={String(editItem.commission_percent || 15)} onChange={(v: string) => setEditItem({ ...editItem, commission_percent: v })} kb="numeric" />
                  <Field label={lang === 'ar' ? 'المناطق المغطاة (مفصولة بفواصل)' : 'Coverage Cities (comma-separated)'} value={Array.isArray(editItem.coverage_cities) ? editItem.coverage_cities.join(', ') : (editItem.coverage_cities || '')} onChange={(v: string) => setEditItem({ ...editItem, coverage_cities: v })} />
                  <Field label={lang === 'ar' ? 'متوسط وقت التوصيل (دقيقة)' : 'Avg Delivery Time (min)'} value={String(editItem.avg_delivery_time_minutes || 30)} onChange={(v: string) => setEditItem({ ...editItem, avg_delivery_time_minutes: v })} kb="numeric" />
                  <Field label={lang === 'ar' ? 'التقييم (0-5)' : 'Rating (0-5)'} value={String(editItem.rating || 0)} onChange={(v: string) => setEditItem({ ...editItem, rating: v })} kb="numeric" />

                  <Text style={[styles.label, { marginTop: 12, fontSize: 14, fontWeight: '900', color: colors.primary }]}>{lang === 'ar' ? '📄 المستندات الثبوتية' : '📄 Verification Documents'}</Text>
                  <DocUploadField label={lang === 'ar' ? 'السجل التجاري' : 'Commercial Registration'} value={editItem.commercial_registration_url} onPicked={(uri) => setEditItem({ ...editItem, commercial_registration_url: uri })} />
                  <DocUploadField label={lang === 'ar' ? 'رخصة العمل' : 'Business License'} value={editItem.business_license_url} onPicked={(uri) => setEditItem({ ...editItem, business_license_url: uri })} />
                  <DocUploadField label={lang === 'ar' ? 'بطاقة هوية المسؤول' : 'National ID'} value={editItem.national_id_url} onPicked={(uri) => setEditItem({ ...editItem, national_id_url: uri })} />
                  <DocUploadField label={lang === 'ar' ? 'البطاقة الضريبية' : 'Tax Card'} value={editItem.tax_card_url} onPicked={(uri) => setEditItem({ ...editItem, tax_card_url: uri })} />
                  <DocUploadField label={lang === 'ar' ? 'شعار الشركة' : 'Company Logo'} value={editItem.company_logo_url} onPicked={(uri) => setEditItem({ ...editItem, company_logo_url: uri })} />
                </>
              )}
              {editItem && tab === 'ads' && (
                <>
                  <Field label="Title (EN)" value={editItem.title} onChange={(v: string) => setEditItem({ ...editItem, title: v })} />
                  <Field label="Title (AR)" value={editItem.title_ar} onChange={(v: string) => setEditItem({ ...editItem, title_ar: v })} />
                  <Field label="Image URL" value={editItem.image_url} onChange={(v: string) => setEditItem({ ...editItem, image_url: v })} />
                  <Field label="Budget $" value={String(editItem.budget)} onChange={(v: string) => setEditItem({ ...editItem, budget: v })} kb="numeric" />
                  <Text style={styles.label}>Status</Text>
                  <View style={[{ flexDirection: 'row', gap: 6 }]}>
                    {['active', 'paused'].map(s => (
                      <TouchableOpacity key={s} style={[styles.roleChip, editItem.status === s && styles.roleChipActive]} onPress={() => setEditItem({ ...editItem, status: s })}>
                        <Text style={[styles.roleChipTxt, editItem.status === s && { color: colors.primaryText }]}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              {tab === 'coupons' && (
                <>
                  <Field label={lang === 'ar' ? 'كود الكوبون (مثل WELCOME20)' : 'Coupon Code (e.g. WELCOME20)'}
                    value={editItem?.code || ''}
                    onChange={(v: string) => setEditItem({ ...(editItem || {}), code: v.toUpperCase() })} />
                  <Field label={lang === 'ar' ? 'العنوان (EN)' : 'Title (EN)'}
                    value={editItem?.title || ''}
                    onChange={(v: string) => setEditItem({ ...(editItem || {}), title: v })} />
                  <Field label={lang === 'ar' ? 'العنوان (AR)' : 'Title (AR)'}
                    value={editItem?.title_ar || ''}
                    onChange={(v: string) => setEditItem({ ...(editItem || {}), title_ar: v })} />
                  <Text style={styles.label}>{lang === 'ar' ? 'نوع الخصم' : 'Discount Type'}</Text>
                  <View style={[{ flexDirection: 'row', gap: 8 }]}>
                    {['percent', 'fixed'].map(t => (
                      <TouchableOpacity key={t} style={[styles.roleChip, (editItem?.discount_type || 'percent') === t && styles.roleChipActive]}
                        onPress={() => setEditItem({ ...(editItem || {}), discount_type: t })}>
                        <Text style={[styles.roleChipTxt, (editItem?.discount_type || 'percent') === t && { color: colors.primaryText }]}>{t === 'percent' ? '% Percent' : '$ Fixed'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Field label={lang === 'ar' ? 'قيمة الخصم' : 'Discount Value'}
                    value={String(editItem?.discount_value || '')}
                    onChange={(v: string) => setEditItem({ ...(editItem || {}), discount_value: parseFloat(v) || 0 })} kb="numeric" />
                  <Row>
                    <Field label={lang === 'ar' ? 'حد أدنى للطلب $' : 'Min Order $'}
                      value={String(editItem?.min_order || 0)}
                      onChange={(v: string) => setEditItem({ ...(editItem || {}), min_order: parseFloat(v) || 0 })} kb="numeric" />
                    <Field label={lang === 'ar' ? 'حد عدد الاستخدامات' : 'Usage Limit (0=∞)'}
                      value={String(editItem?.usage_limit || 0)}
                      onChange={(v: string) => setEditItem({ ...(editItem || {}), usage_limit: parseInt(v) || 0 })} kb="numeric" />
                  </Row>
                  <Text style={styles.label}>{lang === 'ar' ? 'الجمهور المستهدف' : 'Audience'}</Text>
                  <View style={[{ flexDirection: 'row', gap: 8 }]}>
                    {['all', 'customers', 'vendors'].map(a => (
                      <TouchableOpacity key={a} style={[styles.roleChip, (editItem?.audience || 'all') === a && styles.roleChipActive]}
                        onPress={() => setEditItem({ ...(editItem || {}), audience: a })}>
                        <Text style={[styles.roleChipTxt, (editItem?.audience || 'all') === a && { color: colors.primaryText }]}>{a}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>
            <TouchableOpacity testID="submit-form" style={[styles.saveBtn, { marginTop: 12 }]} onPress={submitForm}>
              <Text style={styles.saveBtnTxt}>{lang === 'ar' ? 'حفظ' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ============ DISPATCH MODAL (Assign Shipping Company) ============ */}
      <Modal visible={!!dispatchOrder} animationType="slide" transparent onRequestClose={() => setDispatchOrder(null)}>
        <View style={styles.modalRoot}>
          <View style={[styles.modalCard, { maxHeight: '92%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.modalTitle}>🚚 {lang === 'ar' ? 'تعيين شركة شحن' : 'Assign Shipping Company'}</Text>
              <TouchableOpacity onPress={() => setDispatchOrder(null)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {dispatchOrder && (
                <>
                  <View style={{ backgroundColor: colors.cardHi, padding: 12, borderRadius: radius.md, marginBottom: 14 }}>
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>#{dispatchOrder.id?.slice(0, 8)} • ${dispatchOrder.total}</Text>
                    <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 2 }}>👤 {dispatchOrder.customer_name} • 📍 {dispatchOrder.city || '—'}, {dispatchOrder.country || '—'}</Text>
                  </View>

                  <Text style={styles.label}>{lang === 'ar' ? 'اختر شركة الشحن *' : 'Select Shipping Company *'}</Text>
                  {eligiblePartners.map((p: any) => {
                    const sel = chosenPartnerId === p.id;
                    return (
                      <TouchableOpacity key={p.id} testID={`partner-opt-${p.id}`} onPress={() => setChosenPartnerId(p.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8, borderRadius: radius.md, backgroundColor: sel ? colors.primary + '22' : colors.card, borderWidth: 2, borderColor: sel ? colors.primary : colors.border }}>
                        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sel ? colors.primary : colors.textDim, alignItems: 'center', justifyContent: 'center' }}>
                          {sel ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} /> : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{p.company_name}</Text>
                          <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 1 }}>
                            ⭐ {(p.rating || 0).toFixed(1)} • ⏱ {p.avg_delivery_time_minutes}m • 💰 {p.commission_percent}% • 📍 {(p.coverage_cities || []).slice(0, 3).join(', ') || '—'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  <Text style={styles.label}>{lang === 'ar' ? 'موعد التوصيل المقترح' : 'Proposed Delivery Date/Time'}</Text>
                  <TextInput
                    testID="dispatch-schedule"
                    value={scheduledAt}
                    onChangeText={setScheduledAt}
                    placeholder="2026-06-25T14:30"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                  <Text style={{ color: colors.textDim, fontSize: 10, marginTop: 4, marginBottom: 8 }}>
                    {lang === 'ar' ? 'الصيغة: YYYY-MM-DDTHH:mm (مثل 2026-06-25T14:30)' : 'Format: YYYY-MM-DDTHH:mm (e.g. 2026-06-25T14:30)'}
                  </Text>

                  <Text style={styles.label}>{lang === 'ar' ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</Text>
                  <TextInput
                    testID="dispatch-notes"
                    value={dispatchNotes}
                    onChangeText={setDispatchNotes}
                    placeholder={lang === 'ar' ? 'تعليمات خاصة للسائق...' : 'Special instructions for the driver...'}
                    placeholderTextColor={colors.textMuted}
                    multiline
                    style={[styles.input, { minHeight: 70 }]}
                  />

                  <View style={{ backgroundColor: colors.accent + '15', borderColor: colors.accent + '55', borderWidth: 1, padding: 12, borderRadius: radius.md, marginTop: 14 }}>
                    <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>
                      ⚠️ {lang === 'ar' ? 'سيتم إرسال عرض الشحن للشركة المختارة. يجب على الشركة قبوله أو رفضه (مع ذكر السبب) قبل أن يصبح الطلب in_transit.' : 'A dispatch offer will be sent to the selected partner. They must accept or reject (with reason) before the order moves to in_transit.'}
                    </Text>
                  </View>
                </>
              )}
            </ScrollView>
            <TouchableOpacity
              testID="submit-dispatch"
              disabled={dispatchBusy || !chosenPartnerId}
              style={[styles.saveBtn, { marginTop: 12, opacity: (!chosenPartnerId || dispatchBusy) ? 0.6 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
              onPress={async () => {
                if (!dispatchOrder || !chosenPartnerId) return;
                setDispatchBusy(true);
                try {
                  const scheduledISO = scheduledAt ? (scheduledAt.length === 16 ? scheduledAt + ':00Z' : scheduledAt) : undefined;
                  await api(`/admin/orders/${dispatchOrder.id}/dispatch`, {
                    method: 'POST',
                    body: { delivery_partner_id: chosenPartnerId, scheduled_at: scheduledISO, notes: dispatchNotes || undefined },
                  });
                  Alert.alert('✓', lang === 'ar' ? 'تم إرسال عرض الشحن — في انتظار قبول الشركة' : 'Offer sent — awaiting partner acceptance');
                  setDispatchOrder(null);
                  setChosenPartnerId('');
                  reload();
                } catch (e: any) { Alert.alert('Error', e.message); }
                setDispatchBusy(false);
              }}
            >
              {dispatchBusy ? <ActivityIndicator color={colors.primaryText} /> : <Ionicons name="send" size={16} color={colors.primaryText} />}
              <Text style={styles.saveBtnTxt}>
                {dispatchBusy ? '...' : (lang === 'ar' ? 'إرسال عرض الشحن' : 'Send Dispatch Offer')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ---- Reusable Sub-Components ----
const Row = ({ children }: any) => <View style={{ flexDirection: 'row', gap: 10 }}>{children}</View>;

const Stat = ({ label, value, icon, hi }: any) => (
  <View style={[statStyle.s, hi && { backgroundColor: colors.primary }]}>
    <Ionicons name={icon} size={20} color={hi ? colors.primaryText : colors.primary} />
    <Text style={[statStyle.v, hi && { color: colors.primaryText }]}>{value}</Text>
    <Text style={[statStyle.l, hi && { color: colors.primaryText }]}>{label}</Text>
  </View>
);

const ItemCard = ({ children }: any) => (
  <View style={styles.itemCard}>{children}</View>
);

const ActionBtn = ({ icon, color, onPress }: any) => (
  <TouchableOpacity testID={`action-${icon}`} style={[styles.actionBtn, { borderColor: color + '88' }]} onPress={onPress}>
    <Ionicons name={icon} size={16} color={color} />
  </TouchableOpacity>
);

const ActionBtns = ({ onEdit, onDelete }: any) => (
  <View style={{ flexDirection: 'row', gap: 4 }}>
    <ActionBtn icon="create-outline" color={colors.accent} onPress={onEdit} />
    <ActionBtn icon="trash-outline" color={colors.danger} onPress={onDelete} />
  </View>
);

const RoleBadge = ({ role }: any) => {
  const colorMap: any = { admin: '#FF6B6B', vendor: '#E8B86C', customer: '#9FE870', delivery: '#7BBED8' };
  const c = colorMap[role] || colors.text;
  return (
    <View style={[styles.roleBadge, { backgroundColor: c + '22', borderColor: c + '88' }]}>
      <Text style={[styles.roleBadgeTxt, { color: c }]}>{role}</Text>
    </View>
  );
};

const Field = ({ label, value, onChange, kb, multi, secure, disabled }: any) => (
  <View style={{ marginBottom: 8 }}>
    <Text style={styles.label}>{label}</Text>
    <TextInput style={[styles.input, multi && { minHeight: 70 }, disabled && { opacity: 0.5 }]} value={value || ''} onChangeText={onChange} keyboardType={kb || 'default'} multiline={multi} secureTextEntry={secure} editable={!disabled} placeholderTextColor={colors.textMuted} autoCapitalize="none" />
  </View>
);

const DocUploadField = ({ label, value, onPicked }: { label: string; value?: string; onPicked: (uri: string) => void }) => {
  const [busy, setBusy] = React.useState(false);
  const pick = async () => {
    try {
      setBusy(true);
      const { pickImageAsBase64 } = await import('../src/imagePicker');
      const r = await pickImageAsBase64({ quality: 0.6, maxBytes: 5 * 1024 * 1024 });
      if (r?.dataUri) onPicked(r.dataUri);
    } catch (_e) { /* ignore */ }
    setBusy(false);
  };
  const hasDoc = value && value.length > 0;
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {hasDoc && value!.startsWith('data:image') ? (
          <Image source={{ uri: value }} style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }} />
        ) : hasDoc ? (
          <View style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
            <Ionicons name="document-text" size={24} color={colors.primary} />
          </View>
        ) : null}
        <TouchableOpacity onPress={pick} disabled={busy} style={[styles.input, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }]}>
          {busy ? <ActivityIndicator color={colors.primary} size="small" /> : <Ionicons name={hasDoc ? 'refresh' : 'cloud-upload'} size={18} color={colors.primary} />}
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{hasDoc ? 'Replace' : 'Upload'}</Text>
        </TouchableOpacity>
        {hasDoc ? (
          <TouchableOpacity onPress={() => onPicked('')} style={{ padding: 10 }}>
            <Ionicons name="trash" size={18} color="#D87B7B" />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const statStyle = StyleSheet.create({
  s: { flex: 1, backgroundColor: colors.card, padding: space.md, borderRadius: radius.lg, gap: 6, borderWidth: 1, borderColor: colors.border },
  v: { color: colors.text, fontSize: 26, fontWeight: '900' },
  l: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
});

const styles = StyleSheet.create({
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, height: 40 },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabTxt: { color: colors.text, fontSize: 13, fontWeight: '800' },
  createBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, marginBottom: 14 },
  createTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 14 },
  itemCard: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  rowTop: { alignItems: 'flex-start' },
  itemTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  itemMeta: { color: colors.textDim, fontSize: 12, marginTop: 2, fontWeight: '600' },
  itemDesc: { color: colors.text, fontSize: 12, marginTop: 6, fontStyle: 'italic' },
  prodImg: { width: 54, height: 54, borderRadius: 10, backgroundColor: colors.cardHi },
  actionBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPillTxt: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  roleBadgeTxt: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  label: { color: colors.textDim, fontSize: 11, marginTop: 4, marginBottom: 4, fontWeight: '700' },
  lblSection: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  input: { backgroundColor: colors.bg, color: colors.text, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 14 },
  saveBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center' },
  saveBtnTxt: { color: colors.primaryText, fontSize: 14, fontWeight: '900' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.lg },
  modalCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, maxHeight: '85%' },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '900', textTransform: 'capitalize' },
  modalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end', padding: 14 },
  modalClose: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center' },
  roleChip: { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.bg, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  roleChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleChipTxt: { color: colors.text, fontSize: 11, fontWeight: '700' },
  toggle: { padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', marginTop: 8 },
  toggleTxt: { color: colors.text, fontWeight: '700' },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  smallBtnTxt: { fontSize: 11, fontWeight: '800' },
});
