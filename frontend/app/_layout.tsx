import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { LogBox, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/auth';
import { I18nProvider } from '../src/i18n';
import { CartProvider } from '../src/cart';
import { colors } from '../src/theme';

// Suppress noisy dev warnings that don't affect production
LogBox.ignoreLogs([
  'timeout exceeded',           // FontFaceObserver (icon fonts loading slow in dev)
  'FontFaceObserver',
  'Failed to load font',
  'Attempted to navigate before mounting',
]);

// On web: silence the dev red-overlay for transient font/load errors
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const origError = window.console.error;
  window.console.error = (...args: any[]) => {
    const msg = String(args[0] || '');
    if (msg.includes('timeout exceeded') || msg.includes('FontFaceObserver') || msg.includes('Failed to load font')) return;
    origError(...args);
  };
  // Swallow unhandled rejections from FontFaceObserver
  window.addEventListener('unhandledrejection', (e) => {
    const msg = String(e?.reason?.message || e?.reason || '');
    if (msg.includes('timeout exceeded') || msg.includes('font')) { e.preventDefault(); }
  });
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <CartProvider>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
          </CartProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
