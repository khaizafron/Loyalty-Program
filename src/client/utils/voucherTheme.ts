/**
 * Deterministic premium voucher color identity.
 * The same voucher id always maps to the same rich "reward pass" theme so each
 * voucher keeps a stable, collectible visual identity across renders & sessions.
 *
 * Themes are deliberately deep and saturated (premium fintech / membership-pass
 * feel) rather than washed-out tints. Each theme layers a strong base gradient,
 * a radial light bloom, and a soft sheen for depth.
 */

export interface VoucherTheme {
  key: string;
  /** Layered full-card background (base gradient + bloom + sheen). */
  card: string;
  /** Decorative concentric-ring colour (RGBA, low alpha). */
  ring: string;
  /** Icon container gradient. */
  iconBg: string;
  /** Primary CTA button gradient + shadow. */
  button: string;
  buttonShadow: string;
  /** Subtle top-edge highlight line. */
  edge: string;
  /** Perforation / divider dash colour. */
  dash: string;
}

const BLOOM = (c: string) => `radial-gradient(120% 90% at 85% -10%, ${c} 0%, transparent 55%)`;
const SHEEN = `linear-gradient(115deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.02) 28%, transparent 45%)`;

const THEMES: VoucherTheme[] = [
  {
    key: 'emerald',
    card: `${BLOOM('rgba(52,211,153,0.55)')}, ${SHEEN}, linear-gradient(150deg, #0B3D2E 0%, #065F46 48%, #047857 100%)`,
    ring: 'rgba(110,231,183,0.28)',
    iconBg: 'linear-gradient(135deg,#34D399,#059669)',
    button: 'linear-gradient(135deg,#34D399,#059669)',
    buttonShadow: '0 6px 18px -4px rgba(16,185,129,0.55)',
    edge: 'linear-gradient(90deg, rgba(110,231,183,0.0), rgba(167,243,208,0.9), rgba(110,231,183,0.0))',
    dash: 'rgba(167,243,208,0.35)'
  },
  {
    key: 'sapphire',
    card: `${BLOOM('rgba(96,165,250,0.55)')}, ${SHEEN}, linear-gradient(150deg, #172554 0%, #1D4ED8 52%, #2563EB 100%)`,
    ring: 'rgba(147,197,253,0.28)',
    iconBg: 'linear-gradient(135deg,#60A5FA,#2563EB)',
    button: 'linear-gradient(135deg,#60A5FA,#2563EB)',
    buttonShadow: '0 6px 18px -4px rgba(59,130,246,0.55)',
    edge: 'linear-gradient(90deg, rgba(147,197,253,0.0), rgba(191,219,254,0.9), rgba(147,197,253,0.0))',
    dash: 'rgba(191,219,254,0.35)'
  },
  {
    key: 'violet',
    card: `${BLOOM('rgba(167,139,250,0.55)')}, ${SHEEN}, linear-gradient(150deg, #2E1065 0%, #6D28D9 52%, #7C3AED 100%)`,
    ring: 'rgba(196,181,253,0.28)',
    iconBg: 'linear-gradient(135deg,#A78BFA,#7C3AED)',
    button: 'linear-gradient(135deg,#A78BFA,#7C3AED)',
    buttonShadow: '0 6px 18px -4px rgba(139,92,246,0.55)',
    edge: 'linear-gradient(90deg, rgba(196,181,253,0.0), rgba(221,214,254,0.9), rgba(196,181,253,0.0))',
    dash: 'rgba(221,214,254,0.35)'
  },
  {
    key: 'amber',
    card: `${BLOOM('rgba(251,191,36,0.5)')}, ${SHEEN}, linear-gradient(150deg, #451A03 0%, #B45309 52%, #D97706 100%)`,
    ring: 'rgba(252,211,77,0.26)',
    iconBg: 'linear-gradient(135deg,#FBBF24,#D97706)',
    button: 'linear-gradient(135deg,#FBBF24,#D97706)',
    buttonShadow: '0 6px 18px -4px rgba(245,158,11,0.55)',
    edge: 'linear-gradient(90deg, rgba(252,211,77,0.0), rgba(253,230,138,0.9), rgba(252,211,77,0.0))',
    dash: 'rgba(253,230,138,0.35)'
  },
  {
    key: 'rose',
    card: `${BLOOM('rgba(251,113,133,0.5)')}, ${SHEEN}, linear-gradient(150deg, #4C0519 0%, #BE123C 52%, #E11D48 100%)`,
    ring: 'rgba(253,164,175,0.26)',
    iconBg: 'linear-gradient(135deg,#FB7185,#E11D48)',
    button: 'linear-gradient(135deg,#FB7185,#E11D48)',
    buttonShadow: '0 6px 18px -4px rgba(244,63,94,0.55)',
    edge: 'linear-gradient(90deg, rgba(253,164,175,0.0), rgba(254,205,211,0.9), rgba(253,164,175,0.0))',
    dash: 'rgba(254,205,211,0.35)'
  }
];

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Get the stable theme for a voucher id. */
export function getVoucherTheme(voucherId: string): VoucherTheme {
  return THEMES[hashId(voucherId || 'voucher') % THEMES.length];
}
