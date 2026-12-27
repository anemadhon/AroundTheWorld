"use client";

import React from "react";
import { useParams } from "next/navigation";
import { QuizEngine } from "@/components/QuizEngine";

export default function LevelQuizPage() {
  const params = useParams<{ levelId: string }>();
  const continentSlug = params.levelId?.split("-lv-")[0] || "";
  return (
    <QuizEngine
      mode="listen_pick"
      levelId={params.levelId}
      backHref={continentSlug ? `/tv/games/continent/${continentSlug}` : "/tv/games"}
    />
  );
}
