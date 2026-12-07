#[derive(Debug, thiserror::Error)]
pub enum DefiError {
    #[error("rate limited, retry after {retry_after_secs}s")]
    RateLimited { retry_after_secs: u64 },
    #[error("network error: {0}")]
    Network(String),
    #[error("Aave API error: {0}")]
    Api(String),
    #[error("RPC error: {0}")]
    Rpc(String),
    #[error("invalid address: {0}")]
    InvalidAddress(String),
    #[error("unsupported chain: {0}")]
    UnsupportedChain(String),
    #[error("parse error: {0}")]
    Parse(String),
}

impl DefiError {
    /// i18n key shown by the UI.
    pub fn code(&self) -> &'static str {
        match self {
            DefiError::RateLimited { .. } => "defi.rate_limited",
            DefiError::Network(_) => "defi.network",
            DefiError::Api(_) => "defi.api_unavailable",
            DefiError::Rpc(_) => "defi.rpc",
            DefiError::InvalidAddress(_) => "defi.invalid_address",
            DefiError::UnsupportedChain(_) => "defi.unsupported_chain",
            DefiError::Parse(_) => "defi.parse",
        }
    }
}

impl From<reqwest::Error> for DefiError {
    fn from(e: reqwest::Error) -> Self {
        if e.is_decode() {
            DefiError::Parse(e.to_string())
        } else {
            DefiError::Network(e.to_string())
        }
    }
}

/// Default wait when a 429 has no usable `Retry-After`.
pub const DEFAULT_RETRY_AFTER_SECS: u64 = 60;

pub(crate) fn retry_after(headers: &reqwest::header::HeaderMap) -> u64 {
    headers
        .get(reqwest::header::RETRY_AFTER)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.trim().parse::<u64>().ok())
        .unwrap_or(DEFAULT_RETRY_AFTER_SECS)
}
