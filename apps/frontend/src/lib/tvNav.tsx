"use client";

import React, { useCallback } from "react";
import {
  TvFocusableButton as SharedTvFocusableButton,
  useTvSpatialNavigation as useSharedTvSpatialNavigation,
} from "@edtech/client-kit/tv";
import { audioManager } from "./audio";

export function useTvSpatialNavigation(options?: {
  onBack?: () => void;
  onNumberKey?: (num: number) => void;
  enabled?: boolean;
}) {
  const onFocusMove = useCallback(() => {
    audioManager.playSfx("tick");
  }, []);

  useSharedTvSpatialNavigation({
    ...options,
    onFocusMove,
  });
}

interface TvButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  defaultFocus?: boolean;
  children: React.ReactNode;
}

export function TvFocusableButton({ children, ...rest }: TvButtonProps) {
  return (
    <SharedTvFocusableButton
      onPressSound={() => audioManager.playSfx("pop")}
      {...rest}
    >
      {children}
    </SharedTvFocusableButton>
  );
}
