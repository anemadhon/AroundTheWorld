"use client";

import React from "react";
import { useParams } from "next/navigation";
import { MemoryMatchEngine } from "@/components/MemoryMatchEngine";

export default function MemoryMatchPage() {
  const params = useParams<{ levelId: string }>();
  const continentSlug = params.levelId?.split("-lv-")[0] || "";
  const backHref = continentSlug ? `/tv/games/continent/${continentSlug}` : "/tv/games";
  return (
    <MemoryMatchEngine
      scope={{ type: "level", levelId: params.levelId }}
      backHref={backHref}
    />
  );
}
