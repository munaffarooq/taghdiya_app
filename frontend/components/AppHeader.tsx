// Responsive AppHeader — collapses to a menu on small phones (<400px) to
// guarantee the Login button never gets cut off on 320–375px devices.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Modal, ScrollView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { useCart } from '../src/cart';
import { useResponsive } from '../src/responsive';
import { colors, radius } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function AppHeader({ title, showBack = false }: { title?: string; showBack?: boolean }) {
  const router = useRouter();
  const { t, lang, change, isRTL } = useI18n();
  const { user } = useAuth();
  const { items } = useCart();
  const r = useResponsive();
  const [contact, setContact] = useState<any>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/platform/contact`).then(rr => rr.json()).then(setContact).catch(() => {});
  }, []);

  const cartCount = items?.reduce((s: number, it: any) => s + (it.quantity || 1), 0) || 0;

  const openWhatsApp = () => { if (contact?.whatsapp) Linking.openURL(`https://wa.me/${contact.whatsapp.replace(/[^0-9+]/g, '').replace('+', '')}`); };
  const callPhone = () => { if (contact?.phone) Linking.openURL(`tel:${contact.phone}`); };
  const sendEmail = () => { if (contact?.email) Linking.openURL(`mailto:${contact.email}`); };

  // Breakpoint logic:
  //  - very small (<400): show only logo + Login + hamburger; collapse the rest
  //  - small/medium (400–767): show all icons but compact (32x32)
  //  - tablet+ (>=768): show comfortable icons (38x38)
  const isVerySmall = r.width < 400;
  const isCompact = r.width >= 400 && r.width < 768;
  const iconSize = isVerySmall ? 18 : isCompact ? 18 : 20;
  const btnSize = isVerySmall ? 32 : isCompact ? 34 : 38;
  const padH = r.padH;

  const iconBtnStyle = { width: btnSize, height: btnSize, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: colors.border };

  const goLogin = () => router.push('/auth/login' as any);
  const goProfile = () => router.push('/profile' as any);
  const goSearch = () => router.push('/search' as any);
  const goCart = () => router.push('/cart' as any);
  const goNotif = () => router.push('/notifications' as any);
  const toggleLang = () => change(lang === 'en' ? 'ar' : 'en');

  return (
    <View style={styles.wrap}>
      {/* Top contact strip — hidden on very small screens to save vertical space */}
      {!isVerySmall && (contact?.phone || contact?.whatsapp || contact?.email) && (
        <View style={[styles.contactStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', paddingHorizontal: padH }]}>
          {contact?.whatsapp && (
            <TouchableOpacity testID="hdr-whatsapp" style={styles.contactBtn} onPress={openWhatsApp}>
              <Ionicons name="logo-whatsapp" size={12} color="#25D366" />
              <Text style={styles.contactTxt} numberOfLines={1}>{contact.whatsapp}</Text>
            </TouchableOpacity>
          )}
          {contact?.phone && (
            <TouchableOpacity testID="hdr-phone" style={styles.contactBtn} onPress={callPhone}>
              <Ionicons name="call" size={11} color={colors.primary} />
              <Text style={styles.contactTxt} numberOfLines={1}>{contact.phone}</Text>
            </TouchableOpacity>
          )}
          {contact?.email && !isCompact && (
            <TouchableOpacity testID="hdr-email" style={styles.contactBtn} onPress={sendEmail}>
              <Ionicons name="mail" size={11} color={colors.accent} />
              <Text style={styles.contactTxt} numberOfLines={1}>{contact.email}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main navbar */}
      <View style={[styles.bar, { flexDirection: isRTL ? 'row-reverse' : 'row', paddingHorizontal: padH }]}>
        {/* LEFT: back or logo */}
        {showBack ? (
          <TouchableOpacity testID="hdr-back" onPress={() => router.back()} style={iconBtnStyle}>
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={20} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity testID="hdr-logo" onPress={() => router.push('/' as any)} style={[styles.brand, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.logoMark, isVerySmall && { width: 32, height: 32, borderRadius: 10 }]}>
              <Text style={[styles.logoMarkTxt, isVerySmall && { fontSize: 18 }]}>ط</Text>
            </View>
            {/* Hide brand text on very small phones to save space */}
            {!isVerySmall && (
              <Text style={[styles.brandTxt, isCompact && { fontSize: 16 }]} numberOfLines={1}>{title || t('appName')}</Text>
            )}
          </TouchableOpacity>
        )}
        {showBack && title && !isVerySmall && (
          <Text style={[styles.titleTxt, isCompact && { fontSize: 15 }]} numberOfLines={1}>{title}</Text>
        )}

        {/* RIGHT: actions */}
        <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: isVerySmall ? 4 : 6, flexShrink: 0 }]}>
          {isVerySmall ? (
            <>
              {/* Compact mode: just Cart + Login + Menu */}
              <TouchableOpacity testID="hdr-cart" onPress={goCart} style={iconBtnStyle}>
                <Ionicons name="cart-outline" size={iconSize} color={colors.text} />
                {cartCount > 0 && <View style={styles.badge}><Text style={styles.badgeTxt}>{cartCount}</Text></View>}
              </TouchableOpacity>
              {user ? (
                <TouchableOpacity testID="hdr-profile" onPress={goProfile} style={iconBtnStyle}>
                  <Ionicons name="person-circle" size={iconSize + 2} color={colors.primary} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity testID="hdr-login" onPress={goLogin} style={styles.loginBtnSm}>
                  <Text style={styles.loginTxtSm}>{t('login')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity testID="hdr-menu" onPress={() => setMenuOpen(true)} style={iconBtnStyle}>
                <Ionicons name="menu" size={iconSize} color={colors.text} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity testID="hdr-search" onPress={goSearch} style={iconBtnStyle}>
                <Ionicons name="search" size={iconSize} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity testID="hdr-cart" onPress={goCart} style={iconBtnStyle}>
                <Ionicons name="cart-outline" size={iconSize} color={colors.text} />
                {cartCount > 0 && <View style={styles.badge}><Text style={styles.badgeTxt}>{cartCount}</Text></View>}
              </TouchableOpacity>
              <TouchableOpacity testID="hdr-notif" onPress={goNotif} style={iconBtnStyle}>
                <Ionicons name="notifications-outline" size={iconSize} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity testID="hdr-lang" onPress={toggleLang} style={[styles.langBtn, isCompact && { paddingHorizontal: 8, paddingVertical: 6 }]}>
                <Text style={[styles.langTxt, isCompact && { fontSize: 11 }]}>{lang === 'en' ? 'عرب' : 'EN'}</Text>
              </TouchableOpacity>
              {user ? (
                <TouchableOpacity testID="hdr-profile" onPress={goProfile} style={iconBtnStyle}>
                  <Ionicons name="person-circle" size={iconSize + 2} color={colors.primary} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity testID="hdr-login" onPress={goLogin} style={[styles.loginBtn, isCompact && { paddingHorizontal: 10, paddingVertical: 6 }]}>
                  <Text style={[styles.loginTxt, isCompact && { fontSize: 12 }]}>{t('login')}</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>

      {/* Mobile slide-down menu */}
      {isVerySmall && (
        <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.menuBg} onPress={() => setMenuOpen(false)}>
            <View style={styles.menuPanel} onStartShouldSetResponder={() => true}>
              <View style={[styles.menuHead, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.menuTitle}>{lang === 'ar' ? 'القائمة' : 'Menu'}</Text>
                <TouchableOpacity testID="menu-close" onPress={() => setMenuOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={{ padding: 12, gap: 8 }}>
                <MenuItem testID="menu-search" icon="search" label={lang === 'ar' ? 'بحث' : 'Search'} onPress={() => { setMenuOpen(false); goSearch(); }} isRTL={isRTL} />
                <MenuItem testID="menu-notif" icon="notifications-outline" label={lang === 'ar' ? 'إشعارات' : 'Notifications'} onPress={() => { setMenuOpen(false); goNotif(); }} isRTL={isRTL} />
                <MenuItem testID="menu-lang" icon="language" label={lang === 'en' ? 'العربية' : 'English'} onPress={() => { setMenuOpen(false); toggleLang(); }} isRTL={isRTL} />
                {contact?.whatsapp && <MenuItem testID="menu-whatsapp" icon="logo-whatsapp" label={contact.whatsapp} color="#25D366" onPress={() => { setMenuOpen(false); openWhatsApp(); }} isRTL={isRTL} />}
                {contact?.phone && <MenuItem testID="menu-phone" icon="call" label={contact.phone} color={colors.primary} onPress={() => { setMenuOpen(false); callPhone(); }} isRTL={isRTL} />}
                {contact?.email && <MenuItem testID="menu-email" icon="mail" label={contact.email} color={colors.accent} onPress={() => { setMenuOpen(false); sendEmail(); }} isRTL={isRTL} />}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
}

function MenuItem({ testID, icon, label, onPress, color, isRTL }: any) {
  return (
    <TouchableOpacity testID={testID} onPress={onPress} style={[styles.menuItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
      <View style={[styles.menuIcon, color && { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={18} color={color || colors.text} />
      </View>
      <Text style={[styles.menuItemTxt, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, borderBottomWidth: 1, borderColor: colors.border },
  contactStrip: { backgroundColor: colors.cardHi, paddingVertical: 6, gap: 14, alignItems: 'center', flexWrap: 'wrap' },
  contactBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  contactTxt: { color: colors.text, fontSize: 11, fontWeight: '700' },
  bar: { paddingVertical: 10, justifyContent: 'space-between', alignItems: 'center' },
  brand: { alignItems: 'center', gap: 8, flexShrink: 1 },
  logoMark: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoMarkTxt: { color: colors.primaryText, fontWeight: '900', fontSize: 20 },
  brandTxt: { color: colors.text, fontSize: 18, fontWeight: '900', letterSpacing: 0.3 },
  titleTxt: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: colors.bg, fontSize: 9, fontWeight: '900' },
  langBtn: { backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
  langTxt: { color: colors.text, fontSize: 12, fontWeight: '900' },
  loginBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  loginTxt: { color: colors.primaryText, fontSize: 13, fontWeight: '900' },
  loginBtnSm: { backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  loginTxtSm: { color: colors.primaryText, fontSize: 11, fontWeight: '900' },

  menuBg: { flex: 1, backgroundColor: '#000a' },
  menuPanel: { position: 'absolute', top: 60, right: 8, left: 8, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, maxHeight: 400, ...(Platform.OS === 'web' ? ({ boxShadow: '0 8px 24px rgba(0,0,0,0.5)' } as any) : {}) },
  menuHead: { padding: 12, borderBottomWidth: 1, borderColor: colors.border, justifyContent: 'space-between', alignItems: 'center' },
  menuTitle: { color: colors.text, fontWeight: '900', fontSize: 14 },
  menuItem: { padding: 10, borderRadius: radius.sm, alignItems: 'center', gap: 10, backgroundColor: colors.card },
  menuIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center' },
  menuItemTxt: { color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 },
});
