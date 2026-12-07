use rust_decimal::Decimal;
use serde_json::Value;
use std::str::FromStr;

/// Parses a JSON number or numeric string into a Decimal (APIs send floats).
pub fn dec(v: &Value) -> Option<Decimal> {
    match v {
        Value::Number(n) => {
            let s = n.to_string();
            Decimal::from_str(&s)
                .or_else(|_| Decimal::from_scientific(&s))
                .ok()
        }
        Value::String(s) => Decimal::from_str(s)
            .or_else(|_| Decimal::from_scientific(s))
            .ok(),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_numbers_and_scientific() {
        assert_eq!(dec(&json!(1.5)), Some(Decimal::new(15, 1)));
        assert_eq!(dec(&json!("0.00000001")), Some(Decimal::new(1, 8)));
        assert_eq!(dec(&json!(1.2e-7)).unwrap().to_string(), "0.00000012");
        assert_eq!(dec(&json!(null)), None);
    }
}
