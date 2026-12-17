import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev').replace(/\/+$/, '');

export const normalizeAssetKey = (key) =>
  String(key || '').replace(/^\/+/, '').replace(/^public\//, '');

export const buildAssetCandidates = (key, explicitUrl = '', preferLocal = false) => {
  const clean = normalizeAssetKey(key);
  const urls = [];
  if (preferLocal) {
    if (clean) urls.push(`/${clean}`);
    if (explicitUrl) urls.push(explicitUrl);
    if (R2_BASE && clean) urls.push(`${R2_BASE}/${clean}`);
  } else {
    if (explicitUrl) urls.push(explicitUrl);
    if (R2_BASE && clean) urls.push(`${R2_BASE}/${clean}`);
    if (clean) urls.push(`/${clean}`);
  }
  return Array.from(new Set(urls.filter(Boolean)));
};

export const formatBookSize = (bytes = 0) => {
  const num = Number(bytes) || 0;
  if (num <= 0) return 'Offline';
  const mb = num / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(num / 1024))} KB`;
};

const BookCover = ({
  book,
  useThumb = true,
  className = '',
  iconSize = 18,
  onResolvedSrc = null,
}) => {
  const key = useThumb ? book?.thumbKey || book?.coverKey : book?.coverKey || book?.thumbKey;
  const explicitUrl = useThumb ? book?.thumbUrl || book?.coverUrl : book?.coverUrl || book?.thumbUrl;
  const candidates = buildAssetCandidates(key, explicitUrl, Boolean(book?._fromLocal));
  const candidatesKey = candidates.join('|');
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [candidatesKey]);

  const activeSrc = candidates[idx];

  useEffect(() => {
    if (activeSrc && onResolvedSrc) onResolvedSrc(activeSrc);
  }, [activeSrc, onResolvedSrc]);

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={book?.title || 'Book cover'}
        loading="lazy"
        onError={() => setIdx((i) => i + 1)}
        className={`object-cover block ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex flex-col justify-between p-2.5 text-white ${className}`}
      style={{ background: 'linear-gradient(145deg, #2b3528, #191d1a)' }}
    >
      <BookOpen size={iconSize} style={{ color: '#ddb36a' }} />
      <span className="text-[10px] font-serif font-bold leading-tight line-clamp-3">
        {book?.title || 'Book'}
      </span>
    </div>
  );
};

export default BookCover;
