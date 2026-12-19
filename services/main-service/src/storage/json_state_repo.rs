use crate::state::PersistedRuntime;
use crate::storage::state_repo::{RepoFuture, StateRepository};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

/// Local JSON file implementation of `StateRepository` with atomic temp-file rename writes
/// so crashes never leave a half-written `runtime_state.json`.
pub struct JsonFileStateRepository {
    path: PathBuf,
}

impl JsonFileStateRepository {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn path(&self) -> &PathBuf {
        &self.path
    }
}

impl StateRepository for JsonFileStateRepository {
    fn backend_name(&self) -> &'static str {
        "json-file"
    }

    fn is_ephemeral(&self) -> bool {
        self.path.starts_with(std::env::temp_dir())
    }

    fn load(&self) -> Result<PersistedRuntime, String> {
        if !self.path.exists() {
            return Ok(PersistedRuntime::default());
        }
        let content = fs::read_to_string(&self.path)
            .map_err(|err| format!("failed to read state file {:?}: {err}", self.path))?;
        serde_json::from_str::<PersistedRuntime>(&content)
            .map_err(|err| format!("failed to parse state JSON {:?}: {err}", self.path))
    }

    fn save<'a>(&'a self, snapshot: &'a PersistedRuntime) -> RepoFuture<'a, Result<(), String>> {
        let path = self.path.clone();
        let serialized = serde_json::to_string_pretty(snapshot)
            .map_err(|err| format!("failed to serialize runtime state: {err}"));

        Box::pin(async move {
            let json = serialized?;
            if let Some(parent) = path.parent() {
                if !parent.as_os_str().is_empty() {
                    tokio::fs::create_dir_all(parent)
                        .await
                        .map_err(|err| format!("failed to create state dir {:?}: {err}", parent))?;
                }
            }
            let tmp_name = format!(
                "{}.tmp.{}",
                path.file_name()
                    .and_then(|s| s.to_str())
                    .unwrap_or("runtime_state.json"),
                Uuid::now_v7().simple()
            );
            let tmp_path = path.with_file_name(tmp_name);
            tokio::fs::write(&tmp_path, json)
                .await
                .map_err(|err| format!("failed to write temp state {:?}: {err}", tmp_path))?;

            if let Err(err) = tokio::fs::rename(&tmp_path, &path).await {
                let _ = tokio::fs::remove_file(&tmp_path).await;
                return Err(format!("failed to atomically replace {:?}: {err}", path));
            }
            Ok(())
        })
    }
}
