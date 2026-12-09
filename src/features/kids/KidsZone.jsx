import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Lock,
  Unlock,
  BookOpen,
  Music,
  Star,
  Sparkles,
  Play,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../audio/store/AudioPlayerContext';

const KIDS_STORIES = [
  {
    id: 'noah-ark',
    title: 'Noah & the Rainbow Promise',
    age: 'Ages 4–8',
    duration: '3 min story',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #3b82f6 100%)',
    verse: 'Genesis 9:13 — “I have set my rainbow in the cloud.”',
    paragraphs: [
      'God asked Noah to build a huge wooden boat called an ark because a great rain was coming.',
      'Animals came two by two — gentle lambs, tall giraffes, tiny sparrows, and trumpets of elephants — and stepped safely inside.',
      'For forty days the raindrops danced upon the roof, yet God kept Noah, his family, and every creature cozy and safe.',
      'When the sun finally shone again, God painted a bright seven-color rainbow across the sky as His forever promise of love.',
    ],
  },
  {
    id: 'david-shepherd',
    title: 'Little David, the Brave Shepherd',
    age: 'Ages 5–10',
    duration: '4 min story',
    gradient: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
    verse: '1 Samuel 17:45 — “I come to thee in the name of the LORD.”',
    paragraphs: [
      'Before David was ever a king, he watched fluffy white sheep on sunny hills and played songs to God on his harp.',
      'When a giant named Goliath frightened the whole army, young David trusted God instead of heavy armor.',
      'With five smooth brook stones and big faith in his heart, God helped little David win a mighty victory.',
    ],
  },
  {
    id: 'jesus-children',
    title: 'Jesus Blesses Little Children',
    age: 'Ages 3–7',
    duration: '2 min story',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
    verse: 'Mark 10:14 — “Let the little children come to me.”',
    paragraphs: [
      'Families walked dusty roads bringing little boys and girls just to see Jesus smile.',
      'Jesus welcomed every child onto His lap, held their small hands, and blessed them warmly.',
      'He reminds us even today that children are super special in God’s Kingdom.',
    ],
  },
];

const KIDS_MEMORY_QUIZ = [
  {
    id: 'q1',
    ref: 'Psalm 23:1',
    before: 'The LORD is my',
    answer: 'shepherd',
    after: '; I shall not want.',
    choices: ['shepherd', 'mountain', 'castle'],
  },
  {
    id: 'q2',
    ref: '1 John 4:19',
    before: 'We love Him, because He',
    answer: 'first',
    after: 'loved us.',
    choices: ['sometimes', 'first', 'quickly'],
  },
  {
    id: 'q3',
    ref: 'Philippians 4:13',
    before: 'I can do all things through',
    answer: 'Christ',
    after: 'which strengtheneth me.',
    choices: ['wishing', 'Christ', 'sleeping'],
  },
];

/**
 * Kids Zone ("Little Lambs") inside Discover.
 * Includes Kid-Safe Parent Lock (hides BottomNav & blocks back button behind simple math gate),
 * Illustrated Bedtime Stories, Kids Audio Songs hook, and Kids Memory Verse Game.
 */
const KidsZone = ({ isOpen, onClose, kidSafeLocked, onSetKidSafeLocked }) => {
  const { catalog, playTrack } = useAudioPlayer();

  const [tab, setTab] = useState('hub'); // 'hub' | 'stories' | 'songs' | 'quiz'
  const [selectedStory, setSelectedStory] = useState(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [stars, setStars] = useState(() => Number(localStorage.getItem('fc_kids_stars') || 0));
  const [quizFeedback, setQuizFeedback] = useState(null);

  const [showParentGate, setShowParentGate] = useState(false);
  const [mathChallenge, setMathChallenge] = useState({ a: 8, b: 5 });
  const [mathAnswer, setMathAnswer] = useState('');
  const [gateError, setGateError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (selectedStory) {
        setSelectedStory(null);
        return;
      }
      if (tab !== 'hub') {
        setTab('hub');
        return;
      }
      if (kidSafeLocked) {
        openUnlockChallenge();
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, tab, selectedStory, kidSafeLocked, onClose]);

  const openUnlockChallenge = () => {
    const a = 4 + Math.floor(Math.random() * 6);
    const b = 3 + Math.floor(Math.random() * 6);
    setMathChallenge({ a, b });
    setMathAnswer('');
    setGateError(false);
    setShowParentGate(true);
  };

  const kidsTracks = useMemo(() => {
    const kidsTagged = (catalog.tracks || []).filter((t) =>
      (t.categoryIds || []).includes('kids')
    );
    return kidsTagged.length > 0 ? kidsTagged : (catalog.tracks || []).slice(0, 3);
  }, [catalog.tracks]);

  if (!isOpen) return null;

  const currentQuiz = KIDS_MEMORY_QUIZ[quizIdx % KIDS_MEMORY_QUIZ.length];

  const handleAnswer = (choice) => {
    if (choice === currentQuiz.answer) {
      const nextStars = stars + 1;
      setStars(nextStars);
      localStorage.setItem('fc_kids_stars', String(nextStars));
      setQuizFeedback('correct');
      setTimeout(() => {
        setQuizFeedback(null);
        setQuizIdx((i) => (i + 1) % KIDS_MEMORY_QUIZ.length);
      }, 1100);
    } else {
      setQuizFeedback('try_again');
      setTimeout(() => setQuizFeedback(null), 900);
    }
  };

  const handleVerifyParent = (e) => {
    e.preventDefault();
    if (Number(mathAnswer) === mathChallenge.a + mathChallenge.b) {
      setShowParentGate(false);
      onSetKidSafeLocked?.(false);
      onClose?.();
    } else {
      setGateError(true);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1560] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      {/* Header */}
      <div
        className="fc-hero px-5 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={() => {
              if (selectedStory) setSelectedStory(null);
              else if (tab !== 'hub') setTab('hub');
              else if (kidSafeLocked) openUnlockChallenge();
              else onClose?.();
            }}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
          >
            <ArrowLeft size={17} />
          </button>

          <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-extrabold inline-flex items-center gap-1">
            <Star size={12} className="fill-current" /> {stars} Stars
          </span>

          <button
            type="button"
            onClick={() => {
              if (kidSafeLocked) openUnlockChallenge();
              else onSetKidSafeLocked?.(true);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border ${
              kidSafeLocked
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-white/15 border-white/20 text-white'
            }`}
          >
            {kidSafeLocked ? <Lock size={12} /> : <Unlock size={12} />}
            <span>{kidSafeLocked ? 'Kid-Safe ON' : 'Lock Kid-Safe'}</span>
          </button>
        </div>

        <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
          <Sparkles size={18} className="text-amber-300" />
          Little Lambs — Kids Zone
        </h1>
        <p className="text-xs text-white/75 mt-0.5">
          {kidSafeLocked
            ? 'Kid-Safe Lock active — parent math answer needed to exit'
            : 'Bible bedtime stories, songs & memory stars'}
        </p>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 p-4 flex-1 overflow-y-auto space-y-4 pb-10">
        {selectedStory ? (
          <div className="space-y-4 animate-fade-in">
            <div
              className="rounded-3xl p-5 text-white space-y-2 shadow-lg"
              style={{ background: selectedStory.gradient }}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full">
                {selectedStory.age} • {selectedStory.duration}
              </span>
              <h2 className="text-xl font-extrabold">{selectedStory.title}</h2>
              <p className="text-xs text-white/90 italic">{selectedStory.verse}</p>
            </div>

            <div className="fc-card rounded-3xl p-5 space-y-4">
              {selectedStory.paragraphs.map((p, i) => (
                <p key={i} className="text-base font-serif text-text-main leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
          </div>
        ) : tab === 'stories' ? (
          <div className="space-y-3">
            {KIDS_STORIES.map((story) => (
              <button
                key={story.id}
                type="button"
                onClick={() => setSelectedStory(story)}
                className="w-full fc-card rounded-3xl p-4 text-left space-y-2 active:scale-[0.99]"
              >
                <span
                  className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                  style={{ background: story.gradient }}
                >
                  {story.age}
                </span>
                <h3 className="text-base font-extrabold text-text-main">{story.title}</h3>
                <p className="text-xs text-text-muted italic">{story.verse}</p>
              </button>
            ))}
          </div>
        ) : tab === 'songs' ? (
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-text-muted px-1">
              Gentle worship &amp; bedtime lullabies for kids
            </p>
            {kidsTracks.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => playTrack(tr, kidsTracks)}
                className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl fc-accent-bg flex items-center justify-center shrink-0">
                    <Music size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-main truncate">{tr.title}</p>
                    <p className="text-xs text-text-muted truncate">{tr.languageLabel || 'Worship'}</p>
                  </div>
                </div>
                <Play size={16} className="text-accent-violet shrink-0" />
              </button>
            ))}
          </div>
        ) : tab === 'quiz' ? (
          <div className="space-y-4">
            <div className="fc-card rounded-3xl p-5 space-y-4 text-center">
              <span className="text-xs font-extrabold uppercase tracking-wider text-accent-violet">
                {currentQuiz.ref}
              </span>
              <p className="text-lg font-serif font-bold text-text-main leading-relaxed">
                “{currentQuiz.before}{' '}
                <span className="px-3 py-0.5 rounded-xl fc-accent-soft text-accent-violet underline">
                  _____
                </span>{' '}
                {currentQuiz.after}”
              </p>

              <div className="grid grid-cols-1 gap-2.5 pt-2">
                {currentQuiz.choices.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => handleAnswer(ch)}
                    className="py-3 rounded-2xl fc-card font-extrabold text-sm text-text-main hover:ring-2 hover:ring-[var(--accent-violet)] active:scale-95"
                  >
                    {ch}
                  </button>
                ))}
              </div>

              {quizFeedback === 'correct' && (
                <div className="inline-flex items-center gap-1.5 text-emerald-500 font-extrabold text-sm">
                  <CheckCircle2 size={18} /> Awesome! +1 Star!
                </div>
              )}
              {quizFeedback === 'try_again' && (
                <p className="text-amber-500 font-bold text-xs">Good try! Pick another word.</p>
              )}
            </div>
          </div>
        ) : (
          /* Kids Hub Overview */
          <div className="space-y-3">
            <div
              onClick={() => {
                setSelectedStory(KIDS_STORIES[0]);
              }}
              className="rounded-3xl p-5 text-white space-y-2 shadow-lg cursor-pointer"
              style={{ background: KIDS_STORIES[0].gradient }}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full">
                Featured Bedtime Story
              </span>
              <h2 className="text-lg font-extrabold">{KIDS_STORIES[0].title}</h2>
              <p className="text-xs text-white/85">Tap to read together before bedtime →</p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('stories')}
                className="fc-card rounded-2xl p-4 flex items-center gap-3.5 text-left"
              >
                <div className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
                  <BookOpen size={20} />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-text-main">Illustrated Bible Stories</p>
                  <p className="text-xs text-text-muted">{KIDS_STORIES.length} read-along bedtime stories</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTab('songs')}
                className="fc-card rounded-2xl p-4 flex items-center gap-3.5 text-left"
              >
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                  <Music size={20} />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-text-main">Kids Songs &amp; Lullabies</p>
                  <p className="text-xs text-text-muted">Peaceful worship audio for little hearts</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTab('quiz')}
                className="fc-card rounded-2xl p-4 flex items-center gap-3.5 text-left"
              >
                <div className="w-11 h-11 rounded-2xl bg-purple-500/15 text-purple-600 flex items-center justify-center">
                  <Star size={20} />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-text-main">Kids Memory Verse Game</p>
                  <p className="text-xs text-text-muted">Collect stars by completing Bible verses</p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Parent Unlock Math Gate Modal */}
      {showParentGate && (
        <div className="fixed inset-0 z-[1800] bg-black/75 backdrop-blur-sm flex items-center justify-center p-5 animate-fade-in">
          <form
            onSubmit={handleVerifyParent}
            className="w-full max-w-xs fc-solid rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-text-main">Parent Check to Unlock</h3>
              <button
                type="button"
                onClick={() => setShowParentGate(false)}
                className="text-text-muted"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-text-muted">
              Solve to turn off Kid-Safe Mode and return to the main app:
            </p>
            <p className="text-2xl font-extrabold text-center text-accent-violet">
              {mathChallenge.a} + {mathChallenge.b} = ?
            </p>
            <input
              type="number"
              inputMode="numeric"
              value={mathAnswer}
              onChange={(e) => setMathAnswer(e.target.value)}
              placeholder="Enter answer..."
              className="w-full px-4 py-2.5 rounded-xl bg-black/5 border border-[var(--surface-border)] text-center text-base font-bold text-text-main focus:outline-none"
              autoFocus
            />
            {gateError && (
              <p className="text-xs text-rose-500 text-center font-bold">
                Incorrect answer — please try again
              </p>
            )}
            <button type="submit" className="w-full py-3 rounded-2xl fc-accent-bg text-xs font-extrabold">
              Unlock &amp; Exit Kids Zone
            </button>
          </form>
        </div>
      )}
    </div>,
    document.body
  );
};

export default KidsZone;
