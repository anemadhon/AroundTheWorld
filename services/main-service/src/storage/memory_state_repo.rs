use crate::state::PersistedRuntime;
use crate::storage::state_repo::{RepoFuture, StateRepository};
use std::sync::Mutex;

/// Ephemeral in-memory `StateRepository` ideal for unit tests and stateless CI runs.
pub struct InMemoryStateRepository {
    state: Mutex<PersistedRuntime>,
}

impl InMemoryStateRepository {
    pub fn new() -> Self {
        Self {
            state: Mutex::new(PersistedRuntime::default()),
        }
    }
}

impl Default for InMemoryStateRepository {
    fn default() -> Self {
        Self::new()
    }
}

impl StateRepository for InMemoryStateRepository {
    fn backend_name(&self) -> &'static str {
        "memory"
    }

    fn is_ephemeral(&self) -> bool {
        true
    }

    fn load(&self) -> Result<PersistedRuntime, String> {
        let guard = self
            .state
            .lock()
            .map_err(|_| "in-memory state lock poisoned".to_string())?;
        Ok(guard.clone())
    }

    fn save<'a>(&'a self, snapshot: &'a PersistedRuntime) -> RepoFuture<'a, Result<(), String>> {
        let result = match self.state.lock() {
            Ok(mut guard) => {
                *guard = snapshot.clone();
                Ok(())
            }
            Err(_) => Err("in-memory state lock poisoned".to_string()),
        };
        Box::pin(async move { result })
    }
}
