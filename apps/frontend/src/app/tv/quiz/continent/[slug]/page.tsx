"use client";

import React from "react";
import { useParams } from "next/navigation";
import { QuizEngine } from "@/components/QuizEngine";

export default function ContinentQuizPage() {
  const params = useParams<{ slug: string }>();
  return (
    <QuizEngine
      mode="listen_pick"
      continentSlug={params.slug}
      backHref={`/tv/games/continent/${params.slug}`}
    />
  );
}
