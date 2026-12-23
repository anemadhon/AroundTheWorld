"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FlagPuzzleEngine } from "@/components/FlagPuzzleEngine";

export default function WorldFlagPuzzlePage() {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv");
    }
  };

  return (
    <FlagPuzzleEngine
      continentSlug={null}
      titleId="Puzzle Bendera Dunia"
      titleEn="World Flag Puzzle"
      onBack={handleBack}
    />
  );
}
