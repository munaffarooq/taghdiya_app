// Responsive breakpoints helper for React Native + RN Web.
// Use anywhere via: const { isMobile, isTablet, padH, cols } = useResponsive();
//
// Breakpoints follow Bootstrap-ish convention:
//   sm: < 576    (small phones, e.g. iPhone SE 320–375)
//   md: < 768    (large phones / phablets — 414–767)
//   lg: < 1024   (tablets — 768–1023)
//   xl: >= 1024  (desktop / wide)
import { useWindowDimensions } from 'react-native';

export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl';

export function useResponsive() {
  const { width, height } = useWindowDimensions();

  const isSm = width < 576;          // small phones
  const isMd = width >= 576 && width < 768;
  const isLg = width >= 768 && width < 1024;
  const isXl = width >= 1024;

  const isMobile = width < 768;       // phones (sm + md)
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  // Bootstrap-ish column count for a 12-grid
  // mobile = 12, tablet = 12, desktop = 6 → fits user's "col-sm-12 col-md-12 col-lg-6"
  const cols12 = isDesktop ? 6 : 12;
  // Number of physical columns to render (1 on mobile, 1 on tablet, 2 on desktop)
  const gridCols = isDesktop ? 2 : isTablet ? 2 : 1;

  // Horizontal padding scales with width
  const padH = isSm ? 12 : isMd ? 16 : isLg ? 24 : 32;
  // Common gaps
  const gap = isSm ? 8 : isMd ? 10 : 12;

  // Max content width for centered desktop layouts
  const maxContentW = isDesktop ? 1100 : width;

  const bp: Breakpoint = isSm ? 'sm' : isMd ? 'md' : isLg ? 'lg' : 'xl';

  return {
    width, height, bp,
    isSm, isMd, isLg, isXl,
    isMobile, isTablet, isDesktop,
    cols12, gridCols,
    padH, gap,
    maxContentW,
  };
}

// Helper to compute card width % from cols (e.g. 2 cols → '48%', 1 col → '100%')
export function colWidth(cols: number, gap: number = 10): string {
  if (cols <= 1) return '100%';
  // approx: leaves room for gap between cards
  return cols === 2 ? '48%' : cols === 3 ? '31.5%' : `${(100 / cols) - 1.5}%`;
}
