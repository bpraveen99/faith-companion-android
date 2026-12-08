import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  HeartHandshake,
  Plus,
  Check,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  doc,
  updateDoc,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth, db } from '../../config/firebase';

const PRAYED_LOCAL_KEY = 'fc_prayed_ids_v1';

const FALLBACK_PRAYERS = [
  {
    id: 'sample-1',
    authorName: 'Church Choir Family',
    isAnonymous: false,
    category: 'Church',
    requestText: 'Praying for peace, unity, and spiritual revival in every Sunday gathering this month.',
    prayedCount: 24,
    status: 'approved',
  },
  {
    id: 'sample-2',
    authorName: 'Anonymous Believer',
    isAnonymous: true,
    category: 'Healing',
    requestText: 'Please uphold my mother in prayer as she recovers strength after surgery this week.',
    prayedCount: 18,
    status: 'approved',
  },
  {
    id: 'sample-3',
    authorName: 'Grace Youth',
    isAnonymous: false,
    category: 'Thanksgiving',
    requestText: 'Thanking God for providing safe travel and wisdom through exams!',
    prayedCount: 31,
    status: 'approved',
  },
];

const CATEGORIES = ['All', 'Healing', 'Family', 'Church', 'Thanksgiving', 'Guidance'];

/**
 * Community Prayer Wall MVP:
 * - Pre-moderated (`status == 'approved'`) Firestore feed with bundled starter fallback
 * - Anonymous/Guest viewing & "I Prayed" incrementing
 * - Posting requires Google Auth (`Option B`) and lands in `pending` until Admin approval
 */
const PrayerWallModal = ({ isOpen, onClose }) => {
  const [prayers, setPrayers] = useState(FALLBACK_PRAYERS);
  const [loading, setLoading] = useState(false);
  const [filterCat, setFilterCat] = useState('All');
  const [prayedMap, setPrayedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PRAYED_LOCAL_KEY)) || {};
    } catch {
      return {};
    }
  });

  const [showCompose, setShowCompose] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [category, setCategory] = useState('Family');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => auth.currentUser);
  const [statusNotice, setStatusNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setCurrentUser(u));
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const loadPrayers = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'prayer_requests'),
          where('status', '==', 'approved'),
          orderBy('createdAt', 'desc'),
          limit(40)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          setPrayers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }
      } catch {
        // Fallback starter prayers display cleanly offline or before index creation
      } finally {
        setLoading(false);
      }
    };
    loadPrayers();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (showCompose) setShowCompose(false);
      else onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, showCompose, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const res = await signInWithPopup(auth, provider);
      setCurrentUser(res.user);
      setStatusNotice('Signed in with Google');
      setTimeout(() => setStatusNotice(null), 2000);
    } catch (err) {
      setStatusNotice(err?.message || 'Google sign-in unavailable in this browser');
    }
  };

  const handleTogglePrayed = async (prayer) => {
    if (prayedMap[prayer.id]) return;
    const nextMap = { ...prayedMap, [prayer.id]: true };
    setPrayedMap(nextMap);
    localStorage.setItem(PRAYED_LOCAL_KEY, JSON.stringify(nextMap));

    setPrayers((prev) =>
      prev.map((p) => (p.id === prayer.id ? { ...p, prayedCount: (p.prayedCount || 0) + 1 } : p))
    );

    if (!prayer.id.startsWith('sample-')) {
      try {
        await updateDoc(doc(db, 'prayer_requests', prayer.id), {
          prayedCount: increment(1),
        });
      } catch {
        // Optimistic counter preserved cleanly
      }
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!requestText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'prayer_requests'), {
        authorUid: currentUser?.uid || 'guest',
        authorName: isAnonymous ? 'Anonymous Believer' : currentUser?.displayName || 'Believer',
        isAnonymous,
        category,
        requestText: requestText.trim(),
        prayedCount: 0,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setRequestText('');
      setShowCompose(false);
      setStatusNotice('Submitted for church admin moderation. Thank you!');
      setTimeout(() => setStatusNotice(null), 3500);
    } catch {
      setStatusNotice('Requires internet & Firestore rules permissions to post.');
    } finally {
      setSubmitting(false);
    }
  };

  const visiblePrayers =
    filterCat === 'All' ? prayers : prayers.filter((p) => p.category === filterCat);

  return (
    <div className="fixed inset-0 z-[1560] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="fc-hero px-5 pb-5 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
          >
            <ArrowLeft size={17} />
          </button>

          <button
            type="button"
            onClick={() => setShowCompose(true)}
            className="px-3.5 py-2 rounded-full bg-white text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow active:scale-95"
          >
            <Plus size={14} /> Share Request
          </button>
        </div>

        <div className="flex items-center gap-2">
          <HeartHandshake size={20} className="text-rose-300" />
          <h1 className="text-xl font-extrabold text-white">Church Prayer Wall</h1>
        </div>
        <p className="text-xs text-white/75 mt-0.5">
          Pre-moderated fellowship — tap “I Prayed” to lift one another up
        </p>
      </div>

      <div className="fc-canvas rounded-t-[26px] -mt-3 p-4 flex-1 overflow-y-auto space-y-4">
        {statusNotice && (
          <div className="fc-accent-bg rounded-2xl px-4 py-2.5 text-xs font-bold text-center">
            {statusNotice}
          </div>
        )}

        {/* Filter Chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                filterCat === cat ? 'fc-accent-bg' : 'fc-card text-text-muted'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading && <p className="text-xs text-center text-text-muted py-4">Syncing prayers...</p>}

        <div className="space-y-3">
          {visiblePrayers.map((p) => {
            const prayed = Boolean(prayedMap[p.id]);
            return (
              <div key={p.id} className="fc-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-text-main">
                    {p.isAnonymous ? 'Anonymous Believer' : p.authorName}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full fc-accent-soft text-accent-violet text-[10px] font-bold">
                    {p.category}
                  </span>
                </div>
                <p className="text-sm text-text-main leading-relaxed">{p.requestText}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-semibold text-text-muted">
                    {p.prayedCount || 0} people prayed
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTogglePrayed(p)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition ${
                      prayed ? 'bg-emerald-500/15 text-emerald-600' : 'fc-accent-soft text-accent-violet active:scale-95'
                    }`}
                  >
                    {prayed ? <Check size={13} /> : <HeartHandshake size={13} />}
                    <span>{prayed ? 'Prayed' : 'I Prayed'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compose Sheet (`Option B`: Google Sign-In required to submit) */}
      {showCompose && (
        <div className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end justify-center animate-fade-in">
          <div
            className="w-full max-w-md fc-solid rounded-t-[28px] p-5 space-y-4 shadow-2xl"
            style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-text-main">Share a Prayer Request</h3>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="w-8 h-8 rounded-full fc-card flex items-center justify-center text-text-main"
              >
                <X size={16} />
              </button>
            </div>

            {!currentUser ? (
              <div className="fc-card rounded-2xl p-4 space-y-3 text-center">
                <ShieldCheck size={28} className="mx-auto text-accent-violet" />
                <p className="text-sm font-bold text-text-main">Sign In to Post Prayer Requests</p>
                <p className="text-xs text-text-muted leading-relaxed">
                  Anyone can read &amp; tap “I Prayed” as Guest. To keep the Prayer Wall safe and spam-free, posting requires Google Sign-In.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full py-3 rounded-2xl fc-accent-bg text-xs font-extrabold"
                >
                  Continue with Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-emerald-600 font-bold">
                  <UserCheck size={14} /> Signed in as {currentUser.displayName || currentUser.email}
                </div>

                <div className="flex gap-1.5 flex-wrap">
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        category === c ? 'fc-accent-bg' : 'fc-card text-text-muted'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={4}
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  placeholder="Share how your church family can pray with you..."
                  className="w-full p-3.5 rounded-2xl bg-black/5 border border-[var(--surface-border)] text-sm text-text-main focus:outline-none resize-none"
                  required
                />

                <label className="flex items-center gap-2 text-xs font-bold text-text-main cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  Post anonymously (“Anonymous Believer”)
                </label>

                <p className="text-[11px] text-text-muted">
                  All submissions appear after review by church moderators.
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-2xl fc-accent-bg text-xs font-extrabold shadow"
                >
                  {submitting ? 'Submitting...' : 'Submit Prayer Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PrayerWallModal;
