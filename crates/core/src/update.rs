//! New-version check: the latest published release compared with the running app.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// A newer published release than the running app.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpdateInfo {
    /// Version running now, e.g. "1.13.2".
    pub current: String,
    /// Latest published version, e.g. "1.14.0".
    pub version: String,
    /// Release page with the notes and the installers.
    pub url: String,
    /// ISO 8601, when GitHub reports it.
    pub published_at: Option<String>,
    /// Release notes (Markdown).
    pub notes: String,
    /// The app can download and install this release itself: the release ships the signed updater
    /// packages (`latest.json`) and this install is one the updater can replace (macOS, Windows,
    /// Linux AppImage). Otherwise the UI only offers the download page.
    #[serde(default)]
    pub can_install: bool,
}

/// `1.2.3`, `v1.2.3` or `1.2.3-beta.1` → (1, 2, 3). Pre-release and build suffixes are ignored:
/// only published, non-pre-release versions are compared.
pub fn parse_version(s: &str) -> Option<(u64, u64, u64)> {
    let core = s.trim().trim_start_matches(['v', 'V']);
    let core = core.split(['-', '+']).next()?;
    let mut parts = core.split('.').map(|p| p.parse::<u64>().ok());
    let v = (parts.next()??, parts.next()??, parts.next()??);
    parts.next().is_none().then_some(v)
}

/// True when `latest` is a strictly newer version than `current`.
pub fn is_newer(latest: &str, current: &str) -> bool {
    matches!((parse_version(latest), parse_version(current)), (Some(l), Some(c)) if l > c)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_tags_and_versions() {
        assert_eq!(parse_version("v1.13.2"), Some((1, 13, 2)));
        assert_eq!(parse_version("1.14.0"), Some((1, 14, 0)));
        assert_eq!(parse_version("2.0.0-beta.1"), Some((2, 0, 0)));
        assert_eq!(parse_version("1.2"), None);
        assert_eq!(parse_version("1.2.3.4"), None);
        assert_eq!(parse_version("latest"), None);
    }

    #[test]
    fn compares_numerically() {
        assert!(is_newer("v1.14.0", "1.13.2"));
        assert!(is_newer("1.13.10", "1.13.9"), "not a string comparison");
        assert!(is_newer("2.0.0", "1.99.99"));
        assert!(!is_newer("v1.13.2", "1.13.2"));
        assert!(!is_newer("1.13.1", "1.13.2"));
        assert!(!is_newer("garbage", "1.13.2"));
    }
}
