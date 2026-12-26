"use client";

import React from "react";
import { useParams } from "next/navigation";
import { InteractiveGamesHub } from "@/components/InteractiveGamesHub";

export default function ContinentInteractiveGamesPage() {
  const params = useParams<{ slug: string }>();
  return <InteractiveGamesHub continentSlug={params.slug} />;
}
