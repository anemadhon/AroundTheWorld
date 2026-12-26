"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  api,
  DEFAULT_CHILD_ID,
  getActiveChildId,
  setActiveChildId,
} from "@/lib/api";
import { ChildProfileModal } from "@/components/ChildProfileModal";
import { StarsPassportModal } from "@/components/StarsPassportModal";
import { audioManager } from "@/lib/audio";
import type { AudioMode, ChildProfile, Gender } from "@/types/api";

interface ProfileContextValue {
  profile: ChildProfile;
  allProfiles: ChildProfile[];
  loading: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (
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
      >
    >
  ) => Promise<ChildProfile>;
  createAndSelectProfile: (input: {
    nickname: string;
    age_years: number;
    gender: Gender;
  }) => Promise<ChildProfile>;
  switchProfile: (childId: string) => Promise<ChildProfile>;
  deleteProfile: (childId: string) => Promise<void>;
  deleteAllProfiles: () => Promise<number>;
  cycleAudioMode: () => Promise<void>;
  profileModalOpen: boolean;
  openProfileModal: (onAfterSave?: (saved: ChildProfile) => void) => void;
  closeProfileModal: () => void;
  starsModalOpen: boolean;
  openStarsModal: () => void;
  closeStarsModal: () => void;
}

const FALLBACK_PROFILE: ChildProfile = {
  id: DEFAULT_CHILD_ID,
  nickname: "",
  avatar_id: "explorer_cat",
  age_years: 4,
  age_group: "3-4",
  gender: "unspecified",
  profile_completed: false,
  ui_locale: "id",
  audio_mode: "bilingual",
  show_coplay_numbers: true,
  daily_limit_minutes: 15,
  total_stars: 0,
  current_streak_days: 1,
  created_at: new Date().toISOString(),
};

const ProfileContext = createContext<ProfileContextValue>({
  profile: FALLBACK_PROFILE,
  allProfiles: [],
  loading: false,
  refreshProfile: async () => {},
  updateProfile: async () => FALLBACK_PROFILE,
  createAndSelectProfile: async () => FALLBACK_PROFILE,
  switchProfile: async () => FALLBACK_PROFILE,
  deleteProfile: async () => {},
  deleteAllProfiles: async () => 0,
  cycleAudioMode: async () => {},
  profileModalOpen: false,
  openProfileModal: () => {},
  closeProfileModal: () => {},
  starsModalOpen: false,
  openStarsModal: () => {},
  closeStarsModal: () => {},
});

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<ChildProfile>(FALLBACK_PROFILE);
  const [allProfiles, setAllProfiles] = useState<ChildProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [starsModalOpen, setStarsModalOpen] = useState(false);
  const afterSaveRef = useRef<((saved: ChildProfile) => void) | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const list = await api.listChildren();
      setAllProfiles(list);
      const activeId = getActiveChildId();
      const matched =
        list.find((c) => c.id === activeId) ||
        list.find((c) => c.id === DEFAULT_CHILD_ID) ||
        list[0];
      if (matched) {
        audioManager.setVoiceProfile(matched.gender, matched.age_years);
        setActiveChildId(matched.id);
        setProfile(matched);
      }
    } catch {
      // Keep fallback cleanly
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  // Keep Neural Teacher voice gender & pace synced with active child profile
  useEffect(() => {
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
  }, [profile.gender, profile.age_years]);

  const updateProfile = useCallback(
    async (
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
        >
      >
    ): Promise<ChildProfile> => {
      const id = getActiveChildId();
      const optimistic = { ...profile, ...patch };
      audioManager.setVoiceProfile(optimistic.gender, optimistic.age_years);
      setProfile(optimistic);
      try {
        const updated = await api.updateChild(patch, id);
        audioManager.setVoiceProfile(updated.gender, updated.age_years);
        setProfile(updated);
        setAllProfiles((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        return updated;
      } catch {
        return optimistic;
      }
    },
    [profile]
  );

  const createAndSelectProfile = useCallback(
    async (input: { nickname: string; age_years: number; gender: Gender }) => {
      const created = await api.createChild({
        nickname: input.nickname,
        age_years: input.age_years,
        gender: input.gender,
        ui_locale: profile.ui_locale,
        audio_mode: profile.audio_mode,
      });
      audioManager.setVoiceProfile(created.gender, created.age_years);
      setActiveChildId(created.id);
      setProfile(created);
      setAllProfiles((prev) => [...prev.filter((c) => c.id !== created.id), created]);
      return created;
    },
    [profile.ui_locale, profile.audio_mode]
  );

  const switchProfile = useCallback(async (childId: string): Promise<ChildProfile> => {
    setActiveChildId(childId);
    const chosen = await api.getChild(childId);
    audioManager.setVoiceProfile(chosen.gender, chosen.age_years);
    setProfile(chosen);
    setAllProfiles((prev) =>
      prev.some((c) => c.id === chosen.id)
        ? prev.map((c) => (c.id === chosen.id ? chosen : c))
        : [...prev, chosen]
    );
    return chosen;
  }, []);

  const deleteProfile = useCallback(
    async (childId: string): Promise<void> => {
      await api.deleteChild(childId);
      const list = await api.listChildren();
      setAllProfiles(list);

      const currentId = getActiveChildId();
      if (currentId === childId || !list.some((c) => c.id === currentId)) {
        const nextProfile =
          list.find((c) => c.profile_completed) ||
          list.find((c) => c.id === DEFAULT_CHILD_ID) ||
          list[0] ||
          FALLBACK_PROFILE;
        setActiveChildId(nextProfile.id);
        setProfile(nextProfile);
      }
    },
    []
  );

  const deleteAllProfiles = useCallback(async (): Promise<number> => {
    const res = await api.deleteAllChildren();
    const list = await api.listChildren();
    setAllProfiles(list);
    const guest =
      list.find((c) => c.id === DEFAULT_CHILD_ID) || list[0] || FALLBACK_PROFILE;
    setActiveChildId(guest.id);
    setProfile(guest);
    return res.deleted_children_count;
  }, []);

  const cycleAudioMode = useCallback(async () => {
    const order: AudioMode[] = ["bilingual", "id", "en"];
    const next = order[(order.indexOf(profile.audio_mode) + 1) % order.length];
    const nextLocale = next === "en" ? "en" : "id";
    await updateProfile({ audio_mode: next, ui_locale: nextLocale });
  }, [profile.audio_mode, updateProfile]);

  const openProfileModal = useCallback(
    (onAfterSave?: (saved: ChildProfile) => void) => {
      afterSaveRef.current = onAfterSave ?? null;
      setProfileModalOpen(true);
    },
    []
  );

  const closeProfileModal = useCallback(() => {
    afterSaveRef.current = null;
    setProfileModalOpen(false);
  }, []);

  const handleModalSaved = useCallback((saved: ChildProfile) => {
    const cb = afterSaveRef.current;
    afterSaveRef.current = null;
    setProfileModalOpen(false);
    cb?.(saved);
  }, []);

  const openStarsModal = useCallback(() => {
    audioManager.playSfx("pop");
    setStarsModalOpen(true);
  }, []);

  const closeStarsModal = useCallback(() => {
    setStarsModalOpen(false);
  }, []);

  return (
    <ProfileContext.Provider
      value={{
        profile,
        allProfiles,
        loading,
        refreshProfile,
        updateProfile,
        createAndSelectProfile,
        switchProfile,
        deleteProfile,
        deleteAllProfiles,
        cycleAudioMode,
        profileModalOpen,
        openProfileModal,
        closeProfileModal,
        starsModalOpen,
        openStarsModal,
        closeStarsModal,
      }}
    >
      {children}
      {profileModalOpen && (
        <ChildProfileModal
          onClose={closeProfileModal}
          onComplete={handleModalSaved}
        />
      )}
      {starsModalOpen && <StarsPassportModal onClose={closeStarsModal} />}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  return useContext(ProfileContext);
}
