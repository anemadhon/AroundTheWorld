"use client";

import React from "react";
import { QuizEngine } from "@/components/QuizEngine";

export default function WorldQuizGamePage() {
  return <QuizEngine mode="listen_pick" worldScope backHref="/tv/games" />;
}
