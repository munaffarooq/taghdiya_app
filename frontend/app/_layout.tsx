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
  const FONT_PATTERNS = ['timeout exceeded', 'FontFaceObserver', 'Failed to load font', '6000ms', '3000ms'];
  const isFontNoise = (msg: string) => FONT_PATTERNS.some(p => msg && msg.includes(p));

  // Override console.error (used by RN devtools to render the red overlay)
  const origError = window.console.error;
  window.console.error = (...args: any[]) => {
    const msg = String(args[0] || '');
    if (isFontNoise(msg)) return;
    origError(...args);
  };
  // Swallow ALL unhandled rejections from FontFaceObserver
  window.addEventListener('unhandledrejection', (e: any) => {
    const msg = String(e?.reason?.message || e?.reason || '');
    if (isFontNoise(msg)) { e.preventDefault(); e.stopImmediatePropagation?.(); }
  }, true);
  // Catch synchronous errors from FontFaceObserver too
  window.addEventListener('error', (e: any) => {
    const msg = String(e?.message || e?.error?.message || '');
    if (isFontNoise(msg)) { e.preventDefault(); e.stopImmediatePropagation?.(); return false; }
  }, true);
  // Suppress the bigger Expo dev error overlay if it's a font error
  try {
    const ErrorUtils: any = (global as any).ErrorUtils;
    if (ErrorUtils && ErrorUtils.setGlobalHandler) {
      const prev = ErrorUtils.getGlobalHandler?.();
      ErrorUtils.setGlobalHandler((err: any, isFatal: any) => {
        const msg = String(err?.message || err || '');
        if (isFontNoise(msg)) return;  // swallow
        prev?.(err, isFatal);
      });
    }
  } catch (_e) { /* */ }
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
