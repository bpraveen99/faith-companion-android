import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  BookOpen,
  FastForward,
  ChevronRight,
  Bell,
} from 'lucide-react';

const PLANS_STORAGE_KEY = 'fc_reading_plans_v1';

export const READING_PLANS_CATALOG = [
  {
    id: 'prayer-30',
    title: '30 Days of Prayer',
    category: 'Prayer & Worship',
    daysTotal: 30,
    pace: '5 min / day',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #2563eb 100%)',
    desc: 'Learn to pray honestly with Jesus through Psalms, the Gospels, and the early church.',
    sampleDays: {
      1: {
        heading: 'Anchored in Peace',
        reflection: 'Exchange today’s anxious weight for Christ’s guarding peace through thankful prayer.',
        readings: [
          { id: 'p4', label: 'Philippians 4:4–9', jumpRef: 'PHP 4:6', sub: 'Peace that guards the heart' },
          { id: 'p23', label: 'Psalm 23:1–6', jumpRef: 'PSA 23:1', sub: 'The Lord is my shepherd' },
        ],
      },
    },
  },
  {
    id: 'bible-365',
    title: 'Bible in 365 Days',
    category: 'Whole Bible',
    daysTotal: 365,
    pace: '15 min / day',
    gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    desc: 'Read through the entire Old & New Testament steadily across one transformative year.',
    sampleDays: {
      1: {
        heading: 'In the Beginning & The Word Made Flesh',
        reflection: 'Notice how both Genesis and John begin with “In the beginning”.',
        readings: [
          { id: 'gen1', label: 'Genesis 1–2', jumpRef: 'GEN 1:1', sub: 'Creation' },
          { id: 'jhn1', label: 'John 1:1–18', jumpRef: 'JHN 1:1', sub: 'The Word became flesh' },
        ],
      },
    },
  },
  {
    id: 'nt-90',
    title: 'New Testament in 90 Days',
    category: 'Whole Bible',
    daysTotal: 90,
    pace: '12 min / day',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)',
    desc: 'Walk through the Gospels, Acts, Epistles, and Revelation in three focused months.',
    sampleDays: {
      1: {
        heading: 'Sermon on the Mount',
        reflection: 'Kingdom blessing turns the world’s values upside down.',
        readings: [
          { id: 'mat5', label: 'Matthew 5–7', jumpRef: 'MAT 5:1', sub: '3 chapters' },
        ],
      },
    },
  },
  {
    id: 'psalms-worship',
    title: 'Worship Through the Psalms',
    category: 'Prayer & Worship',
    daysTotal: 30,
    pace: '6 min / day',
    gradient: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
    desc: 'Thirty days of praise, thanksgiving, longing, and trust through selected Psalms.',
    sampleDays: {
      1: {
        heading: 'The Shepherd’s Song',
        reflection: 'Every song of worship begins by resting in who God is.',
        readings: [
          { id: 'ps23', label: 'Psalm 23', jumpRef: 'PSA 23:1', sub: 'Green pastures & still waters' },
        ],
      },
    },
  },
  {
    id: 'faith-daily',
    title: 'Faith in Daily Life',
    category: 'Daily Life',
    daysTotal: 14,
    pace: '5 min / day',
    gradient: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
    desc: 'Practical encouragement for patience, decisions, relationships, and trusting God.',
    sampleDays: {
      1: {
        heading: 'Guided Step by Step',
        reflection: 'Trusting the Lord with all your heart frees you from leaning on guesswork.',
        readings: [
          { id: 'pro3', label: 'Proverbs 3:1–8', jumpRef: 'PRO 3:5', sub: 'Trust and guidance' },
        ],
      },
    },
  },
  {
    id: 'christ-work',
    title: 'Following Christ at Work',
    category: 'Discipleship',
    daysTotal: 21,
    pace: '5 min / day',
    gradient: 'linear-gradient(135deg, #9333ea 0%, #db2777 100%)',
    desc: 'Serve with integrity, humility, and joy in every vocation and daily calling.',
    sampleDays: {
      1: {
        heading: 'Whatever You Do',
        reflection: 'Ordinary work offered to Jesus becomes daily worship.',
        readings: [
          { id: 'col3', label: 'Colossians 3:17–24', jumpRef: 'COL 3:23', sub: 'Working heartily for the Lord' },
        ],
      },
    },
  },
];

const getSavedPlansState = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PLANS_STORAGE_KEY));
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // default starter
  }
  const initial = {
    'prayer-30': { started: true, currentDay: 1, completedDays: [], checkedItems: {}, reminder: true },
  };
  localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(initial));
  return initial;
};

const getDayContent = (plan, dayNum) => {
  if (plan.sampleDays[dayNum]) return plan.sampleDays[dayNum];
  return {
    heading: `Day ${dayNum} — ${plan.title}`,
    reflection: `Take a quiet moment with God’s Word today as you continue Day ${dayNum} of ${plan.title}.`,
    readings: [
      { id: `${plan.id}-d${dayNum}-1`, label: 'Psalm 23', jumpRef: 'PSA 23:1', sub: 'Daily Scripture focus' },
      { id: `${plan.id}-d${dayNum}-2`, label: 'John 3:16', jumpRef: 'JHN 3:16', sub: 'Gospel reflection' },
    ],
  };
};

const ReadingPlansHub = ({ isOpen, onClose, onReadVerseInBible }) => {
  const [plansState, setPlansState] = useState(() => getSavedPlansState());
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [activeDay, setActiveDay] = useState(1);

  useEffect(() => {
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(plansState));
  }, [plansState]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (selectedPlanId) setSelectedPlanId(null);
      else onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, selectedPlanId, onClose]);

  if (!isOpen) return null;

  const selectedPlan = READING_PLANS_CATALOG.find((p) => p.id === selectedPlanId) || null;

  const openPlan = (plan) => {
    const st = plansState[plan.id];
    setActiveDay(st?.currentDay || 1);
    setSelectedPlanId(plan.id);
  };

  const toggleStartPlan = (planId) => {
    setPlansState((prev) => ({
      ...prev,
      [planId]: {
        started: true,
        currentDay: prev[planId]?.currentDay || 1,
        completedDays: prev[planId]?.completedDays || [],
        checkedItems: prev[planId]?.checkedItems || {},
        reminder: prev[planId]?.reminder ?? false,
      },
    }));
  };

  const toggleCheckItem = (planId, itemId) => {
    setPlansState((prev) => {
      const cur = prev[planId] || { started: true, currentDay: 1, completedDays: [], checkedItems: {} };
      const nextChecked = { ...cur.checkedItems, [itemId]: !cur.checkedItems?.[itemId] };
      return { ...prev, [planId]: { ...cur, started: true, checkedItems: nextChecked } };
    });
  };

  const completeDay = (plan, dayNum) => {
    setPlansState((prev) => {
      const cur = prev[plan.id] || { started: true, currentDay: dayNum, completedDays: [], checkedItems: {} };
      const doneSet = new Set(cur.completedDays || []);
      if (doneSet.has(dayNum)) doneSet.delete(dayNum);
      else doneSet.add(dayNum);
      const nextCurrent = Math.min(plan.daysTotal, Math.max(cur.currentDay || 1, dayNum + 1));
      return {
        ...prev,
        [plan.id]: {
          ...cur,
          started: true,
          completedDays: Array.from(doneSet),
          currentDay: doneSet.has(dayNum) ? nextCurrent : dayNum,
        },
      };
    });
  };

  const catchMeUp = (plan) => {
    setPlansState((prev) => {
      const cur = prev[plan.id] || { started: true, currentDay: 1, completedDays: [] };
      const newDay = Math.min(plan.daysTotal, activeDay + 1);
      setActiveDay(newDay);
      return { ...prev, [plan.id]: { ...cur, started: true, currentDay: newDay } };
    });
  };

  /* -------------------- PLAN DETAIL VIEW -------------------- */
  if (selectedPlan) {
    const st = plansState[selectedPlan.id] || {
      started: false,
      currentDay: 1,
      completedDays: [],
      checkedItems: {},
      reminder: false,
    };
    const dayObj = getDayContent(selectedPlan, activeDay);
    const isDayDone = (st.completedDays || []).includes(activeDay);
    const pct = Math.round(((st.completedDays || []).length / selectedPlan.daysTotal) * 100);
    const dayWindowStart = Math.max(1, activeDay - 2);
    const visibleDays = Array.from({ length: Math.min(7, selectedPlan.daysTotal) }, (_, i) =>
      Math.min(selectedPlan.daysTotal, dayWindowStart + i)
    ).filter((v, i, arr) => arr.indexOf(v) === i);

    return createPortal(
      <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
        <div
          className="px-5 pb-10 text-white shrink-0"
          style={{
            paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))',
            background: selectedPlan.gradient,
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() => setSelectedPlanId(null)}
              className="w-9 h-9 rounded-full bg-black/25 border border-white/20 flex items-center justify-center text-white"
            >
              <ArrowLeft size={17} />
            </button>
            <span className="text-[11px] font-bold uppercase tracking-wider bg-black/25 px-3 py-1 rounded-full">
              {selectedPlan.daysTotal} Days • {pct}% Done
            </span>
            <button
              type="button"
              onClick={() =>
                setPlansState((p) => ({
                  ...p,
                  [selectedPlan.id]: { ...st, started: true, reminder: !st.reminder },
                }))
              }
              className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                st.reminder ? 'bg-white text-slate-950 border-white' : 'bg-black/25 border-white/20 text-white'
              }`}
              title="Toggle Daily Reminder"
            >
              <Bell size={15} />
            </button>
          </div>

          <h1 className="text-xl font-extrabold text-white">{selectedPlan.title}</h1>
          <p className="text-xs text-white/80 mt-1">{selectedPlan.desc}</p>

          {/* Horizontal Day Strip */}
          <div className="flex gap-2 mt-4 overflow-x-auto no-scrollbar">
            {visibleDays.map((d) => {
              const done = (st.completedDays || []).includes(d);
              const isAct = activeDay === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setActiveDay(d)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold shrink-0 flex flex-col items-center transition ${
                    isAct
                      ? 'bg-white text-slate-950 shadow'
                      : done
                        ? 'bg-emerald-400/25 text-white border border-emerald-300/30'
                        : 'bg-black/25 text-white/80'
                  }`}
                >
                  <span>Day {d}</span>
                  {done && <span className="text-[9px] font-bold">✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 p-4 flex-1 overflow-y-auto space-y-4">
          {!st.started && (
            <button
              type="button"
              onClick={() => toggleStartPlan(selectedPlan.id)}
              className="w-full py-3 rounded-2xl fc-accent-bg text-xs font-extrabold shadow"
            >
              Start This Plan
            </button>
          )}

          <div className="fc-card rounded-3xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold uppercase tracking-wider text-accent-violet">
                Day {activeDay} Focus
              </span>
              <button
                type="button"
                onClick={() => catchMeUp(selectedPlan)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-text-muted hover:text-accent-violet"
              >
                <FastForward size={12} /> Catch Me Up
              </button>
            </div>
            <h2 className="text-base font-extrabold text-text-main">{dayObj.heading}</h2>
            <p className="text-xs text-text-muted leading-relaxed">{dayObj.reflection}</p>
          </div>

          {/* Checkable Scripture Passages */}
          <div className="space-y-2.5">
            {dayObj.readings.map((item) => {
              const checked = Boolean(st.checkedItems?.[item.id]);
              return (
                <div key={item.id} className="fc-card rounded-2xl p-3.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleCheckItem(selectedPlan.id, item.id)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition ${
                      checked ? 'bg-emerald-500 text-white' : 'fc-accent-soft text-accent-violet'
                    }`}
                  >
                    <Check size={14} />
                  </button>

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-bold text-text-main ${checked ? 'line-through opacity-60' : ''}`}>
                      {item.label}
                    </p>
                    <p className="text-[11px] text-text-muted">{item.sub}</p>
                  </div>

                  {onReadVerseInBible && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onReadVerseInBible(item.jumpRef);
                      }}
                      className="px-3 py-1.5 rounded-full fc-accent-soft text-accent-violet text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <BookOpen size={12} /> Read
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => completeDay(selectedPlan, activeDay)}
            className={`w-full py-3.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 transition ${
              isDayDone ? 'bg-emerald-500/15 text-emerald-600' : 'fc-accent-bg shadow-lg'
            }`}
          >
            <Check size={15} />
            {isDayDone ? `Day ${activeDay} Completed` : `Complete Day ${activeDay}`}
          </button>
        </div>
      </div>,
      document.body
    );
  }

  /* -------------------- ALL 6 PLANS LIST -------------------- */
  return createPortal(
    <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="fc-hero px-5 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-white">Bible Reading Plans</h1>
            <p className="text-xs text-white/75">6 structured daily journeys through Scripture</p>
          </div>
        </div>
      </div>

      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 p-4 flex-1 overflow-y-auto space-y-3">
        {READING_PLANS_CATALOG.map((plan) => {
          const st = plansState[plan.id];
          const doneCount = st?.completedDays?.length || 0;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => openPlan(plan)}
              className="w-full fc-card rounded-3xl p-4 text-left space-y-2.5 active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-extrabold text-white"
                  style={{ background: plan.gradient }}
                >
                  {plan.category}
                </span>
                <span className="text-[11px] font-bold text-text-muted">
                  {plan.daysTotal}d • {plan.pace}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-text-main truncate">{plan.title}</h2>
                  <p className="text-xs text-text-muted line-clamp-2 mt-0.5">{plan.desc}</p>
                </div>
                <ChevronRight size={17} className="text-text-muted shrink-0" />
              </div>

              {st?.started && (
                <div className="pt-1 flex items-center gap-2 text-[11px] font-bold text-accent-violet">
                  <CalendarDays size={12} />
                  <span>Day {st.currentDay} • {doneCount}/{plan.daysTotal} completed</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );
};

export default ReadingPlansHub;
