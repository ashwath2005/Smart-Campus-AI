import { useEffect, useRef, useState } from 'react';

// Only plain figures count up ("42", "1,204", "87.5%"); codes, names and "—" render as they are.
const NUMERIC = /^([\d,]+(?:\.\d+)?)(%?)$/;

function parse(value) {
  const match = NUMERIC.exec(String(value ?? '').trim());
  if (!match) return null;
  return {
    target: Number(match[1].replace(/,/g, '')),
    decimals: (match[1].split('.')[1] || '').length,
    grouped: match[1].includes(','),
    suffix: match[2],
  };
}

function format(n, { decimals, grouped, suffix }) {
  const text = grouped
    ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : n.toFixed(decimals);
  return text + suffix;
}

/** Counts up to `value` when it first appears, and from the old figure when it changes. */
export function AnimatedNumber({ value, duration = 900 }) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(0);

  useEffect(() => {
    const spec = parse(value);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!spec || reduced) {
      setDisplay(value);
      return undefined;
    }
    const from = previous.current;
    let frame;
    let start;
    const tick = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 4;
      // The last frame shows the exact source text, never a rounded copy.
      setDisplay(t < 1 ? format(from + (spec.target - from) * eased, spec) : value);
      if (t < 1) frame = requestAnimationFrame(tick);
      else previous.current = spec.target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <>{display}</>;
}

export default AnimatedNumber;
