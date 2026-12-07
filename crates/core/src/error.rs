use serde::Serialize;
use ts_rs::TS;

/// Errors carry a stable `code` (an i18n key) so the UI can translate them.
#[derive(Debug, Clone, thiserror::Error, Serialize, TS, PartialEq)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
#[error("{code}: {message}")]
pub struct CoreError {
    pub code: String,
    pub message: String,
    /// Field path for validation errors, e.g. `wallets[0].assets[2].transactions[5].quantity`.
    pub field: Option<String>,
}

impl CoreError {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        CoreError {
            code: code.into(),
            message: message.into(),
            field: None,
        }
    }

    pub fn validation(field: &str, code: &str) -> Self {
        CoreError {
            code: code.into(),
            message: format!("invalid field {field}"),
            field: Some(field.into()),
        }
    }

    pub fn not_found(what: &str) -> Self {
        CoreError::new("not_found", format!("{what} not found"))
    }
}

pub type CoreResult<T> = Result<T, CoreError>;
