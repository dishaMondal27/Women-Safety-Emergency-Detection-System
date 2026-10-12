"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface UseHoldToConfirmOptions {
  holdTimeMs?: number; // Default 3000ms (3 seconds)
  onConfirm: () => void;
}

export function useHoldToConfirm({
  holdTimeMs = 3000,
  onConfirm,
}: UseHoldToConfirmOptions) {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 1
  const startTimeRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const startHold = useCallback(() => {
    setIsHolding(true);
    startTimeRef.current = Date.now();

    const updateLoop = () => {
      if (!startTimeRef.current) return;
      const elapsed = Date.now() - startTimeRef.current;
      const currentProgress = Math.min(elapsed / holdTimeMs, 1);
      setProgress(currentProgress);

      if (currentProgress >= 1) {
        // Continuous 3-second hold satisfied!
        setIsHolding(false);
        setProgress(0);
        startTimeRef.current = null;
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
        onConfirm();
      } else {
        animationFrameRef.current = requestAnimationFrame(updateLoop);
      }
    };

    animationFrameRef.current = requestAnimationFrame(updateLoop);
  }, [holdTimeMs, onConfirm]);

  const cancelHold = useCallback(() => {
    setIsHolding(false);
    setProgress(0);
    startTimeRef.current = null;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    isHolding,
    progress,
    remainingSeconds: Math.max(0, Math.ceil((1 - progress) * (holdTimeMs / 1000))),
    handlers: {
      onMouseDown: startHold,
      onMouseUp: cancelHold,
      onMouseLeave: cancelHold,
      onTouchStart: startHold,
      onTouchEnd: cancelHold,
      onTouchCancel: cancelHold,
    },
  };
}
