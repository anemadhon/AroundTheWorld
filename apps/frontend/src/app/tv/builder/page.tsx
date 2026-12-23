"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FlagBuilderEngine } from "@/components/FlagBuilderEngine";

export default function WorldFlagBuilderPage() {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv");
    }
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
