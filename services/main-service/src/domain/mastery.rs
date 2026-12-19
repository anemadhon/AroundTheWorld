use chrono::{DateTime, Duration, Utc};

use crate::models::FlagProgress;

#[derive(Debug, Clone)]
pub struct MasteryOutcome {
    pub previous_mastery: u8,
    pub new_mastery: u8,
    pub stars_earned: u32,
    pub stamp_unlocked: bool,
    pub next_review_at: DateTime<Utc>,
}

/// Child-friendly adaptive Spaced Repetition update for ages 3-7.
/// Never drops mastery to 0 once introduced and always rewards effort with at least 1 star.
pub fn apply_attempt(
    progress: &mut FlagProgress,
    wrong_attempts_before_correct: u8,
    hint_used: bool,
    now: DateTime<Utc>,
) -> MasteryOutcome {
    let previous = progress.mastery_level;
    let was_stamped = progress.stamp_unlocked_at.is_some();

    let (new_mastery, stars_earned, review_delay) = if wrong_attempts_before_correct == 0 && !hint_used {
        // Answering correctly on first try in a quiz always reaches at least mastery 2 (unlocks passport stamp!)
        let next = if previous < 2 { 2 } else { (previous + 1).min(5) };
        progress.correct_count += 1;
        progress.consecutive_correct = progress.consecutive_correct.saturating_add(1);
        let delay = match next {
            1 => Duration::hours(12),
            2 => Duration::days(1),
            3 => Duration::days(3),
            4 => Duration::days(7),
            _ => Duration::days(14),
        };
        (next, 3, delay)
    } else if wrong_attempts_before_correct <= 1 {
        let next = if previous < 2 { 2 } else { previous };
        progress.correct_count += 1;
        progress.wrong_count += u32::from(wrong_attempts_before_correct);
        progress.consecutive_correct = 1;
        (next, 2, Duration::days(1))
    } else {
        let next = previous.saturating_sub(1).max(1);
        progress.wrong_count += u32::from(wrong_attempts_before_correct);
        progress.consecutive_correct = 0;
        (next, 1, Duration::hours(4))
    };

    progress.mastery_level = new_mastery;
    progress.last_practiced_at = Some(now);
    let next_review = now + review_delay;
    progress.next_review_at = Some(next_review);

    let stamp_unlocked = if !was_stamped && new_mastery >= 2 {
        progress.stamp_unlocked_at = Some(now);
        true
    } else {
        false
    };

    MasteryOutcome {
        previous_mastery: previous,
        new_mastery,
        stars_earned,
        stamp_unlocked,
        next_review_at: next_review,
    }
}

pub fn mark_explored(progress: &mut FlagProgress, now: DateTime<Utc>) {
    if progress.mastery_level == 0 {
        progress.mastery_level = 1;
        progress.next_review_at = Some(now + Duration::hours(12));
    }
    progress.last_practiced_at = Some(now);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clean_answer_promotes_mastery_and_unlocks_stamp_at_level_2() {
        let now = Utc::now();
        let mut p = FlagProgress::new("JP".into());
        mark_explored(&mut p, now);
        assert_eq!(p.mastery_level, 1);

        let res = apply_attempt(&mut p, 0, false, now);
        assert_eq!(res.previous_mastery, 1);
        assert_eq!(res.new_mastery, 2);
        assert_eq!(res.stars_earned, 3);
        assert!(res.stamp_unlocked);
        assert!(p.stamp_unlocked_at.is_some());
    }

    #[test]
    fn clean_answer_from_zero_unlocks_stamp_immediately() {
        let now = Utc::now();
        let mut p = FlagProgress::new("SG".into());
        assert_eq!(p.mastery_level, 0);

        let res = apply_attempt(&mut p, 0, false, now);
        assert_eq!(res.new_mastery, 2);
        assert_eq!(res.stars_earned, 3);
        assert!(res.stamp_unlocked);
        assert!(p.stamp_unlocked_at.is_some());
    }

    #[test]
    fn repeated_mistakes_never_drop_below_one_and_still_award_star() {
        let now = Utc::now();
        let mut p = FlagProgress::new("ID".into());
        p.mastery_level = 1;
        let res = apply_attempt(&mut p, 3, true, now);
        assert_eq!(res.new_mastery, 1);
        assert_eq!(res.stars_earned, 1);
        assert!(!res.stamp_unlocked);
    }
}
