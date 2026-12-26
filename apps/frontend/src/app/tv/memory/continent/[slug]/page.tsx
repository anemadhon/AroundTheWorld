"use client";

import React from "react";
import { useParams } from "next/navigation";
import { MemoryMatchEngine } from "@/components/MemoryMatchEngine";

export default function ContinentMemoryMatchPage() {
  const params = useParams<{ slug: string }>();
  return (
    <MemoryMatchEngine
      scope={{ type: "continent", slug: params.slug }}
      backHref={`/tv/games/continent/${params.slug}`}
    />
  );
}
