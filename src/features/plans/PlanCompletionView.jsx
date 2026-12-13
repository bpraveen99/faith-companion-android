import React, { useState } from 'react';
import { Award, Check, Share2, Sparkles, Star, X } from 'lucide-react';
import { Share } from '@capacitor/share';
import {
  submitPlanFeedbackRemote,
  updatePlanArchiveRatingLocal,
} from './plansStorage';

const TAG_OPTIONS = ['Deeply Encouraging', 'Easy to Follow', 'Balanced Pace', 'Heartfelt Prayers'];

const PlanCompletionView = ({
  plan,
  dayNumber,
  completedCount,
  isPlanFinished,
  nextDayObj,
  plansState,
  onUpdateState,
  onBackToMyPlans,
  onExploreMorePlans,
}) => {
  const daysTotal = Number(plan.daysTotal || 1);
  const pct = Math.min(100, Math.round((completedCount / Math.max(1, daysTotal)) * 100));

  // 4B Plan Finished feedback state
  const existingRecord = plansState.completedArchive?.[plan.id];
  const [rating, setRating] = useState(existingRecord?.rating || 0);
  const [selectedTags, setSelectedTags] = useState(existingRecord?.tags || []);
  const [feedback, setFeedback] = useState(existingRecord?.feedback || '');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(Boolean(existingRecord?.rating));
  const [statusNotice, setStatusNotice] = useState('');

  const handleShare = async () => {
    try {
      await Share.share({
        title: isPlanFinished ? `Finished ${plan.title}` : `Day ${dayNumber} Completed`,
        text: isPlanFinished
          ? `Praise God! I just finished all ${daysTotal} days of "${plan.title}" in Faith Companion!`
          : `I completed Day ${dayNumber} of "${plan.title}" in Faith Companion!`,
        dialogTitle: 'Share Progress',
      });
    } catch {
      // Ignore cancel
    }
  };

  const handleSubmitFeedback = async () => {
    if (!rating) {
      setStatusNotice('Please tap a star rating first.');
      return;
    }
    setSubmitting(true);
    setStatusNotice('');
    try {
      await submitPlanFeedbackRemote({
        planId: plan.id,
        language: plan.language || 'en',
        rating,
        tags: selectedTags,
        feedback,
        daysTotal,
      });
      const next = updatePlanArchiveRatingLocal(plansState, plan.id, {
        rating,
        tags: selectedTags,
        feedback,
        feedbackSynced: true,
      });
      onUpdateState(next);
      setFeedbackSent(true);
      setStatusNotice('Thank you! Your feedback has been saved.');
    } catch {
      const next = updatePlanArchiveRatingLocal(plansState, plan.id, {
        rating,
        tags: selectedTags,
        feedback,
        feedbackSynced: false,
      });
      onUpdateState(next);
      setFeedbackSent(true);
      setStatusNotice('Saved on your device. Will sync when online.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="flex flex-col h-full w-full overflow-y-auto px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Top Close Button */}
      <div className="flex justify-end shrink-0">
        <button
          type="button"
          onClick={onBackToMyPlans}
          aria-label="Close"
          className="w-9 h-9 rounded-full border flex items-center justify-center transition active:scale-95"
          style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 flex flex-col justify-center max-w-md w-full mx-auto space-y-6 py-4">
        {/* Badge + Headline */}
        <div className="text-center space-y-2.5">
          <div
            className="w-20 h-20 mx-auto rounded-full flex items-center justify-center shadow-lg"
            style={{
              backgroundColor: isPlanFinished ? 'var(--plan-gold-soft)' : 'var(--plan-accent-soft)',
              color: isPlanFinished ? 'var(--plan-gold)' : 'var(--plan-accent)',
              border: `2px solid ${isPlanFinished ? 'var(--plan-gold)' : 'var(--plan-accent)'}`,
            }}
          >
            {isPlanFinished ? <Award size={36} /> : <Check size={36} strokeWidth={2.5} />}
          </div>

          <p
            className="text-[11px] font-bold uppercase tracking-widest"
            style={{ color: isPlanFinished ? 'var(--plan-gold)' : 'var(--plan-accent)' }}
          >
            {isPlanFinished ? '100% Plan Completed' : plan.title}
          </p>

          <h1
            className="text-3xl font-bold leading-tight"
            style={{ fontFamily: 'Georgia, Cambria, serif' }}
          >
            {isPlanFinished ? 'Well Done!' : `Day ${dayNumber} Completed!`}
          </h1>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
            {isPlanFinished
              ? `You walked through all ${daysTotal} days of "${plan.title}". May His Word continue to bear fruit in your life.`
              : 'Another meaningful day spent in God’s Word.'}
          </p>
        </div>

        {/* Progress Card */}
        <div
          className="rounded-2xl p-4 border space-y-2"
          style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Plan Progress</span>
            <span style={{ color: 'var(--plan-accent)' }}>
              {completedCount} of {daysTotal} · {pct}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--plan-track)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(4, pct)}%`,
                backgroundColor: isPlanFinished ? 'var(--plan-gold)' : 'var(--plan-accent)',
              }}
            />
          </div>
        </div>

        {/* 4A: Up Next Preview + Verse (NO rating/feedback nag!) */}
        {!isPlanFinished && (
          <>
            {nextDayObj && (
              <div
                className="rounded-2xl p-4 border space-y-1"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <span
                  className="text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                  style={{ color: 'var(--plan-accent)' }}
                >
                  <Sparkles size={11} /> Up Next · Day {nextDayObj.day}
                </span>
                <h3 className="text-sm font-bold">{nextDayObj.title}</h3>
                {Array.isArray(nextDayObj.passages) && nextDayObj.passages.length > 0 && (
                  <p className="text-xs" style={{ color: 'var(--plan-muted)' }}>
                    {nextDayObj.passages.map((p) => p.label).join(' · ')}
                  </p>
                )}
              </div>
            )}

            <blockquote className="text-center px-4 space-y-1">
              <p
                className="text-sm italic leading-relaxed"
                style={{ fontFamily: 'Georgia, Cambria, serif', color: 'var(--plan-text)' }}
              >
                &ldquo;Your word is a lamp to my feet and a light to my path.&rdquo;
              </p>
              <footer className="text-xs font-bold" style={{ color: 'var(--plan-accent)' }}>
                Psalm 119:105
              </footer>
            </blockquote>
          </>
        )}

        {/* 4B: Final Day Plan Rating & Feedback (ONLY shown on Plan Finish) */}
        {isPlanFinished && (
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
          >
            <div className="text-center">
              <p className="text-xs font-bold">How was this reading plan?</p>
              <p className="text-[11px]" style={{ color: 'var(--plan-muted)' }}>
                Your anonymous rating helps us craft better studies
              </p>
            </div>

            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => {
                    setRating(star);
                    setFeedbackSent(false);
                  }}
                  className="p-1 transition active:scale-90"
                  style={{ color: star <= rating ? 'var(--plan-gold)' : 'var(--plan-track)' }}
                >
                  <Star size={26} fill={star <= rating ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 justify-center">
              {TAG_OPTIONS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setFeedbackSent(false);
                      setSelectedTags((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                      );
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                    style={{
                      backgroundColor: active ? 'var(--plan-gold-soft)' : 'var(--plan-tint)',
                      borderColor: active ? 'var(--plan-gold)' : 'var(--plan-border)',
                      color: active ? 'var(--plan-gold)' : 'var(--plan-muted)',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              maxLength={500}
              value={feedback}
              onChange={(e) => {
                setFeedback(e.target.value);
                setFeedbackSent(false);
              }}
              placeholder="Optional note or prayer testimonial..."
              className="w-full rounded-xl p-2.5 text-xs border resize-none focus:outline-none"
              style={{
                backgroundColor: 'var(--plan-tint)',
                borderColor: 'var(--plan-border)',
                color: 'var(--plan-text)',
              }}
            />

            {statusNotice && (
              <p className="text-[11px] text-center font-semibold" style={{ color: 'var(--plan-accent)' }}>
                {statusNotice}
              </p>
            )}

            {!feedbackSent && (
              <button
                type="button"
                onClick={handleSubmitFeedback}
                disabled={submitting}
                className="w-full py-2.5 rounded-full text-xs font-bold transition active:scale-95 disabled:opacity-60"
                style={{ backgroundColor: 'var(--plan-gold)', color: '#1F1B12' }}
              >
                {submitting ? 'Submitting...' : 'Submit Rating'}
              </button>
            )}
          </div>
        )}

        {/* Primary & Share Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={isPlanFinished ? onExploreMorePlans : onBackToMyPlans}
            className="w-full h-12 rounded-full text-sm font-bold transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
          >
            {isPlanFinished ? 'Explore More Plans' : 'Back to My Plans'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="w-full h-11 rounded-full text-xs font-bold border inline-flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--plan-card)',
              borderColor: 'var(--plan-border)',
              color: 'var(--plan-text)',
            }}
          >
            <Share2 size={14} />
            <span>{isPlanFinished ? 'Share Achievement' : 'Share My Progress'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlanCompletionView;
