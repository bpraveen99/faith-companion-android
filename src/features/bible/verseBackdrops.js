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
    fallbackGradient: 'linear-gradient(155deg, #431407 0%, #9a3412 52%, #1e1b4b 100%)',
  },
  {
    id: 'scenic-waters',
    kind: 'image',
    label: 'Still Waters',
    imageUrl: '/assets/votd/still_waters.jpg',
    fallbackGradient: 'linear-gradient(155deg, #0c4a6e 0%, #1e3a8a 52%, #111827 100%)',
  },
  {
    id: 'scenic-stars',
    kind: 'image',
    label: 'Night Grace',
    imageUrl: '/assets/votd/stars_grace.jpg',
    fallbackGradient: 'linear-gradient(155deg, #090d24 0%, #1e1b4b 55%, #312e81 100%)',
  },
  {
    id: 'scenic-harvest',
    kind: 'image',
    label: 'Golden Field',
    imageUrl: '/assets/votd/wheat_harvest.jpg',
    fallbackGradient: 'linear-gradient(155deg, #713f12 0%, #a16207 48%, #1c1917 100%)',
  },
  {
    id: 'scenic-peaks',
    kind: 'image',
    label: 'Misty Peaks',
    imageUrl: '/assets/votd/misty_peaks.jpg',
    fallbackGradient: 'linear-gradient(155deg, #064e3b 0%, #115e59 48%, #0f172a 100%)',
  },
  {
    id: 'scenic-sanctuary',
    kind: 'image',
    label: 'Sanctuary',
    imageUrl: '/assets/votd/sanctuary_light.jpg',
    fallbackGradient: 'linear-gradient(155deg, #292524 0%, #44403c 48%, #1c1917 100%)',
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
