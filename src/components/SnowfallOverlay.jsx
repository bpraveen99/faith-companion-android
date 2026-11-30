import React from 'react';

export const CHRISTMAS_THEME_IDS = [
    'bethlehem-night',
    'holly-pine',
    'silent-night',
    'manger-glow',
    'frost-berry',
];

const FLAKES = [
    { left: '4%', size: 4, duration: '11s', delay: '-2s', drift: '14px', opacity: 0.35 },
    { left: '11%', size: 3, duration: '14s', delay: '-6s', drift: '-12px', opacity: 0.25 },
    { left: '18%', size: 5, duration: '12s', delay: '-9s', drift: '18px', opacity: 0.32 },
    { left: '25%', size: 3, duration: '16s', delay: '-3s', drift: '-10px', opacity: 0.24 },
    { left: '32%', size: 4, duration: '10s', delay: '-7s', drift: '12px', opacity: 0.38 },
    { left: '39%', size: 6, duration: '13s', delay: '-1s', drift: '-16px', opacity: 0.28 },
    { left: '46%', size: 3, duration: '15s', delay: '-11s', drift: '10px', opacity: 0.25 },
    { left: '53%', size: 4, duration: '11.5s', delay: '-4s', drift: '-14px', opacity: 0.34 },
    { left: '60%', size: 5, duration: '14.5s', delay: '-8s', drift: '16px', opacity: 0.30 },
    { left: '67%', size: 3, duration: '12.5s', delay: '-5s', drift: '-12px', opacity: 0.22 },
    { left: '74%', size: 4, duration: '10.5s', delay: '-2.5s', drift: '14px', opacity: 0.36 },
    { left: '81%', size: 5, duration: '13.5s', delay: '-9.5s', drift: '-18px', opacity: 0.30 },
    { left: '88%', size: 3, duration: '15.5s', delay: '-6.5s', drift: '12px', opacity: 0.24 },
    { left: '94%', size: 4, duration: '11.8s', delay: '-1.5s', drift: '-10px', opacity: 0.34 },
];

/**
 * Lightweight, non-interactive snowfall overlay active on Christmas themes.
 */
const SnowfallOverlay = ({ contained = false }) => (
    <div
        aria-hidden="true"
        className={`${contained ? 'absolute' : 'fixed'} inset-0 overflow-hidden pointer-events-none z-[120]`}
    >
        {FLAKES.map((flake, idx) => (
            <span
                key={idx}
                className="snowflake"
                style={{
                    left: flake.left,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    animationDuration: flake.duration,
                    animationDelay: flake.delay,
                    '--snow-drift': flake.drift,
                    '--snow-opacity': flake.opacity,
                }}
            />
        ))}
    </div>
);

export default SnowfallOverlay;
