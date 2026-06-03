import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Platform } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useCart } from '../src/cart';
import { colors, radius, space } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function AppHeader({ title, showBack = false }: { title?: string; showBack?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, lang, change, isRTL } = useI18n();
  const { user } = useAuth();
  const { items } = useCart();
  const [contact, setContact] = useState<any>(null);

  useEffect(() => {
    fetch(`${API}/api/platform/contact`).then(r => r.json()).then(setContact).catch(() => {});
  }, []);

  const cartCount = items?.reduce((s: number, it: any) => s + (it.quantity || 1), 0) || 0;
  const isHome = pathname === '/';

  const openWhatsApp = () => {
    if (!contact?.whatsapp) return;
    const num = contact.whatsapp.replace(/[^0-9+]/g, '');
    Linking.openURL(`https://wa.me/${num.replace('+', '')}`);
  };
  const callPhone = () => {
    if (!contact?.phone) return;
    Linking.openURL(`tel:${contact.phone}`);
  };
  const sendEmail = () => {
    if (!contact?.email) return;
    Linking.openURL(`mailto:${contact.email}`);
  };

  return (
    <View style={styles.wrap}>
      {/* Top contact strip */}
      {(contact?.phone || contact?.whatsapp || contact?.email) && (
        <View style={[styles.contactStrip, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {contact?.whatsapp && (
            <TouchableOpacity testID="hdr-whatsapp" style={styles.contactBtn} onPress={openWhatsApp}>
              <Ionicons name="logo-whatsapp" size={13} color="#25D366" />
              <Text style={styles.contactTxt}>{contact.whatsapp}</Text>
            </TouchableOpacity>
          )}
          {contact?.phone && (
            <TouchableOpacity testID="hdr-phone" style={styles.contactBtn} onPress={callPhone}>
              <Ionicons name="call" size={12} color={colors.primary} />
              <Text style={styles.contactTxt}>{contact.phone}</Text>
            </TouchableOpacity>
          )}
          {contact?.email && (
            <TouchableOpacity testID="hdr-email" style={styles.contactBtn} onPress={sendEmail}>
              <Ionicons name="mail" size={12} color={colors.accent} />
              <Text style={styles.contactTxt} numberOfLines={1}>{contact.email}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main navbar */}
      <View style={[styles.bar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {showBack ? (
          <TouchableOpacity testID="hdr-back" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity testID="hdr-logo" onPress={() => router.push('/')} style={[styles.brand, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.logoMark}><Text style={styles.logoMarkTxt}>ط</Text></View>
            <Text style={styles.brandTxt}>{title || t('appName')}</Text>
          </TouchableOpacity>
        )}
        {showBack && title && <Text style={styles.titleTxt}>{title}</Text>}

        <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }]}>
          <TouchableOpacity testID="hdr-search" onPress={() => router.push('/search')} style={styles.iconBtn}>
            <Ionicons name="search" size={18} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity testID="hdr-cart" onPress={() => router.push('/cart')} style={styles.iconBtn}>
            <Ionicons name="cart-outline" size={20} color={colors.text} />
            {cartCount > 0 && <View style={styles.badge}><Text style={styles.badgeTxt}>{cartCount}</Text></View>}
          </TouchableOpacity>
          <TouchableOpacity testID="hdr-notif" onPress={() => router.push('/notifications')} style={styles.iconBtn}>
            <Ionicons name="notifications-outline" size={18} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity testID="hdr-lang" onPress={() => change(lang === 'en' ? 'ar' : 'en')} style={styles.langBtn}>
            <Text style={styles.langTxt}>{lang === 'en' ? 'عرب' : 'EN'}</Text>
          </TouchableOpacity>
          {user ? (
            <TouchableOpacity testID="hdr-profile" onPress={() => router.push('/profile')} style={styles.iconBtn}>
              <Ionicons name="person-circle" size={22} color={colors.primary} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity testID="hdr-login" onPress={() => router.push('/auth/login')} style={[styles.loginBtn]}>
              <Text style={styles.loginTxt}>{t('login')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, borderBottomWidth: 1, borderColor: colors.border },
  contactStrip: { backgroundColor: colors.cardHi, paddingHorizontal: space.lg, paddingVertical: 8, gap: 16, alignItems: 'center', flexWrap: 'wrap' },
  contactBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  contactTxt: { color: colors.text, fontSize: 13, fontWeight: '700' },
  bar: { paddingHorizontal: space.lg, paddingVertical: 12, justifyContent: 'space-between', alignItems: 'center' },
  brand: { alignItems: 'center', gap: 10 },
  logoMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoMarkTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 22 },
  brandTxt: { color: colors.text, fontSize: 20, fontWeight: '900', letterSpacing: 0.3 },
  titleTxt: { color: colors.text, fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'center' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, position: 'relative' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: colors.bg, fontSize: 10, fontWeight: '900' },
  langBtn: { backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  langTxt: { color: colors.text, fontSize: 13, fontWeight: '900' },
  loginBtn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  loginTxt: { color: colors.primaryText, fontSize: 13, fontWeight: '900' },
});
