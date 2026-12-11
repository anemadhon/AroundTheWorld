use chrono::{DateTime, Utc};
use rand::seq::SliceRandom;
use std::collections::{HashMap, HashSet};

use crate::models::{
    AgeGroup, BilingualText, FlagProgress, FlagRecord, QuizOptionDto, QuizQuestionDto,
};

pub fn option_count_for(age_group: &AgeGroup, avg_mastery: f32) -> (usize, &'static str) {
    match age_group {
        AgeGroup::Age3To4 => {
            if avg_mastery < 1.0 {
                (2, "single_row")
            } else {
                (3, "single_row")
            }
        }
        AgeGroup::Age5To7 => {
            if avg_mastery < 1.5 {
                (3, "single_row")
            } else {
                (4, "grid_2x2")
            }
        }
    }
}

/// Visual contrast score: higher = easier to distinguish (fewer shared primary colors & different pattern).
fn visual_contrast_score(target: &FlagRecord, candidate: &FlagRecord) -> i32 {
    let target_colors: HashSet<&str> = target.primary_colors.iter().map(|s| s.as_str()).collect();
    let shared_colors = candidate
        .primary_colors
        .iter()
        .filter(|c| target_colors.contains(c.as_str()))
        .count() as i32;
    let pattern_bonus = if target.pattern != candidate.pattern { 3 } else { 0 };
    let similar_penalty = if target.similar_iso2.contains(&candidate.iso2) { -20 } else { 0 };
    10 - shared_colors * 3 + pattern_bonus + similar_penalty
}

pub fn build_questions(
    targets: &[FlagRecord],
    distractor_pool: &[FlagRecord],
    progress_map: &HashMap<String, FlagProgress>,
    age_group: &AgeGroup,
) -> (Vec<QuizQuestionDto>, String) {
    let mut rng = rand::rng();
    if targets.is_empty() {
        return (Vec::new(), "single_row".to_string());
    }

    let avg_mastery = {
        let sum: u32 = targets
            .iter()
            .map(|f| {
                progress_map
                    .get(&f.iso2)
                    .map(|p| u32::from(p.mastery_level))
                    .unwrap_or(0)
            })
            .sum();
        sum as f32 / targets.len() as f32
    };

    let (desired_options, _) = option_count_for(age_group, avg_mastery);
    // Cap option count by how many unique flags exist in the distractor pool
    let unique_pool_count = distractor_pool.len().max(targets.len());
    let num_options = desired_options.min(unique_pool_count).max(1);
    let layout_hint = if num_options >= 4 {
        "grid_2x2"
    } else {
        "single_row"
    };

    let mut shuffled_targets = targets.to_vec();
    shuffled_targets.shuffle(&mut rng);

    let mut questions = Vec::with_capacity(shuffled_targets.len());

    for (idx, target) in shuffled_targets.iter().enumerate() {
        let target_mastery = progress_map
            .get(&target.iso2)
            .map(|p| p.mastery_level)
            .unwrap_or(0);

        let allow_similar = matches!(age_group, AgeGroup::Age5To7) && target_mastery >= 3;

        let mut candidates: Vec<&FlagRecord> = distractor_pool
            .iter()
            .filter(|f| f.iso2 != target.iso2)
            .filter(|f| allow_similar || !target.similar_iso2.contains(&f.iso2))
            .collect();

        // If filtering similar flags leaves too few candidates in a small explored pool,
        // allow remaining distinct flags from the explored pool so we still fill num_options.
        if candidates.len() + 1 < num_options {
            let mut extra: Vec<&FlagRecord> = distractor_pool
                .iter()
                .filter(|f| {
                    f.iso2 != target.iso2 && !candidates.iter().any(|c| c.iso2 == f.iso2)
                })
                .collect();
            candidates.append(&mut extra);
        }

        // Sort candidates by high visual contrast for young kids; shuffle within top pool for variety
        candidates.sort_by_key(|c| -visual_contrast_score(target, c));
        let pool_len = candidates.len().min(18);
        let mut top_pool = candidates[..pool_len].to_vec();
        top_pool.shuffle(&mut rng);

        let mut chosen: Vec<&FlagRecord> = Vec::with_capacity(num_options);
        chosen.push(target);

        // If older child with high mastery, include 1 controlled confusable flag if available
        if allow_similar {
            if let Some(sim_iso) = target.similar_iso2.first() {
                if let Some(sim_flag) = distractor_pool.iter().find(|f| &f.iso2 == sim_iso) {
                    chosen.push(sim_flag);
                }
            }
        }

        for cand in top_pool {
            if chosen.len() >= num_options {
                break;
            }
            if !chosen.iter().any(|c| c.iso2 == cand.iso2) {
                chosen.push(cand);
            }
        }

        chosen.shuffle(&mut rng);

        let options = chosen
            .into_iter()
            .map(|f| QuizOptionDto {
                iso2: f.iso2.clone(),
                flag_svg_url: f.flag_svg_url.clone(),
                name: BilingualText {
                    id: f.name_id.clone(),
                    en: f.name_en.clone(),
                },
            })
            .collect();

        questions.push(QuizQuestionDto {
            question_index: idx,
            target_iso2: target.iso2.clone(),
            target_name: BilingualText {
                id: target.name_id.clone(),
                en: target.name_en.clone(),
            },
            mnemonic: BilingualText {
                id: target.mnemonic_id.clone(),
                en: target.mnemonic_en.clone(),
            },
            options,
        });
    }

    (questions, layout_hint.to_string())
}

/// Selects quiz targets from the child's explored pool (scaling smoothly as the child explores more flags:
/// up to 6 for age 3-4, up to 10 for age 5-7), prioritizing unmastered flags while mixing in mastered ones for variety.
pub fn select_smart_pool_targets(
    pool: &[FlagRecord],
    progress_map: &HashMap<String, FlagProgress>,
    age_group: &AgeGroup,
) -> Vec<FlagRecord> {
    let limit = match age_group {
        AgeGroup::Age3To4 => 6,
        AgeGroup::Age5To7 => 10,
    };

    let mut rng = rand::rng();
    let mut unmastered: Vec<FlagRecord> = Vec::new();
    let mut mastered: Vec<FlagRecord> = Vec::new();

    for f in pool {
        let m = progress_map
            .get(&f.iso2)
            .map(|p| p.mastery_level)
            .unwrap_or(0);
        if m >= 2 {
            mastered.push(f.clone());
        } else {
            unmastered.push(f.clone());
        }
    }

    unmastered.shuffle(&mut rng);
    mastered.shuffle(&mut rng);

    let mut selected = Vec::with_capacity(limit.min(pool.len()));
    for f in unmastered.into_iter().chain(mastered.into_iter()) {
        if selected.len() >= limit {
            break;
        }
        selected.push(f);
    }
    selected
}

/// Selects 5 (age 3-4) or 7 (age 5-7) flags for Pesawat Petualang (Daily Review).
pub fn select_daily_review_targets(
    all_flags: &[FlagRecord],
    progress_map: &HashMap<String, FlagProgress>,
    age_group: &AgeGroup,
    now: DateTime<Utc>,
) -> Vec<FlagRecord> {
    let count = match age_group {
        AgeGroup::Age3To4 => 5,
        AgeGroup::Age5To7 => 7,
    };

    let mut due: Vec<&FlagRecord> = all_flags
        .iter()
        .filter(|f| {
            progress_map
                .get(&f.iso2)
                .map(|p| p.mastery_level > 0 && p.next_review_at.map(|t| t <= now).unwrap_or(true))
                .unwrap_or(false)
        })
        .collect();

    due.sort_by_key(|f| {
        progress_map
            .get(&f.iso2)
            .map(|p| p.mastery_level)
            .unwrap_or(0)
    });

    let mut selected: Vec<FlagRecord> = due.into_iter().take(count - 1).cloned().collect();

    // Top up with familiar starter flags (difficulty_tier == 1) not yet selected
    for flag in all_flags.iter().filter(|f| f.difficulty_tier == 1) {
        if selected.len() >= count {
            break;
        }
        if !selected.iter().any(|s| s.iso2 == flag.iso2) {
            selected.push(flag.clone());
        }
    }

    selected
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::SeedDataset;

    #[test]
    fn distractors_never_include_similar_flags_for_age_3_to_4() {
        let raw = include_str!("../../seed/world_flags_195.json");
        let ds: SeedDataset = serde_json::from_str(raw).expect("valid seed json");
        let id_flag = ds.flags.iter().find(|f| f.iso2 == "ID").unwrap().clone();
        let (qs, layout) = build_questions(&[id_flag], &ds.flags, &HashMap::new(), &AgeGroup::Age3To4);
        assert_eq!(layout, "single_row");
        assert_eq!(qs.len(), 1);
        for opt in &qs[0].options {
            assert_ne!(opt.iso2, "MC");
            assert_ne!(opt.iso2, "PL");
        }
    }
}
