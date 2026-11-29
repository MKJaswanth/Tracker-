"use client";

import * as React from "react";

interface AnimatedCounterProps {
  /** Value in paise (e.g. 100000 = ₹1,000) */
  valuePaise: number;
  duration?: number;
  className?: string;
  prefix?: string;
}

/**
 * Animated number counter with Indian numbering format (e.g., ₹1,45,200).
 * Smoothly animates number rolling between values on load and on month switch.
 */
export function AnimatedCounter({
  valuePaise,
  duration = 600,
  className = "",
  prefix = "₹",
}: AnimatedCounterProps) {
  const targetRupees = Math.round(valuePaise / 100);
  const [displayValue, setDisplayValue] = React.useState(targetRupees);
  const prevTargetRef = React.useRef(targetRupees);

  React.useEffect(() => {
    const startValue = prevTargetRef.current;
    const diff = targetRupees - startValue;
    if (diff === 0) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const timer = window.setTimeout(() => {
        setDisplayValue(targetRupees);
        prevTargetRef.current = targetRupees;
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let startTime: number | null = null;
    let animId: number;

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const easedProgress = easeOutCubic(progress);

      const current = Math.round(startValue + diff * easedProgress);
      setDisplayValue(current);

      if (progress < 1) {
        animId = requestAnimationFrame(step);
      } else {
        prevTargetRef.current = targetRupees;
      }
    };

    animId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animId);
      prevTargetRef.current = targetRupees;
    };
  }, [targetRupees, duration]);

  const isNegative = displayValue < 0;
  const absFormatted = Math.abs(displayValue).toLocaleString("en-IN");

  return (
    <span className={`tabular-nums ${className}`}>
      {isNegative ? `-${prefix}${absFormatted}` : `${prefix}${absFormatted}`}
    </span>
  );
}
