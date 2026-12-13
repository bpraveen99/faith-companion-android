import React, { useEffect, useState } from 'react';

/**
 * Shared topic artwork renderer with automatic fallback:
 * remote R2 coverUrl -> bundled localCoverFallback (/assets/topics/<id>.jpg) -> accent gradient.
 */
const TopicCoverImage = ({
  coverUrl,
  localCoverFallback,
  accent = '#6d4aff',
  className = '',
  loading = 'lazy',
}) => {
  const [src, setSrc] = useState(coverUrl || localCoverFallback || '');

  useEffect(() => {
    setSrc(coverUrl || localCoverFallback || '');
  }, [coverUrl, localCoverFallback]);

  const handleError = () => {
    if (localCoverFallback && src !== localCoverFallback) {
      setSrc(localCoverFallback);
    } else {
      setSrc('');
    }
  };

  if (!src) {
    return (
      <div
        aria-hidden="true"
        className={className}
        style={{
          background: `linear-gradient(145deg, ${accent} 0%, #1c1736 100%)`,
        }}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading={loading}
      onError={handleError}
      className={className}
    />
  );
};

export default TopicCoverImage;
