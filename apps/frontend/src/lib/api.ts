import type {
  AttemptResult,
  AudioMode,
  ChildProfile,
  ContinentSummary,
  DeviceCodeData,
  ExploreFlagResult,
  FlagDetail,
  Gender,
  LearningSession,
  LevelSummary,
  Locale,
  PassportResponse,
} from "@/types/api";

// Default to same-origin /api/v1 (proxied by Next.js rewrites to Rust backend)
// so Android TV & browsers never hit cross-port/CORS blocks.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1";

export const DEFAULT_CHILD_ID = "guest-default";
const STORAGE_KEY = "atw_active_child_id";

let currentChildId: string = DEFAULT_CHILD_ID;

export function getActiveChildId(): string {
  if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) currentChildId = saved;
  }
  return currentChildId;
}

export function setActiveChildId(childId: string) {
  currentChildId = childId;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, childId);
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) {
    const code = body?.error?.code || "API_ERROR";
    const msg = body?.error?.message || `HTTP ${res.status}`;
    const err = new Error(msg) as Error & { code?: string };
    err.code = code;
    throw err;
  }
  return body.data as T;
}

export const api = {
  listChildren(): Promise<ChildProfile[]> {
    return apiFetch("/children");
  },
  createChild(payload: {
    nickname: string;
    age_years: number;
    gender: Gender;
    ui_locale?: Locale;
    audio_mode?: AudioMode;
  }): Promise<ChildProfile> {
    return apiFetch("/children", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getChild(childId?: string): Promise<ChildProfile> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}`);
  },
  updateChild(
    patch: Partial<
      Pick<
        ChildProfile,
        | "nickname"
        | "age_years"
        | "age_group"
        | "gender"
        | "profile_completed"
        | "ui_locale"
        | "audio_mode"
        | "show_coplay_numbers"
        | "daily_limit_minutes"
      >
    >,
    childId?: string
  ): Promise<ChildProfile> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },
  getContinents(childId?: string): Promise<ContinentSummary[]> {
    const id = childId || getActiveChildId();
    return apiFetch(`/curriculum/continents?child_id=${id}`);
  },
  getContinentLevels(slug: string, childId?: string): Promise<LevelSummary[]> {
    const id = childId || getActiveChildId();
    return apiFetch(`/curriculum/continents/${slug}/levels?child_id=${id}`);
  },
  getFlagsByLevel(levelId: string, childId?: string): Promise<FlagDetail[]> {
    const id = childId || getActiveChildId();
    return apiFetch(`/flags?level_id=${encodeURIComponent(levelId)}&child_id=${id}`);
  },
  getFlagsByContinent(
    continentSlug: string,
    childId?: string
  ): Promise<FlagDetail[]> {
    const id = childId || getActiveChildId();
    return apiFetch(
      `/flags?continent=${encodeURIComponent(continentSlug)}&child_id=${id}`
    );
  },
  getExploredFlags(childId?: string): Promise<FlagDetail[]> {
    const id = childId || getActiveChildId();
    return apiFetch(`/flags?explored_only=true&child_id=${id}`);
  },
  getFlag(iso2: string, childId?: string): Promise<FlagDetail> {
    const id = childId || getActiveChildId();
    return apiFetch(`/flags/${encodeURIComponent(iso2)}?child_id=${id}`);
  },
  exploreFlag(iso2: string, childId?: string): Promise<ExploreFlagResult> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/explore/${iso2}`, { method: "POST" });
  },
  completeMemoryMatch(
    childId?: string
  ): Promise<{ stars_earned: number; total_stars: number }> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/memory-complete`, { method: "POST" });
  },
  completeFlagBuilder(
    builtIso2: string[],
    childId?: string
  ): Promise<{
    stars_earned: number;
    total_stars: number;
    built_count: number;
    newly_explored_count: number;
  }> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/builder-complete`, {
      method: "POST",
      body: JSON.stringify({ built_iso2: builtIso2 }),
    });
  },
  startSession(
    mode: "listen_pick" | "memory_match" | "daily_review",
    scope:
      | { type: "level"; level_id: string }
      | { type: "continent"; continent_slug: string }
      | { type: "world" }
      | { type: "daily_review" },
    childId?: string
  ): Promise<LearningSession> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/sessions`, {
      method: "POST",
      body: JSON.stringify({ mode, scope }),
    });
  },
  submitAttempt(
    sessionId: string,
    payload: {
      question_index: number;
      target_iso2: string;
      selected_iso2: string;
      wrong_attempts_before_correct: number;
      hint_used: boolean;
      response_time_ms: number;
    },
    childId?: string
  ): Promise<AttemptResult> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/sessions/${sessionId}/attempts`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  completeSession(sessionId: string, childId?: string) {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/sessions/${sessionId}/complete`, {
      method: "POST",
    });
  },
  getPassport(childId?: string): Promise<PassportResponse> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/passport`);
  },
  resetChildProgress(childId?: string): Promise<ChildProfile> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/reset`, { method: "POST" });
  },
  linkChildApp(childId?: string): Promise<ChildProfile> {
    const id = childId || getActiveChildId();
    return apiFetch(`/children/${id}/link-app`, { method: "POST" });
  },
  resetAllProgress(): Promise<{ reset_children_count: number }> {
    return apiFetch("/children/reset-all", { method: "POST" });
  },
  deleteChild(childId: string): Promise<{ deleted_child_id: string }> {
    return apiFetch(`/children/${childId}`, { method: "DELETE" });
  },
  deleteAllChildren(): Promise<{ deleted_children_count: number }> {
    return apiFetch("/children", { method: "DELETE" });
  },
  requestDeviceCode(deviceName = "Android TV 30-inch"): Promise<DeviceCodeData> {
    return apiFetch("/auth/device/code", {
      method: "POST",
      body: JSON.stringify({ device_name: deviceName }),
    });
  },
  approveDeviceCode(userCode: string, email?: string) {
    return apiFetch<{ approved: boolean; device_name: string }>(
      "/auth/device/approve",
      {
        method: "POST",
        body: JSON.stringify({ user_code: userCode, email }),
      }
    );
  },
  pollDeviceToken(deviceCode: string) {
    return apiFetch<{
      access_token: string;
      refresh_token: string;
      parent: { id: string; email: string };
    }>("/auth/device/token", {
      method: "POST",
      body: JSON.stringify({ device_code: deviceCode }),
    });
  },
};
