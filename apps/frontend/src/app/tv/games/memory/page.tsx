"use client";

import React from "react";
import { MemoryMatchEngine } from "@/components/MemoryMatchEngine";

export default function WorldMemoryGamePage() {
  return <MemoryMatchEngine scope={{ type: "world" }} backHref="/tv/games" />;
}
