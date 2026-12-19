use crate::models::{Continent, CurriculumLevel, FlagRecord, SeedDataset};
use sha2::{Digest, Sha256};
use std::sync::Arc;

/// Read-only repository abstraction for the 195-country curriculum catalog.
/// Currently backed by the embedded seed JSON; can be swapped to PostgreSQL without
/// touching API handlers or learning/quiz domain logic.
pub trait CatalogRepository: Send + Sync {
    fn backend_name(&self) -> &'static str;
    fn dataset(&self) -> Arc<SeedDataset>;
    fn etag(&self) -> &str;

    fn continents(&self) -> &[Continent];
    fn levels(&self) -> &[CurriculumLevel];
    fn flags(&self) -> &[FlagRecord];
    fn find_flag(&self, iso2: &str) -> Option<&FlagRecord>;
}

pub struct SeedCatalogRepository {
    dataset: Arc<SeedDataset>,
    etag: String,
}

impl SeedCatalogRepository {
    pub fn load_embedded() -> Self {
        let raw_seed = include_str!("../../seed/world_flags_195.json");
        let dataset: SeedDataset =
            serde_json::from_str(raw_seed).expect("embedded world_flags_195.json must be valid");

        let mut hasher = Sha256::new();
        hasher.update(raw_seed.as_bytes());
        let etag = format!("\"{:x}\"", hasher.finalize())[..18].to_string() + "\"";

        Self {
            dataset: Arc::new(dataset),
            etag,
        }
    }
}

impl CatalogRepository for SeedCatalogRepository {
    fn backend_name(&self) -> &'static str {
        "embedded-seed"
    }

    fn dataset(&self) -> Arc<SeedDataset> {
        Arc::clone(&self.dataset)
    }

    fn etag(&self) -> &str {
        &self.etag
    }

    fn continents(&self) -> &[Continent] {
        &self.dataset.continents
    }

    fn levels(&self) -> &[CurriculumLevel] {
        &self.dataset.levels
    }

    fn flags(&self) -> &[FlagRecord] {
        &self.dataset.flags
    }

    fn find_flag(&self, iso2: &str) -> Option<&FlagRecord> {
        self.dataset
            .flags
            .iter()
            .find(|f| f.iso2.eq_ignore_ascii_case(iso2))
    }
}
