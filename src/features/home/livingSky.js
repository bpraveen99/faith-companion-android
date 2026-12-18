/**
 * Continuous 24-hour Living Sky color & celestial engine for Home's header.
 * Smoothly interpolates sky gradients, horizon glow, 3 mountain ridges,
 * and Sun/Moon/Stars positions across Sunrise -> Afternoon -> Sunset -> Night.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const hexToRgb = (hex) => {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = ([r, g, b]) =>
  `#${[r, g, b]
    .map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0'))
    .join('')}`;

const lerp = (a, b, t) => a + (b - a) * t;

const lerpHex = (hexA, hexB, t) => {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
};

const hexWithAlpha = (hex, alpha) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
};

const KEYFRAMES_DARK = [
  {
    hour: 0.0,
    topSky: '#101226',
    midSky: '#191D3A',
    lowSky: '#24284E',
    horizonGlow: '#818CF8',
    horizonAlpha: 0.12,
    ridgeFar: '#202444',
    ridgeMid: '#171A33',
    ridgeNear: '#101224',
    celestialCore: '#FEF3C7',
    celestialAura: '#FDE68A',
  },
  {
    hour: 5.0,
    topSky: '#161630',
    midSky: '#242042',
    lowSky: '#3E2B4A',
    horizonGlow: '#D97745',
    horizonAlpha: 0.24,
    ridgeFar: '#282242',
    ridgeMid: '#1D1934',
    ridgeNear: '#131226',
    celestialCore: '#FDE68A',
    celestialAura: '#FB923C',
  },
  {
    hour: 6.5,
    topSky: '#221F3B',
    midSky: '#43324D',
    lowSky: '#A86342',
    horizonGlow: '#FDBA74',
    horizonAlpha: 0.65,
    ridgeFar: '#362D4D',
    ridgeMid: '#24203B',
    ridgeNear: '#171528',
    celestialCore: '#FFF3C4',
    celestialAura: '#FDBA74',
  },
  {
    hour: 10.5,
    topSky: '#1A2B4C',
    midSky: '#2C4B76',
    lowSky: '#52729C',
    horizonGlow: '#FDE68A',
    horizonAlpha: 0.30,
    ridgeFar: '#2E4163',
    ridgeMid: '#212E48',
    ridgeNear: '#151B2E',
    celestialCore: '#FEF9C3',
    celestialAura: '#FDE047',
  },
  {
    hour: 15.0,
    topSky: '#162C4E',
    midSky: '#274D7A',
    lowSky: '#4A6FA5',
    horizonGlow: '#FEF08A',
    horizonAlpha: 0.42,
    ridgeFar: '#2F4368',
    ridgeMid: '#212E4A',
    ridgeNear: '#151B2E',
    celestialCore: '#FEF9C3',
    celestialAura: '#FDE047',
  },
  {
    hour: 18.45,
    topSky: '#231B3D',
    midSky: '#783B45',
    lowSky: '#C8693B',
    horizonGlow: '#FB923C',
    horizonAlpha: 0.64,
    ridgeFar: '#3B263B',
    ridgeMid: '#271C32',
    ridgeNear: '#171324',
    celestialCore: '#FDE68A',
    celestialAura: '#FB923C',
  },
  {
    hour: 20.3,
    topSky: '#161630',
    midSky: '#262144',
    lowSky: '#352B4D',
    horizonGlow: '#A78BFA',
    horizonAlpha: 0.18,
    ridgeFar: '#262344',
    ridgeMid: '#1B1A34',
    ridgeNear: '#121325',
    celestialCore: '#FEF3C7',
    celestialAura: '#FDE68A',
  },
  {
    hour: 22.25,
    topSky: '#101226',
    midSky: '#1B1F3E',
    lowSky: '#24284D',
    horizonGlow: '#818CF8',
    horizonAlpha: 0.12,
    ridgeFar: '#202444',
    ridgeMid: '#171A33',
    ridgeNear: '#101224',
    celestialCore: '#FEF3C7',
    celestialAura: '#FDE68A',
  },
];

const KEYFRAMES_LIGHT = [
  {
    hour: 0.0,
    topSky: '#CFC6F2',
    midSky: '#DCD6F6',
    lowSky: '#EAE6F7',
    horizonGlow: '#C4B5FD',
    horizonAlpha: 0.24,
    ridgeFar: '#B0ABD7',
    ridgeMid: '#C5C1E4',
    ridgeNear: '#DBD8F0',
    celestialCore: '#F59E0B',
    celestialAura: '#FDE047',
  },
  {
    hour: 5.0,
    topSky: '#D5CCF3',
    midSky: '#E4DAF3',
    lowSky: '#F3E0EA',
    horizonGlow: '#FDBA74',
    horizonAlpha: 0.28,
    ridgeFar: '#C0B1D6',
    ridgeMid: '#D0C4E2',
    ridgeNear: '#E2DAE9',
    celestialCore: '#F59E0B',
    celestialAura: '#FCD34D',
  },
  {
    hour: 6.5,
    topSky: '#DDD2F6',
    midSky: '#EADDF1',
    lowSky: '#F9D9B8',
    horizonGlow: '#FB923C',
    horizonAlpha: 0.36,
    ridgeFar: '#C8B0CC',
    ridgeMid: '#D8C2DC',
    ridgeNear: '#E7DAE9',
    celestialCore: '#F59E0B',
    celestialAura: '#FCD34D',
  },
  {
    hour: 10.5,
    topSky: '#D9D5F5',
    midSky: '#E4E9F8',
    lowSky: '#F2EEF2',
    horizonGlow: '#FDE047',
    horizonAlpha: 0.26,
    ridgeFar: '#BBB8DF',
    ridgeMid: '#CCC9E8',
    ridgeNear: '#E0DEF0',
    celestialCore: '#F59E0B',
    celestialAura: '#FDE047',
  },
  {
    hour: 15.2,
    topSky: '#D6D3F5',
    midSky: '#E2E8F8',
    lowSky: '#F3EEDB',
    horizonGlow: '#FBBF24',
    horizonAlpha: 0.30,
    ridgeFar: '#B4B4DC',
    ridgeMid: '#C8C8E8',
    ridgeNear: '#DEDDF0',
    celestialCore: '#F59E0B',
    celestialAura: '#FDE047',
  },
  {
    hour: 18.45,
    topSky: '#DBD0F4',
    midSky: '#EED8DC',
    lowSky: '#F9D5AC',
    horizonGlow: '#FB923C',
    horizonAlpha: 0.38,
    ridgeFar: '#C6ACC9',
    ridgeMid: '#D6BED8',
    ridgeNear: '#E7DAE9',
    celestialCore: '#F59E0B',
    celestialAura: '#FCD34D',
  },
  {
    hour: 20.3,
    topSky: '#D3CAF3',
    midSky: '#E0D9F5',
    lowSky: '#EDE8F7',
    horizonGlow: '#C4B5FD',
    horizonAlpha: 0.22,
    ridgeFar: '#B8B1DA',
    ridgeMid: '#CBC5E6',
    ridgeNear: '#DFDBF1',
    celestialCore: '#F59E0B',
    celestialAura: '#FDE047',
  },
  {
    hour: 22.25,
    topSky: '#CFC6F2',
    midSky: '#DCD6F6',
    lowSky: '#EAE6F7',
    horizonGlow: '#C4B5FD',
    horizonAlpha: 0.24,
    ridgeFar: '#B0ABD7',
    ridgeMid: '#C5C1E4',
    ridgeNear: '#DBD8F0',
    celestialCore: '#F59E0B',
    celestialAura: '#FDE047',
  },
];

const interpolateKeyframes = (frames, h24) => {
  let prev = frames[frames.length - 1];
  let next = frames[0];
  let span = 24 - prev.hour + next.hour;
  let dist = h24 >= prev.hour ? h24 - prev.hour : 24 - prev.hour + h24;

  for (let i = 0; i < frames.length - 1; i += 1) {
    if (h24 >= frames[i].hour && h24 <= frames[i + 1].hour) {
      prev = frames[i];
      next = frames[i + 1];
      span = next.hour - prev.hour;
      dist = h24 - prev.hour;
      break;
    }
  }

  const rawT = span > 0 ? clamp01(dist / span) : 0;
  // Smoothstep eases phase transitions organically
  const t = rawT * rawT * (3 - 2 * rawT);

  return {
    topSky: lerpHex(prev.topSky, next.topSky, t),
    midSky: lerpHex(prev.midSky, next.midSky, t),
    lowSky: lerpHex(prev.lowSky, next.lowSky, t),
    horizonGlow: lerpHex(prev.horizonGlow, next.horizonGlow, t),
    horizonAlpha: lerp(prev.horizonAlpha, next.horizonAlpha, t),
    ridgeFar: lerpHex(prev.ridgeFar, next.ridgeFar, t),
    ridgeMid: lerpHex(prev.ridgeMid, next.ridgeMid, t),
    ridgeNear: lerpHex(prev.ridgeNear, next.ridgeNear, t),
    celestialCore: lerpHex(prev.celestialCore, next.celestialCore, t),
    celestialAura: lerpHex(prev.celestialAura, next.celestialAura, t),
  };
};

export const getHomeTimeCopy = (now) => {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) {
    return {
      greeting: 'Good Morning',
      subtitle: 'His mercies are new every morning',
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      greeting: 'Good Afternoon',
      subtitle: 'Walk in peace today',
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      greeting: 'Good Evening',
      subtitle: 'Rest in His presence',
    };
  }
  return {
    greeting: 'Good Night',
    subtitle: 'Rest under His care',
  };
};

export const computeLivingSkyState = (now, { isLightMode = false, lowPowerMode = false } = {}) => {
  const h24 = now.getHours() + now.getMinutes() / 60;

  if (lowPowerMode) {
    return {
      topSky: '#0e0e14',
      skyBackground: 'linear-gradient(180deg, #0e0e14 0%, #14141d 100%)',
      ridgeFar: '#1a1a26',
      ridgeMid: '#151520',
      ridgeNear: '#101018',
      celestialCore: '#e2e8f0',
      celestialAura: '#94a3b8',
      horizonGlowColor: 'rgba(148, 163, 184, 0.08)',
      sunOpacity: 0,
      sunTransform: 'translate(290, 82)',
      sunElevation: 0,
      moonOpacity: h24 >= 18.8 || h24 < 5.8 ? 0.55 : 0,
      moonTransform: 'translate(278, 74)',
      starsOpacity: h24 >= 18.8 || h24 < 5.8 ? 0.45 : 0,
      glowX: 280,
      glowY: 82,
    };
  }

  const palette = interpolateKeyframes(isLightMode ? KEYFRAMES_LIGHT : KEYFRAMES_DARK, h24);
  const isDay = h24 >= 5.5 && h24 <= 19.0;

  let sunOpacity = 0;
  let sunX = 308;
  let sunY = 114;
  let sunElevation = 0;
  let moonOpacity = 0;
  let moonX = 278;
  let moonY = 74;
  let starsOpacity = 0;

  if (isDay) {
    const p = clamp01((h24 - 5.5) / 13.5);
    const arc = Math.sin(p * Math.PI);
    sunX = 308 - arc * 26;
    sunY = 116 - arc * 46;
    sunOpacity = clamp01(arc * 3.4);
    sunElevation = arc;
    if (h24 < 6.1) starsOpacity = clamp01((6.1 - h24) / 0.6) * 0.65;
    else if (h24 > 18.0) starsOpacity = clamp01((h24 - 18.0) / 1.0) * 0.72;
  } else {
    const wrapped = h24 < 5.5 ? h24 + 24 : h24;
    const np = clamp01((wrapped - 18.83) / 11.0);
    const arc = Math.sin(np * Math.PI);
    moonX = 264 + np * 36;
    moonY = 92 - arc * 30;
    moonOpacity = clamp01(arc * 3.0);
    starsOpacity = clamp01(0.58 + arc * 0.42);
  }

  const glowX = isDay ? sunX : moonX;
  const glowY = isDay ? Math.min(124, sunY + 4) : moonY;

  const leftGuard = isLightMode
    ? ''
    : 'radial-gradient(ellipse 62% 86% at 14% 28%, rgba(12, 13, 28, 0.28) 0%, transparent 72%), ';

  const horizonHighlight = `radial-gradient(circle at 74% 68%, ${hexWithAlpha(
    palette.horizonGlow,
    palette.horizonAlpha
  )} 0%, ${hexWithAlpha(palette.horizonGlow, palette.horizonAlpha * 0.34)} 34%, transparent 66%), `;

  const skyBackground = `${leftGuard}${horizonHighlight}linear-gradient(180deg, ${palette.topSky} 0%, ${palette.midSky} 54%, ${palette.lowSky} 100%)`;

  return {
    topSky: palette.topSky,
    skyBackground,
    ridgeFar: palette.ridgeFar,
    ridgeMid: palette.ridgeMid,
    ridgeNear: palette.ridgeNear,
    celestialCore: palette.celestialCore,
    celestialAura: palette.celestialAura,
    horizonGlowColor: hexWithAlpha(palette.horizonGlow, palette.horizonAlpha),
    sunOpacity: Number(sunOpacity.toFixed(2)),
    sunTransform: `translate(${sunX.toFixed(1)}, ${sunY.toFixed(1)})`,
    sunElevation: Number(sunElevation.toFixed(2)),
    moonOpacity: Number(moonOpacity.toFixed(2)),
    moonTransform: `translate(${moonX.toFixed(1)}, ${moonY.toFixed(1)})`,
    starsOpacity: Number(starsOpacity.toFixed(2)),
    glowX: Number(glowX.toFixed(1)),
    glowY: Number(glowY.toFixed(1)),
  };
};
