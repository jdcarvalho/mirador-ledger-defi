use std::process::Command;

/// Embeds build info shown in the app: git commit (with `-dirty` when there are uncommitted
/// changes) and the build date (UTC).
fn main() {
    let git = |args: &[&str]| {
        Command::new("git")
            .args(args)
            .output()
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
    };
    // CI passes the tagged commit: its release step adjusts tauri.conf.json before building.
    let pinned = std::env::var("MIRADOR_BUILD_COMMIT")
        .ok()
        .filter(|c| !c.trim().is_empty());
    println!("cargo:rerun-if-env-changed=MIRADOR_BUILD_COMMIT");
    let commit = match &pinned {
        Some(c) => c.trim().chars().take(7).collect(),
        None => git(&["rev-parse", "--short", "HEAD"]).unwrap_or_default(),
    };
    let dirty = pinned.is_none() && git(&["status", "--porcelain"]).is_some_and(|s| !s.is_empty());
    let commit = match (commit.is_empty(), dirty) {
        (true, _) => String::new(),
        (false, true) => format!("{commit}-dirty"),
        (false, false) => commit,
    };
    println!("cargo:rustc-env=APP_COMMIT={commit}");
    println!(
        "cargo:rustc-env=APP_BUILD_DATE={}",
        Command::new("date")
            .args(["-u", "+%Y-%m-%dT%H:%M:%SZ"])
            .output()
            .ok()
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
            .unwrap_or_default()
    );
    println!("cargo:rerun-if-changed=../.git/HEAD");
    println!("cargo:rerun-if-changed=../.git/index");
    println!("cargo:rerun-if-changed=../.git/refs");
    tauri_build::build()
}
