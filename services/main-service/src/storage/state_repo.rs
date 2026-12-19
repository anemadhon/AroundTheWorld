use crate::state::PersistedRuntime;
use std::future::Future;
use std::pin::Pin;

pub type RepoFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Repository abstraction for runtime user state (children, mastery progress, stamps,
/// explore milestones, and TV device pairing codes).
///
/// Swap `JsonFileStateRepository` for a `PostgresStateRepository` via `STORAGE_BACKEND`
/// without altering any HTTP route handler or domain service.
pub trait StateRepository: Send + Sync {
    fn backend_name(&self) -> &'static str;

    /// Returns `true` for temporary or in-memory test stores so side effects such as
    /// outbound pre-warm webhooks are suppressed automatically during automated tests.
    fn is_ephemeral(&self) -> bool;

    fn load(&self) -> Result<PersistedRuntime, String>;

    fn save<'a>(&'a self, snapshot: &'a PersistedRuntime) -> RepoFuture<'a, Result<(), String>>;
}
