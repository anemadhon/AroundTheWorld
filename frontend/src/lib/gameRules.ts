import type { ChildProfile } from "@/types/api";

/**
 * Minimum explored countries per continent to unlock Quiz & Memory Match
 * (and recurring milestone interval for the Explorer Achievement popup):
 * - Age 3–4 (or age_group "3-4"): 2 countries
 * - Age 5:                        4 countries
 * - Age 6–7:                      6 countries
 */
export function getMinExploreForChild(
  profile: Pick<ChildProfile, "age_years" | "age_group">
): number {
  if (profile.age_group === "3-4" || profile.age_years <= 4) {
    return 2;
  }
  if (profile.age_years <= 5) {
    return 4;
  }
  return 6;
}
