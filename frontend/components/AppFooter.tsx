import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { colors, radius, space } from '../src/theme';

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function AppFooter() {
  const { lang, isRTL } = useI18n();
  const [c, setC] = useState<any>(null);
  useEffect(() => {
    fetch(`${API}/api/platform/contact`).then(r => r.json()).then(setC).catch(() => {});
  }, []);
  if (!c) return null;
  const has = c.phone || c.whatsapp || c.email || c.facebook || c.instagram;
  if (!has) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{lang === 'ar' ? 'تواصل معنا' : 'Contact Us'}</Text>
      <View style={styles.row}>
        {c.whatsapp && (
          <TouchableOpacity testID="foot-wa" style={[styles.iconBtn, { backgroundColor: '#25D36622' }]} onPress={() => Linking.openURL(`https://wa.me/${c.whatsapp.replace(/[^0-9]/g, '')}`)}>
            <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
          </TouchableOpacity>
        )}
        {c.phone && (
          <TouchableOpacity testID="foot-tel" style={[styles.iconBtn, { backgroundColor: colors.primary + '22' }]} onPress={() => Linking.openURL(`tel:${c.phone}`)}>
            <Ionicons name="call" size={18} color={colors.primary} />
          </TouchableOpacity>
        )}
        {c.email && (
          <TouchableOpacity testID="foot-mail" style={[styles.iconBtn, { backgroundColor: colors.accent + '22' }]} onPress={() => Linking.openURL(`mailto:${c.email}`)}>
            <Ionicons name="mail" size={18} color={colors.accent} />
          </TouchableOpacity>
        )}
        {c.facebook && (
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#1877F222' }]} onPress={() => Linking.openURL(c.facebook)}>
            <Ionicons name="logo-facebook" size={18} color="#1877F2" />
          </TouchableOpacity>
        )}
        {c.instagram && (
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#E4405F22' }]} onPress={() => Linking.openURL(c.instagram)}>
            <Ionicons name="logo-instagram" size={18} color="#E4405F" />
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.copy}>© 2026 Tayyib — {lang === 'ar' ? 'جميع الحقوق محفوظة' : 'All rights reserved'}</Text>
      {c.support_hours && <Text style={styles.hours}>{lang === 'ar' ? 'ساعات الدعم' : 'Support hours'}: {c.support_hours}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.card, padding: space.lg, marginTop: space.lg, borderTopWidth: 1, borderColor: colors.border, alignItems: 'center', gap: 10 },
  title: { color: colors.text, fontSize: 14, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 10 },
  iconBtn: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy: { color: colors.textDim, fontSize: 11, marginTop: 6 },
  hours: { color: colors.textMuted, fontSize: 10 },
});
