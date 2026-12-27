"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FlagBuilderEngine } from "@/components/FlagBuilderEngine";

export default function WorldFlagBuilderPage() {
  const router = useRouter();

  const handleBack = () => {
    router.push("/tv/games");
  };

  return (
    <FlagBuilderEngine
      continentSlug={null}
      titleId="Susun Bendera Dunia"
      titleEn="World Flag Builder"
      onBack={handleBack}
    />
  );
}
