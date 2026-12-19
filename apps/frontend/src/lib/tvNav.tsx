"use client";

import React, { useEffect } from "react";
import { audioManager } from "./audio";

/**
 * Deterministic Spatial Navigation for Android TV D-Pad Remote Control.
 * Finds all `[data-tv-item]` elements on screen and moves focus smoothly
 * in the arrow direction based on 2D geometry (center-to-center weighted distance).
 * Works seamlessly with Android TV KeyEvent (DPAD_UP/DOWN/LEFT/RIGHT/CENTER/BACK)
 * AND desktop keyboard testing (Arrow*, Enter, Escape, 1-4).
 */
export function useTvSpatialNavigation(options?: {
  onBack?: () => void;
  onNumberKey?: (num: number) => void;
  enabled?: boolean;
}) {
  const { onBack, onNumberKey, enabled = true } = options ?? {};

  useEffect(() => {
    if (!enabled) return;

    const getItems = (): HTMLElement[] =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-tv-item='true']")).filter(
        (el) => !el.hasAttribute("disabled") && el.offsetParent !== null
      );

    // Ensure an initial element has focus so TV remote never starts in a lost state
    const ensureFocus = () => {
      const items = getItems();
      if (items.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      if (!active || !items.includes(active)) {
        const preferred =
          items.find((el) => el.dataset.tvDefault === "true") || items[0];
        preferred.focus({ preventScroll: true });
      }
    };

    const timer = window.setTimeout(ensureFocus, 80);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow typing normally if focused inside an input on /pair companion page
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "Escape" || e.key === "Backspace" || e.key === "GoBack") {
        if (onBack) {
          e.preventDefault();
          audioManager.playSfx("tick");
          onBack();
        }
        return;
      }

      if (onNumberKey && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        onNumberKey(Number(e.key));
        return;
      }

      const dirMap: Record<string, "up" | "down" | "left" | "right"> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };

      const dir = dirMap[e.key];
      if (!dir) return;

      const items = getItems();
      if (items.length === 0) return;
      e.preventDefault();

      const current = document.activeElement as HTMLElement | null;
      if (!current || !items.includes(current)) {
        const target = items.find((el) => el.dataset.tvDefault === "true") || items[0];
        target.focus({ preventScroll: true });
        audioManager.playSfx("tick");
        return;
      }

      const curRect = current.getBoundingClientRect();
      const cx = curRect.left + curRect.width / 2;
      const cy = curRect.top + curRect.height / 2;

      let best: HTMLElement | null = null;
      let bestScore = Infinity;

      for (const cand of items) {
        if (cand === current) continue;
        const r = cand.getBoundingClientRect();
        const tx = r.left + r.width / 2;
        const ty = r.top + r.height / 2;
        const dx = tx - cx;
        const dy = ty - cy;

        const valid =
          (dir === "right" && dx > 12) ||
          (dir === "left" && dx < -12) ||
          (dir === "down" && dy > 12) ||
          (dir === "up" && dy < -12);

        if (!valid) continue;

        const primary = dir === "left" || dir === "right" ? Math.abs(dx) : Math.abs(dy);
        const secondary = dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx);
        const score = primary + secondary * 2.4;

        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }

      if (best) {
        best.focus({ preventScroll: true });
        best.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        audioManager.playSfx("tick");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, onBack, onNumberKey]);
}

interface TvButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  defaultFocus?: boolean;
  children: React.ReactNode;
}

export function TvFocusableButton({
  defaultFocus,
  className = "",
  onClick,
  children,
  ...rest
}: TvButtonProps) {
  return (
    <button
      type="button"
      data-tv-item="true"
      data-tv-default={defaultFocus ? "true" : undefined}
      onClick={(e) => {
        audioManager.playSfx("pop");
        onClick?.(e);
      }}
      className={`tv-focusable cursor-pointer ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
