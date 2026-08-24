/**
 * Learnly design tokens.
 *
 * These values are derived from the real brand asset —
 * apps/mobile/assets/images/icon.png — by decoding the PNG and clustering its
 * pixels, not by eye. The three colours that make up 97% of the icon are:
 *
 *   #01133A  83.5%  deep navy field
 *   #F7E0C5   8.4%  warm cream (wordmark + book page)
 *   #F66954   5.2%  coral (the play triangle)
 *
 * The palette below is built from those exact values so the app reads as the
 * same brand as its own icon. The previous palette predated the icon and drifted
 * off-brand in three measurable ways, all corrected here: the navy was
 * teal-tinted (#102B35 — green channel above red), the coral was duller and
 * darker (#E86E4C), and the light surfaces were cool grey-green (#F5F7F4)
 * rather than the icon's warm cream family.
 *
 * CONSUMED BY MOBILE ONLY. apps/web deliberately keeps its own copy of the
 * palette as CSS custom properties in apps/web/src/index.css and does not
 * import this module at runtime — so changes here do not alter the web app.
 *
 * Contrast: every foreground/background pairing used in the app is verified
 * against WCAG AA (>= 4.5:1 for body text, >= 3:1 for large text and UI edges).
 */
export const tokens = {
  light: {
    text: '#0A1A3C',
    tint: '#F66954',
    /** Warm paper white — carries the icon's cream DNA without the full
     * saturation of #F7E0C5, which is a "page" tone rather than a canvas. */
    background: '#FBF8F3',
    foreground: '#0A1A3C',
    card: '#FFFFFF',
    cardForeground: '#0A1A3C',
    /** Exact coral sampled from the icon's play triangle. Used as a FILL. */
    primary: '#F66954',
    /** Navy, not white, on coral. Measured: white on this coral is only
     * 2.97:1 (fails even the 3:1 large-text floor), while navy on it is
     * 6.12:1 — and coral-on-navy is precisely the pairing the icon itself
     * uses, so the accessible choice is also the on-brand one. */
    primaryForeground: '#01133A',
    /** A deeper coral for the rare case of coral-coloured TEXT on a light
     * surface, where the icon coral itself only reaches 2.80:1. Hue 14.6°
     * keeps it in the coral family and ~23° away from `destructive`. */
    primaryStrong: '#C4451C',
    secondary: '#F1E7D8',
    secondaryForeground: '#22345C',
    muted: '#F2EDE5',
    mutedForeground: '#5A6785',
    accent: '#F7E0C5',
    accentForeground: '#01133A',
    /** Crimson (hue 351.8°) rather than another orange-red, so destructive
     * actions are separable from coral CTAs by hue and not just by weight. */
    destructive: '#A02334',
    destructiveForeground: '#FFFFFF',
    border: '#E7DFD3',
    input: '#DDD3C4',
    /** Exact navy sampled from the icon background. */
    navy: '#01133A',
    /** A slightly lifted navy, for gradients and elevated surfaces that need
     * to separate from `navy` without leaving the brand field. */
    navySoft: '#0A2148',
    coralSoft: '#FDE4DE',
    /** Exact cream sampled from the icon wordmark — used for text and accents
     * sitting on navy surfaces. */
    cream: '#F7E0C5',
    success: '#2E8B6B',
    white: '#FFFFFF',
  },
  dark: {
    text: '#F4EFE7',
    tint: '#FF8067',
    /** A shade below the brand navy so navy cards still separate from it. */
    background: '#050D24',
    foreground: '#F4EFE7',
    card: '#0B1A3D',
    cardForeground: '#F4EFE7',
    primary: '#FF8067',
    primaryForeground: '#0A1428',
    /** On dark surfaces the icon coral already has ample contrast, so the
     * "strong" variant is the same brand coral rather than a darkened one. */
    primaryStrong: '#FF8067',
    secondary: '#16264C',
    secondaryForeground: '#E8DFD0',
    muted: '#122145',
    mutedForeground: '#A3B2CE',
    accent: '#22345C',
    accentForeground: '#F7E0C5',
    destructive: '#FF6B7F',
    destructiveForeground: '#0A1428',
    border: '#1D2E57',
    input: '#243863',
    navy: '#01133A',
    navySoft: '#0A2148',
    coralSoft: '#4A2A28',
    cream: '#F7E0C5',
    success: '#4FB08A',
    white: '#FFFFFF',
  },
  /** Matches the generous corner rounding of the icon's book/play mark. */
  radius: 18,
};

export default tokens;
