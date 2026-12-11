"use client";

import React from "react";
import { QuizEngine } from "@/components/QuizEngine";

export default function DailyReviewPage() {
  return <QuizEngine mode="daily_review" backHref="/tv/world" />;
}
