//! App lock: the system authentication (fingerprint / Touch ID, Windows Hello, or the system
//! password as a fallback) is asked to show the app when it starts and when it comes back after
//! being away (hidden, minimized or in the background) longer than the grace period.
//!
//! It locks the interface, not the data: the database file stays readable by the user account.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use robius_authentication::{
    AndroidText, BiometricStrength, Context, Error as AuthError, PolicyBuilder, Text, WindowsText,
};

use crate::state::{CmdError, CmdResult};

/// polkit action (Linux); its policy file ships with the deb/rpm packages.
pub const POLKIT_ACTION: &str = "app.portfoliocrypto.desktop.unlock";

/// Lock state machine. Time is passed in, so it can be tested.
#[derive(Debug, Default)]
pub struct AppLock {
    locked: bool,
    away_since: Option<Instant>,
    /// The system prompt is open: the window losing focus to it isn't "going away".
    prompting: bool,
}

impl AppLock {
    pub fn new(enabled: bool) -> Self {
        AppLock {
            locked: enabled,
            ..Default::default()
        }
    }

    pub fn is_locked(&self) -> bool {
        self.locked
    }

    /// The window was hidden or lost focus.
    pub fn away(&mut self, now: Instant) {
        if !self.prompting && self.away_since.is_none() {
            self.away_since = Some(now);
        }
    }

    /// The window is visible again: locks when it was away at least `grace`. Returns the state.
    pub fn back(&mut self, enabled: bool, grace: Duration, now: Instant) -> bool {
        if let Some(since) = self.away_since.take() {
            if enabled && now.duration_since(since) >= grace {
                self.locked = true;
            }
        }
        if !enabled {
            self.locked = false;
        }
        self.locked
    }

    /// Still away and the grace period is over: locks now, without waiting for the window to
    /// come back, so the menu bar stops showing amounts. Returns whether it just locked.
    pub fn tick(&mut self, enabled: bool, grace: Duration, now: Instant) -> bool {
        match self.away_since {
            Some(since) if enabled && !self.locked && now.duration_since(since) >= grace => {
                self.locked = true;
                true
            }
            _ => false,
        }
    }

    /// Locks on purpose (button, shortcut or tray).
    pub fn lock_now(&mut self) {
        self.locked = true;
        self.away_since = None;
    }

    pub fn prompting(&mut self, on: bool) {
        self.prompting = on;
    }

    pub fn unlock(&mut self) {
        self.locked = false;
        self.away_since = None;
    }
}

pub type SharedLock = Mutex<AppLock>;

fn code(e: &AuthError) -> &'static str {
    match e {
        AuthError::UserCanceled
        | AuthError::AppCanceled
        | AuthError::SystemCanceled
        | AuthError::UserFallback => "lock.canceled",
        AuthError::Unavailable
        | AuthError::NotEnrolled
        | AuthError::PasscodeNotSet
        | AuthError::NotConfigured
        | AuthError::BiometryDisconnected
        | AuthError::DisabledByPolicy
        | AuthError::InvalidActionId => "lock.unavailable",
        _ => "lock.failed",
    }
}

/// Shows the system authentication prompt and waits for the answer.
pub async fn authenticate(pt: bool) -> CmdResult<()> {
    let (title, reason) = if pt {
        ("Mirador", "desbloquear o Mirador")
    } else {
        ("Mirador", "unlock Mirador")
    };
    let text = Text {
        android: AndroidText {
            title,
            subtitle: None,
            description: None,
        },
        apple: reason,
        windows: WindowsText::new_truncated(title, reason),
    };
    // Biometrics first, the system password (or PIN) as the fallback: never locked out.
    let policy = PolicyBuilder::new()
        .biometrics(Some(BiometricStrength::Strong))
        .password(true)
        .companion(true)
        .action_ids([POLKIT_ACTION])
        .build()
        .ok_or_else(|| CmdError::new("lock.unavailable", "no authentication policy"))?;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let tx = Mutex::new(Some(tx));
    Context::new(())
        .authenticate(text, &policy, move |r| {
            if let Some(tx) = tx.lock().unwrap().take() {
                let _ = tx.send(r);
            }
        })
        .map_err(|e| CmdError::new(code(&e), e.to_string()))?;
    match rx.await {
        Ok(Ok(())) => Ok(()),
        Ok(Err(e)) => Err(CmdError::new(code(&e), e.to_string())),
        Err(_) => Err(CmdError::new("lock.failed", "no answer from the system")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MIN: Duration = Duration::from_secs(60);

    #[test]
    fn locks_only_after_the_grace_period() {
        let t0 = Instant::now();
        let mut l = AppLock::new(true);
        assert!(l.is_locked());
        l.unlock();
        // Back within the grace period: still open.
        l.away(t0);
        assert!(!l.back(true, MIN, t0 + Duration::from_secs(30)));
        // Away longer: locked.
        l.away(t0);
        assert!(l.back(true, MIN, t0 + Duration::from_secs(61)));
        // Disabled: never locks.
        let mut off = AppLock::new(false);
        off.away(t0);
        assert!(!off.back(false, Duration::ZERO, t0 + MIN * 10));
    }

    #[test]
    fn locks_while_still_away_once_the_grace_period_ends() {
        let t0 = Instant::now();
        let mut l = AppLock::new(true);
        l.unlock();
        l.away(t0);
        assert!(!l.tick(true, MIN, t0 + Duration::from_secs(59)));
        assert!(!l.is_locked());
        assert!(l.tick(true, MIN, t0 + Duration::from_secs(60)));
        assert!(l.is_locked());
        // Already locked: nothing new; coming back keeps it locked.
        assert!(!l.tick(true, MIN, t0 + MIN * 2));
        assert!(l.back(true, MIN, t0 + MIN * 3));
        // Back before the timer fires: a late tick doesn't lock.
        l.unlock();
        l.away(t0);
        assert!(!l.back(true, MIN, t0 + Duration::from_secs(10)));
        assert!(!l.tick(true, MIN, t0 + MIN * 5));
        // Grace 0: locks as soon as the window goes away.
        l.away(t0);
        assert!(l.tick(true, Duration::ZERO, t0));
    }

    #[test]
    fn the_prompt_taking_focus_does_not_relock() {
        let t0 = Instant::now();
        let mut l = AppLock::new(true);
        // Grace 0 = always ask; the prompt itself steals focus.
        l.prompting(true);
        l.away(t0);
        l.prompting(false);
        l.unlock();
        assert!(!l.back(true, Duration::ZERO, t0 + Duration::from_secs(5)));
        // A real trip away does lock.
        l.away(t0);
        assert!(l.back(true, Duration::ZERO, t0 + Duration::from_secs(1)));
    }
}
