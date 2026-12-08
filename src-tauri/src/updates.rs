//! New-version check against the project's GitHub releases, and opening the project's pages in the
//! default browser. The check sends only the app version (User-Agent); it can be turned off in
//! Preferences.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use portfolio_core::update::{is_newer, UpdateInfo};
use serde::Deserialize;

pub const LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/jdcarvalho/urutau-ledger-defi/releases/latest";

/// Pages the app may open in the browser: the project's repository, download page (urutau.xyz, and
/// the GitHub Pages address it replaced) and license.
const ALLOWED_PREFIXES: [&str; 4] = [
    "https://github.com/jdcarvalho/urutau-ledger-defi",
    "https://urutau.xyz",
    "https://jdcarvalho.github.io/urutau-ledger-defi",
    "https://www.gnu.org/licenses/agpl-3.0.html",
];

/// Automatic checks reuse the last answer for this long (GitHub allows 60 anonymous calls/hour).
const CACHE_FOR: Duration = Duration::from_secs(6 * 60 * 60);

static LAST: Mutex<Option<(Instant, Option<UpdateInfo>)>> = Mutex::new(None);

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    html_url: String,
    published_at: Option<String>,
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
}

pub fn is_allowed_url(url: &str) -> bool {
    ALLOWED_PREFIXES.iter().any(|p| {
        url.strip_prefix(p)
            .is_some_and(|rest| rest.is_empty() || rest.starts_with(['/', '?', '#']))
    })
}

/// The newer release in a GitHub `releases/latest` answer, if any.
fn newer_release(json: &str, current: &str) -> Result<Option<UpdateInfo>, String> {
    let r: Release = serde_json::from_str(json).map_err(|e| e.to_string())?;
    if r.draft || r.prerelease || !is_newer(&r.tag_name, current) || !is_allowed_url(&r.html_url) {
        return Ok(None);
    }
    Ok(Some(UpdateInfo {
        current: current.to_string(),
        version: r.tag_name.trim_start_matches(['v', 'V']).to_string(),
        url: r.html_url,
        published_at: r.published_at,
        notes: r.body.unwrap_or_default(),
    }))
}

async fn fetch(url: &str, current: &str) -> Result<Option<UpdateInfo>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent(format!("urutau/{current}"))
        .build()
        .map_err(|e| e.to_string())?;
    let res = client
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| e.to_string())?;
    // 404: no published release yet.
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("GitHub HTTP {}", res.status()));
    }
    newer_release(&res.text().await.map_err(|e| e.to_string())?, current)
}

/// Latest release newer than `current`. `force` skips the cache (the "Check now" button).
pub async fn check(current: &str, force: bool) -> Result<Option<UpdateInfo>, String> {
    if !force {
        if let Some((at, info)) = LAST.lock().unwrap().as_ref() {
            if at.elapsed() < CACHE_FOR {
                return Ok(info.clone());
            }
        }
    }
    let info = fetch(LATEST_RELEASE_API, current).await?;
    *LAST.lock().unwrap() = Some((Instant::now(), info.clone()));
    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;

    const RELEASE: &str = r#"{
        "tag_name": "v1.14.0",
        "html_url": "https://github.com/jdcarvalho/urutau-ledger-defi/releases/tag/v1.14.0",
        "published_at": "2026-12-20T12:00:00Z",
        "body": "Added\n- Something",
        "draft": false,
        "prerelease": false
    }"#;

    #[test]
    fn reports_only_a_newer_published_release() {
        let u = newer_release(RELEASE, "1.13.2").unwrap().unwrap();
        assert_eq!(u.version, "1.14.0");
        assert_eq!(u.current, "1.13.2");
        assert!(u.url.ends_with("/releases/tag/v1.14.0"));
        assert_eq!(u.notes, "Added\n- Something");
        assert_eq!(newer_release(RELEASE, "1.14.0").unwrap(), None);
        assert_eq!(newer_release(RELEASE, "1.15.0").unwrap(), None);
        let pre = RELEASE.replace(r#""prerelease": false"#, r#""prerelease": true"#);
        assert_eq!(newer_release(&pre, "1.13.2").unwrap(), None);
        let elsewhere = RELEASE.replace("jdcarvalho/urutau-ledger-defi", "someone/else");
        assert_eq!(newer_release(&elsewhere, "1.13.2").unwrap(), None);
        assert!(newer_release("not json", "1.13.2").is_err());
    }

    #[test]
    fn opens_only_the_project_pages() {
        assert!(is_allowed_url(
            "https://github.com/jdcarvalho/urutau-ledger-defi"
        ));
        assert!(is_allowed_url(
            "https://github.com/jdcarvalho/urutau-ledger-defi/releases/tag/v1.14.0"
        ));
        assert!(is_allowed_url(
            "https://jdcarvalho.github.io/urutau-ledger-defi/?lang=pt"
        ));
        assert!(!is_allowed_url(
            "https://github.com/jdcarvalho/urutau-ledger-defi-evil"
        ));
        assert!(!is_allowed_url("https://github.com/someone/else"));
        assert!(!is_allowed_url(
            "http://github.com/jdcarvalho/urutau-ledger-defi"
        ));
        assert!(!is_allowed_url("file:///etc/passwd"));
        assert!(is_allowed_url("https://urutau.xyz"));
        assert!(is_allowed_url("https://urutau.xyz/pt/"));
        assert!(!is_allowed_url("https://urutau.xyz.evil.com/"));
        assert!(!is_allowed_url("https://urutau.xyzevil.com/"));
        assert!(is_allowed_url("https://www.gnu.org/licenses/agpl-3.0.html"));
    }
}
