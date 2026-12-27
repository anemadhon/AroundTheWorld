"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FlagPuzzleEngine } from "@/components/FlagPuzzleEngine";

export default function WorldFlagPuzzlePage() {
  const router = useRouter();

  const handleBack = () => {
    router.push("/tv/games");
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
