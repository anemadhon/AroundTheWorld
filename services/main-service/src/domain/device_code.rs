use chrono::{DateTime, Duration, Utc};
use rand::Rng;

use crate::models::{DeviceCodeRecord, DeviceCodeStatus};

const SAFE_ALPHABET: &[u8] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";

pub fn generate_user_code() -> String {
    let mut rng = rand::rng();
    let mut chars = Vec::with_capacity(6);
    for _ in 0..6 {
        let idx = rng.random_range(0..SAFE_ALPHABET.len());
        chars.push(SAFE_ALPHABET[idx] as char);
    }
    format!(
        "{}{}{}{}-{}{}",
        chars[0], chars[1], chars[2], chars[3], chars[4], chars[5]
    )
}

pub fn create_device_code(device_name: String, now: DateTime<Utc>) -> DeviceCodeRecord {
    DeviceCodeRecord {
        device_code: format!("dc_{}", uuid::Uuid::now_v7().simple()),
        user_code: generate_user_code(),
        device_name,
        status: DeviceCodeStatus::Pending,
        approved_email: None,
        expires_at: now + Duration::minutes(10),
        created_at: now,
    }
}

pub fn normalize_user_code(input: &str) -> String {
    let cleaned: String = input
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_uppercase())
        .collect();
    if cleaned.len() == 6 {
        format!("{}-{}", &cleaned[..4], &cleaned[4..])
    } else {
        cleaned
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn user_code_format_excludes_ambiguous_chars() {
        for _ in 0..50 {
            let code = generate_user_code();
            assert_eq!(code.len(), 7);
            assert_eq!(&code[4..5], "-");
            for forbidden in ['0', 'O', '1', 'I', 'L'] {
                assert!(!code.contains(forbidden));
            }
        }
    }

    #[test]
    fn normalizes_user_code_input() {
        assert_eq!(normalize_user_code("k7m4p2"), "K7M4-P2");
        assert_eq!(normalize_user_code(" K7M4-P2 "), "K7M4-P2");
    }
}
