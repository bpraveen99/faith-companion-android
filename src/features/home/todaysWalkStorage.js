/**
 * Persistent local storage for Today's Walk (Read -> Reflect -> Pray)
 * + Private local reflections, evergreen reflection prompts, and background-safe silent prayer timer.
 */

const WALK_PROGRESS_KEY = 'fc_todays_walk_progress_v1';
const WALK_REFLECTION_KEY = 'fc_todays_walk_reflections_v1';
const WALK_TIMER_KEY = 'fc_todays_walk_timer_v1';

export const REFLECTION_PROMPTS = [
  'What is one way you can live out this verse today?',
  'What does this passage invite you to consider?',
  'Is there anything you need to bring before God today?',
  'What can you thank God for after reading this verse?',
  'How does this verse encourage or challenge you right now?',
  'What would obedience to God’s Word look like for you today?',
  'How could you carry this verse into your conversations or decisions?',
  'What part of the passage would you like to remember?',
];

export const DEFAULT_PRAYER_PROMPT =
  'Talk to God about what you have read, and ask Him to guide your steps today.';

export const THEME_PROMPT_BANK = {
  peace_trust: {
    reflection: [
      'Where in your life do you most need God’s peace today?',
      'What worry or fear can you place into God’s hands after reading this verse?',
      'How does trusting God’s presence change how you face today?',
      'What would it look like to rest in God’s care rather than carry this alone?',
    ],
    prayer:
      'Bring any worries or restlessness to God, and ask Him to guard your heart with His peace today.',
  },
  wisdom_guidance: {
    reflection: [
      'What decision or situation in front of you needs God’s wisdom right now?',
      'How might this verse reshape the path or choices you take today?',
      'Where do you need to pause and seek God’s direction before acting?',
      'What truth from this passage helps you discern what matters most?',
    ],
    prayer:
      'Ask God for clear discernment and a humble heart to follow His guidance in your steps today.',
  },
  love_grace: {
    reflection: [
      'Who in your life could you show God’s love, patience, or kindness to today?',
      'How does remembering God’s grace toward you soften how you treat others?',
      'Is there anyone you need to forgive or extend compassion toward right now?',
      'What does this verse show you about the depth of God’s love?',
    ],
    prayer:
      'Thank God for His unfailing grace, and ask Him to help His love overflow through you to others today.',
  },
  strength_hope: {
    reflection: [
      'Where are you feeling weary, and how does this verse renew your hope?',
      'What situation requires steady endurance and trust in God’s strength today?',
      'How can you lean on God’s power instead of relying only on your own?',
      'What promise in this passage gives you courage to keep moving forward?',
    ],
    prayer:
      'Ask God to renew your strength, steady your heart, and fill you with quiet hope for what lies ahead.',
  },
  gratitude_praise: {
    reflection: [
      'What specific blessing or answered prayer can you thank God for today?',
      'How does this verse turn your focus toward God’s goodness right now?',
      'Even in a busy or ordinary day, what gives you a reason to praise Him?',
      'How can you carry a spirit of gratitude into your conversations today?',
    ],
    prayer:
      'Spend a moment praising God for who He is and thanking Him for His goodness in your life today.',
  },
  obedience_faith: {
    reflection: [
      'What is one clear step of faith or obedience this verse invites you to take today?',
      'Is there something God has been nudging you to act on in trust?',
      'What would walking faithfully with God look like in your normal routine today?',
      'How can you align your actions with God’s Word rather than your own habits?',
    ],
    prayer:
      'Ask God to strengthen your faith and give you a willing heart to walk in obedience to His Word today.',
  },
  general: {
    reflection: REFLECTION_PROMPTS,
    prayer: DEFAULT_PRAYER_PROMPT,
  },
};

const THEME_MATCH_RULES = [
  {
    id: 'peace_trust',
    strong: [
      /\bpeace\b/i,
      /\b(?:fear not|do not (?:be afraid|fear)|afraid)\b/i,
      /\banxious\b/i,
      /\banxiety\b/i,
      /\bworr(?:y|ies|ied)\b/i,
      /\brefuge\b/i,
      /\btrust\b/i,
    ],
    normal: [
      /\btroubled?\b/i,
      /\bcalm\b/i,
      /\brest\b/i,
      /\bshelter\b/i,
      /\bfortress\b/i,
      /\bcomfort\b/i,
      /\bstill\b/i,
      /\bshepherd\b/i,
      /\bcareth?\b/i,
    ],
    books: ['Ps'],
  },
  {
    id: 'wisdom_guidance',
    strong: [
      /\bwisdom\b/i,
      /\bwise\b/i,
      /\bunderstanding\b/i,
      /\bdiscern(?:ment)?\b/i,
      /\bcounsel\b/i,
      /\bguide(?:s|d)?\b/i,
    ],
    normal: [
      /\bknowledge\b/i,
      /\binstruction\b/i,
      /\bplans?\b/i,
      /\bpaths?\b/i,
      /\bsteps?\b/i,
      /\bdirect(?:s|ed)?\b/i,
      /\blamp\b/i,
      /\blight\b/i,
      /\bprudence\b/i,
    ],
    books: ['Prov', 'Jas', 'Eccl'],
  },
  {
    id: 'love_grace',
    strong: [
      /\bloves?(?:d|th)?\b/i,
      /\blovingkindness\b/i,
      /\bgrace\b/i,
      /\bmercy\b/i,
      /\bcompassion\b/i,
      /\bforgiv(?:e|es|en|ing|eness)\b/i,
    ],
    normal: [
      /\bkind(?:ness)?\b/i,
      /\bgentle(?:ness)?\b/i,
      /\bpatient\b/i,
      /\bpatience\b/i,
      /\bneighbor\b/i,
      /\bbrother\b/i,
      /\bheart\b/i,
      /\bunfailing\b/i,
    ],
    books: ['1John', '1Cor', 'Eph'],
  },
  {
    id: 'strength_hope',
    strong: [
      /\bstrength(?:en|ens|ened)?\b/i,
      /\bstrong\b/i,
      /\bcourage(?:ous)?\b/i,
      /\bhope\b/i,
      /\bweary\b/i,
      /\bendur(?:e|es|ing|ance)\b/i,
      /\bovercome\b/i,
    ],
    normal: [
      /\bweak(?:ness)?\b/i,
      /\bfaint\b/i,
      /\bpower\b/i,
      /\bmight(?:y)?\b/i,
      /\buphold\b/i,
      /\bpersevere\b/i,
      /\bsteadfast\b/i,
      /\brenew\b/i,
    ],
    books: ['Isa', 'Phil', '2Cor'],
  },
  {
    id: 'gratitude_praise',
    strong: [
      /\bthank(?:s|ful|fulness|sgiving)?\b/i,
      /\bprais(?:e|es|ed|ing)\b/i,
      /\brejoice\b/i,
      /\bworship\b/i,
      /\bbless the lord\b/i,
    ],
    normal: [
      /\bjoy(?:ful)?\b/i,
      /\bglad(?:ness)?\b/i,
      /\bglor(?:y|ify)\b/i,
      /\bsing\b/i,
      /\bgoodness\b/i,
      /\bforever\b/i,
    ],
    books: ['Ps', '1Thess'],
  },
  {
    id: 'obedience_faith',
    strong: [
      /\bfaith(?:ful|fulness)?\b/i,
      /\bbeliev(?:e|es|ed|eth)\b/i,
      /\bobey(?:s|ed)?\b/i,
      /\bobedience\b/i,
      /\bcommand(?:ment|ments)?\b/i,
    ],
    normal: [
      /\bwalk\b/i,
      /\bword\b/i,
      /\btruth\b/i,
      /\bseek\b/i,
      /\bfollow\b/i,
      /\brighteous(?:ness)?\b/i,
      /\bpray(?:er)?\b/i,
      /\bdoers?\b/i,
    ],
    books: ['Heb', 'Rom', 'Jas'],
  },
];

const parseBookPrefix = (canonicalId = '') => {
  const m = String(canonicalId || '').trim().match(/^([1-3]?[A-Za-z]+)/);
  return m ? m[1] : '';
};

export const detectVerseTheme = (verseText = '', canonicalId = '') => {
  const raw = String(verseText || '').trim();
  if (!raw || !/[a-z]{3,}/i.test(raw)) {
    return 'general';
  }
  // Avoid treating reverential "fear of the LORD" as anxiety/worry.
  const normalized = raw.replace(/\bfear of the lord\b/gi, 'reverence of the lord');
  const bookPrefix = parseBookPrefix(canonicalId);

  let bestId = 'general';
  let bestScore = 0;

  for (const rule of THEME_MATCH_RULES) {
    let textScore = 0;
    for (const rx of rule.strong) {
      if (rx.test(normalized)) textScore += 2;
    }
    for (const rx of rule.normal) {
      if (rx.test(normalized)) textScore += 1;
    }
    if (textScore === 0) continue;

    // Soft book hint acts strictly as a tie-breaker when text already matched.
    const bookBonus = bookPrefix && rule.books.includes(bookPrefix) ? 0.5 : 0;
    const total = textScore + bookBonus;
    if (total > bestScore) {
      bestScore = total;
      bestId = rule.id;
    }
  }

  return bestScore >= 2 ? bestId : 'general';
};

export const getDailyWalkPrompts = ({ dateKey = '', verseText = '', canonicalId = '' } = {}) => {
  const theme = detectVerseTheme(verseText, canonicalId);
  const bank = THEME_PROMPT_BANK[theme] || THEME_PROMPT_BANK.general;
  const pool = bank.reflection?.length ? bank.reflection : REFLECTION_PROMPTS;
  const promptIndex = getInitialPromptIndexForDate(dateKey, pool.length);
  return {
    theme,
    promptIndex,
    reflectionPrompt: pool[promptIndex] || REFLECTION_PROMPTS[0],
    prayerPrompt: bank.prayer || DEFAULT_PRAYER_PROMPT,
  };
};

const safeReadJson = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const getInitialPromptIndexForDate = (dateKey = '', poolLength = REFLECTION_PROMPTS.length) => {
  const len = Math.max(1, Number(poolLength) || REFLECTION_PROMPTS.length);
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  const dayNumber = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
  return ((dayNumber % len) + len) % len;
};

export const getAllWalkProgress = () => safeReadJson(WALK_PROGRESS_KEY);

export const getWalkProgress = (dateKey) => {
  if (!dateKey) return null;
  const all = getAllWalkProgress();
  return all[dateKey] || null;
};

/**
 * Classifies walk state strictly without conflating partial skips with full completion:
 * - 'not_started'
 * - 'in_progress' (opened or >=1 step acknowledged, not yet finished)
 * - 'finished'    (all 3 steps addressed, >=1 skipped)
 * - 'completed'   (all 3 steps explicitly completed)
 */
export const classifyWalkStatus = (entry) => {
  if (!entry) return 'not_started';
  const steps = entry.steps || {};
  const vals = [steps.read, steps.reflect, steps.pray];
  if (entry.completedAt || vals.every((v) => v === 'completed')) {
    return 'completed';
  }
  if (entry.finishedAt || vals.every((v) => v === 'completed' || v === 'skipped')) {
    return 'finished';
  }
  if (vals.some((v) => v === 'completed' || v === 'skipped')) {
    return 'in_progress';
  }
  return 'not_started';
};

export const updateWalkStep = (
  dateKey,
  { stepName, status, nextStep, promptIndex, prayerDurationSec } = {}
) => {
  if (!dateKey) return null;
  const all = getAllWalkProgress();
  const prev = all[dateKey] || {
    dateKey,
    currentStep: 'read',
    steps: { read: 'not_started', reflect: 'not_started', pray: 'not_started' },
    promptIndex: getInitialPromptIndexForDate(dateKey),
    prayerDurationSec: 180,
    finishedAt: null,
    completedAt: null,
    updatedAt: Date.now(),
  };

  const steps = { ...(prev.steps || { read: 'not_started', reflect: 'not_started', pray: 'not_started' }) };
  if (stepName && status) {
    steps[stepName] = status;
  }

  const allCompleted =
    steps.read === 'completed' && steps.reflect === 'completed' && steps.pray === 'completed';
  const allAddressed =
    (steps.read === 'completed' || steps.read === 'skipped') &&
    (steps.reflect === 'completed' || steps.reflect === 'skipped') &&
    (steps.pray === 'completed' || steps.pray === 'skipped');

  const now = Date.now();
  const next = {
    ...prev,
    dateKey,
    currentStep: nextStep || prev.currentStep || 'read',
    steps,
    promptIndex: promptIndex !== undefined ? promptIndex : prev.promptIndex,
    prayerDurationSec: prayerDurationSec !== undefined ? prayerDurationSec : prev.prayerDurationSec || 180,
    finishedAt: prev.finishedAt || (allAddressed ? now : null),
    completedAt: prev.completedAt || (allCompleted ? now : null),
    updatedAt: now,
  };

  all[dateKey] = next;
  try {
    localStorage.setItem(WALK_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
  return next;
};

/* ---------------- Private Local Journal Reflections ---------------- */

export const getPrivateReflection = (dateKey) => {
  if (!dateKey) return null;
  const all = safeReadJson(WALK_REFLECTION_KEY);
  return all[dateKey] || null;
};

export const savePrivateReflection = (dateKey, { text = '', promptText = '', verseRef = '' } = {}) => {
  if (!dateKey) return null;
  const all = safeReadJson(WALK_REFLECTION_KEY);
  const trimmed = String(text || '');
  if (!trimmed.trim()) {
    delete all[dateKey];
  } else {
    all[dateKey] = {
      dateKey,
      verseRef,
      promptText,
      text: trimmed,
      updatedAt: Date.now(),
    };
  }
  try {
    localStorage.setItem(WALK_REFLECTION_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return all[dateKey] || null;
};

/* ---------------- Background-Safe Silent Prayer Timer ---------------- */

export const readPrayerTimerState = (dateKey) => {
  const all = safeReadJson(WALK_TIMER_KEY);
  return (dateKey && all[dateKey]) || null;
};

export const savePrayerTimerState = (dateKey, state) => {
  if (!dateKey) return;
  const all = safeReadJson(WALK_TIMER_KEY);
  if (!state) {
    delete all[dateKey];
  } else {
    all[dateKey] = {
      durationSec: Number(state.durationSec) || 180,
      status: state.status || 'idle', // 'idle' | 'running' | 'paused' | 'done'
      deadlineMs: state.deadlineMs || null,
      remainingSec: state.remainingSec !== undefined ? Number(state.remainingSec) : 180,
      updatedAt: Date.now(),
    };
  }
  try {
    localStorage.setItem(WALK_TIMER_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
};

export const computeRemainingSeconds = (timerState, now = Date.now()) => {
  if (!timerState) return 180;
  if (timerState.status === 'done') return 0;
  if (timerState.status === 'running' && timerState.deadlineMs) {
    return Math.max(0, Math.ceil((timerState.deadlineMs - now) / 1000));
  }
  return Math.max(0, Number(timerState.remainingSec ?? timerState.durationSec ?? 180));
};
