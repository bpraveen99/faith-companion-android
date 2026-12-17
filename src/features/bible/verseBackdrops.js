/**
 * Curated scenic artwork and atmospheric gradient backdrops for
 * Home Verse of the Day and the YouVersion-style Verse Image Studio.
 */

export const SCENIC_BACKDROPS = [
  {
    id: 'scenic-sunrise',
    kind: 'image',
    label: 'Dawn Promise',
    imageUrl: '/assets/votd/sunrise.jpg',
    fallbackGradient: 'linear-gradient(155deg, #213d2e 0%, #3d4728 52%, #131c24 100%)',
    focalPosition: 'center 42%',
    brightness: 'bright',
    scrimGradient:
      'linear-gradient(180deg, rgba(14,26,20,0.42) 0%, rgba(18,32,25,0.58) 48%, rgba(11,22,17,0.86) 100%)',
    tintColor: 'rgba(24, 52, 39, 0.28)',
    heroInk: '#FFF9EE',
    goldAccent: '#F0CF8E',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-waters',
    kind: 'image',
    label: 'Still Waters',
    imageUrl: '/assets/votd/still_waters.jpg',
    fallbackGradient: 'linear-gradient(155deg, #0c4a6e 0%, #164053 52%, #0f1b24 100%)',
    focalPosition: 'center 50%',
    brightness: 'balanced',
    scrimGradient:
      'linear-gradient(180deg, rgba(10,22,28,0.34) 0%, rgba(12,28,32,0.50) 50%, rgba(9,20,22,0.82) 100%)',
    tintColor: 'rgba(20, 48, 42, 0.24)',
    heroInk: '#FFFFFF',
    goldAccent: '#E7C888',
    ctaBg: '#F8EFDB',
    ctaInk: '#1F362C',
  },
  {
    id: 'scenic-stars',
    kind: 'image',
    label: 'Night Grace',
    imageUrl: '/assets/votd/stars_grace.jpg',
    fallbackGradient: 'linear-gradient(155deg, #090d24 0%, #18233a 55%, #172722 100%)',
    focalPosition: 'center 35%',
    brightness: 'dark',
    scrimGradient:
      'linear-gradient(180deg, rgba(10,15,28,0.24) 0%, rgba(12,20,30,0.42) 52%, rgba(9,16,22,0.78) 100%)',
    tintColor: 'rgba(18, 38, 35, 0.22)',
    heroInk: '#FFFFFF',
    goldAccent: '#E2BF80',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-harvest',
    kind: 'image',
    label: 'Golden Field',
    imageUrl: '/assets/votd/wheat_harvest.jpg',
    fallbackGradient: 'linear-gradient(155deg, #3c3a16 0%, #4b4218 48%, #161d17 100%)',
    focalPosition: 'center 52%',
    brightness: 'bright',
    scrimGradient:
      'linear-gradient(180deg, rgba(18,26,18,0.46) 0%, rgba(20,30,22,0.62) 48%, rgba(12,20,15,0.88) 100%)',
    tintColor: 'rgba(25, 48, 35, 0.30)',
    heroInk: '#FFFDF7',
    goldAccent: '#F3D495',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-peaks',
    kind: 'image',
    label: 'Misty Peaks',
    imageUrl: '/assets/votd/misty_peaks.jpg',
    fallbackGradient: 'linear-gradient(155deg, #1b3b2d 0%, #154038 48%, #0f1c19 100%)',
    focalPosition: 'center 46%',
    brightness: 'balanced',
    scrimGradient:
      'linear-gradient(180deg, rgba(13,29,22,0.32) 0%, rgba(14,32,24,0.48) 50%, rgba(10,22,17,0.80) 100%)',
    tintColor: 'rgba(22, 50, 38, 0.24)',
    heroInk: '#FFFFFF',
    goldAccent: '#E2BF80',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-sanctuary',
    kind: 'image',
    label: 'Sanctuary',
    imageUrl: '/assets/votd/sanctuary_light.jpg',
    fallbackGradient: 'linear-gradient(155deg, #212b25 0%, #313b33 48%, #151c17 100%)',
    focalPosition: 'center 45%',
    brightness: 'balanced',
    scrimGradient:
      'linear-gradient(180deg, rgba(14,22,18,0.36) 0%, rgba(16,26,21,0.54) 50%, rgba(11,18,14,0.82) 100%)',
    tintColor: 'rgba(22, 44, 34, 0.25)',
    heroInk: '#FFF9EE',
    goldAccent: '#E6C687',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-calm-lake',
    kind: 'image',
    label: 'Calm Reflection',
    imageUrl: '/assets/votd/calm_lake.jpg',
    fallbackGradient: 'linear-gradient(155deg, #1b3650 0%, #24455d 50%, #101e2e 100%)',
    focalPosition: 'center 48%',
    brightness: 'bright',
    scrimGradient:
      'linear-gradient(180deg, rgba(11,24,38,0.52) 0%, rgba(13,29,44,0.66) 50%, rgba(8,18,28,0.88) 100%)',
    tintColor: 'rgba(18, 42, 62, 0.32)',
    heroInk: '#FFFFFF',
    goldAccent: '#F0CF8E',
    ctaBg: '#F8EFDB',
    ctaInk: '#1A3142',
  },
  {
    id: 'scenic-golden-valley',
    kind: 'image',
    label: 'Morning Valley',
    imageUrl: '/assets/votd/golden_valley.jpg',
    fallbackGradient: 'linear-gradient(155deg, #2e2415 0%, #3b2d18 50%, #141815 100%)',
    focalPosition: 'center 45%',
    brightness: 'balanced',
    scrimGradient:
      'linear-gradient(180deg, rgba(18,20,16,0.38) 0%, rgba(20,24,18,0.54) 50%, rgba(12,16,14,0.84) 100%)',
    tintColor: 'rgba(28, 34, 24, 0.22)',
    heroInk: '#FFF9EE',
    goldAccent: '#F3D495',
    ctaBg: '#F8EFDB',
    ctaInk: '#273D32',
  },
  {
    id: 'scenic-olive-grove',
    kind: 'image',
    label: 'Olive Grove',
    imageUrl: '/assets/votd/olive_grove.jpg',
    fallbackGradient: 'linear-gradient(155deg, #28301c 0%, #34361d 50%, #151a13 100%)',
    focalPosition: 'center 48%',
    brightness: 'balanced',
    scrimGradient:
      'linear-gradient(180deg, rgba(16,24,16,0.42) 0%, rgba(18,26,18,0.58) 50%, rgba(11,18,12,0.86) 100%)',
    tintColor: 'rgba(26, 40, 24, 0.24)',
    heroInk: '#FFF9EE',
    goldAccent: '#E7C888',
    ctaBg: '#F8EFDB',
    ctaInk: '#253827',
  },
  {
    id: 'scenic-alpine-stars',
    kind: 'image',
    label: 'Starlight Peaks',
    imageUrl: '/assets/votd/alpine_stars.jpg',
    fallbackGradient: 'linear-gradient(155deg, #070d1e 0%, #11203d 52%, #0a1222 100%)',
    focalPosition: 'center 40%',
    brightness: 'dark',
    scrimGradient:
      'linear-gradient(180deg, rgba(8,13,26,0.24) 0%, rgba(10,18,34,0.42) 52%, rgba(7,12,24,0.78) 100%)',
    tintColor: 'rgba(14, 28, 52, 0.20)',
    heroInk: '#FFFFFF',
    goldAccent: '#E6C687',
    ctaBg: '#F8EFDB',
    ctaInk: '#172940',
  },
];

export const GRADIENT_BACKDROPS = [
  {
    id: 'grad-twilight',
    kind: 'gradient',
    label: 'Twilight',
    gradient:
      'radial-gradient(circle at 85% 20%, rgba(245, 183, 49, 0.36), transparent 52%), linear-gradient(145deg, #16153c 0%, #2a1d54 60%, #12102a 100%)',
  },
  {
    id: 'grad-ember',
    kind: 'gradient',
    label: 'Warm Ember',
    gradient:
      'radial-gradient(circle at 18% 18%, rgba(251, 146, 60, 0.35), transparent 50%), linear-gradient(145deg, #450a0a 0%, #7c2d12 55%, #1c1917 100%)',
  },
  {
    id: 'grad-olive',
    kind: 'gradient',
    label: 'Olive Grove',
    gradient:
      'radial-gradient(circle at 80% 20%, rgba(52, 211, 153, 0.25), transparent 55%), linear-gradient(145deg, #022c22 0%, #065f46 55%, #0f172a 100%)',
  },
  {
    id: 'grad-ocean',
    kind: 'gradient',
    label: 'Ocean Deep',
    gradient:
      'radial-gradient(circle at 20% 80%, rgba(56, 189, 248, 0.3), transparent 55%), linear-gradient(145deg, #082f49 0%, #1e3a8a 55%, #0f172a 100%)',
  },
  {
    id: 'grad-parchment',
    kind: 'gradient',
    label: 'Parchment',
    gradient: 'linear-gradient(145deg, #fefce8 0%, #fef3c7 55%, #fde68a 100%)',
    isLight: true,
  },
  {
    id: 'grad-charcoal',
    kind: 'gradient',
    label: 'Midnight',
    gradient:
      'radial-gradient(circle at 50% 25%, rgba(168, 85, 247, 0.22), transparent 60%), linear-gradient(160deg, #09090b 0%, #18181b 100%)',
  },
];

export const ALL_BACKDROPS = [...SCENIC_BACKDROPS, ...GRADIENT_BACKDROPS];

/**
 * Picks today's default scenic backdrop deterministically by day-of-year.
 */
export const getDailyScenicBackdrop = (date = new Date()) => {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return SCENIC_BACKDROPS[Math.abs(dayOfYear) % SCENIC_BACKDROPS.length];
};
