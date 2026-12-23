"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { FlagBuilderEngine } from "@/components/FlagBuilderEngine";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

export default function ContinentFlagBuilderPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug || "asia";
  const cName = CONTINENT_NAMES[slug] ?? { id: slug, en: slug };

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/tv/continent/${slug}`);
    }
  };

  return (
    <FlagBuilderEngine
      continentSlug={slug}
      titleId={`Susun Bendera • ${cName.id}`}
      titleEn={`Flag Builder • ${cName.en}`}
      onBack={handleBack}
    />
  );
}
