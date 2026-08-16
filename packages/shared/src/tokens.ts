/**
 * Learnly design tokens — the single source of truth for brand colors, shared by
 * the mobile app (constants/colors.ts re-exports this) and the future web app
 * (themed as CSS variables / Tailwind config from these exact values). Keep this
 * as the only place these hex values are written.
 */
export const tokens = {
  light: {
    text: '#10222A',
    tint: '#E86E4C',
    background: '#F5F7F4',
    foreground: '#10222A',
    card: '#FFFFFF',
    cardForeground: '#10222A',
    primary: '#E86E4C',
    primaryForeground: '#FFFFFF',
    secondary: '#E6ECE8',
    secondaryForeground: '#28434A',
    muted: '#EAF0EC',
    mutedForeground: '#6B7F82',
    accent: '#DDEBE2',
    accentForeground: '#31574D',
    destructive: '#C95852',
    destructiveForeground: '#FFFFFF',
    border: '#DCE5DF',
    input: '#D2DED7',
    navy: '#102B35',
    coralSoft: '#F9E2D9',
    sage: '#BBD3C7',
    success: '#3C8364',
    white: '#FFFFFF',
  },
  dark: {
    text: '#F5F7F4',
    tint: '#F07D5C',
    background: '#10222A',
    foreground: '#F5F7F4',
    card: '#17343D',
    cardForeground: '#F5F7F4',
    primary: '#F07D5C',
    primaryForeground: '#10222A',
    secondary: '#23434B',
    secondaryForeground: '#EAF0EC',
    muted: '#1D3A42',
    mutedForeground: '#A9BCB7',
    accent: '#274A4B',
    accentForeground: '#CFE5D8',
    destructive: '#E1786E',
    destructiveForeground: '#10222A',
    border: '#2A4A52',
    input: '#2E5057',
    navy: '#081B23',
    coralSoft: '#5B3934',
    sage: '#3A5E52',
    success: '#66B38E',
    white: '#FFFFFF',
  },
  radius: 18,
};

export default tokens;
