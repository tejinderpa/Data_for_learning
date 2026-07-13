import pandas as pd
import numpy as np
import re
from typing import List, Dict, Any, Optional

# Phone patterns by locale (simplified real-world checks)
_PHONE_PATTERNS = {
    "US": re.compile(r"^(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}$"),
    "UK": re.compile(r"^(\+?44|0)\d{9,10}$"),
    "IN": re.compile(r"^(\+?91[-.\s]?)?[6-9]\d{9}$"),
    "DE": re.compile(r"^(\+?49|0)\d{6,12}$"),
    "FR": re.compile(r"^(\+?33|0)[1-9](\d{2}){4}$"),
    "BR": re.compile(r"^(\+?55[-.\s]?)?\d{2}[-.\s]?\d{4,5}[-.\s]?\d{4}$"),
    "JP": re.compile(r"^(\+?81|0)\d{9,11}$"),
    "AU": re.compile(r"^(\+?61|0)4\d{8}$"),
    "E164": re.compile(r"^\+[1-9]\d{7,14}$"),
    "generic": re.compile(r"^[\d\s\-\+\(\)\.]{7,20}$"),
}


class ValidationEngine:
    def validate(self, df: pd.DataFrame, schema: Any) -> Dict[str, Any]:
        """
        Run validation rules on the dataframe.
        Returns a report with violation counts and details.
        """
        report = {
            "is_valid": True,
            "summary": {},
            "errors": []
        }

        for field in schema.fields:
            if not hasattr(field, "validation") or not field.validation:
                continue

            rules = field.validation.get("rules", [])
            field_errors = 0

            if field.name not in df.columns:
                continue

            for rule in rules:
                rule_type = rule.get("type")
                params = rule.get("params", {}) or {}
                series = df[field.name]

                if rule_type == "email":
                    invalid_mask = series.map(
                        lambda x: not self._is_valid_email(str(x)) if pd.notna(x) and str(x) != "" else False
                    )
                elif rule_type == "phone":
                    locale = params.get("locale", "generic")
                    invalid_mask = series.map(
                        lambda x: not self._is_valid_phone(str(x), locale)
                        if pd.notna(x) and str(x) != ""
                        else False
                    )
                elif rule_type == "range":
                    min_val = params.get("min")
                    max_val = params.get("max")
                    numeric = pd.to_numeric(series, errors="coerce")
                    invalid_mask = pd.Series([False] * len(df), index=df.index)
                    if min_val is not None:
                        invalid_mask = invalid_mask | (numeric < min_val)
                    if max_val is not None:
                        invalid_mask = invalid_mask | (numeric > max_val)
                    # non-numeric values that aren't null fail range
                    invalid_mask = invalid_mask | (series.notna() & numeric.isna() & series.astype(str).str.len().gt(0))
                elif rule_type == "length":
                    min_len = params.get("min_len", 0)
                    max_len = params.get("max_len", 10**9)
                    lengths = series.map(lambda x: len(str(x)) if pd.notna(x) else 0)
                    invalid_mask = series.notna() & ((lengths < min_len) | (lengths > max_len))
                elif rule_type == "unique":
                    invalid_mask = series.duplicated(keep=False) & series.notna()
                elif rule_type == "regex":
                    pattern = params.get("pattern", ".*")
                    try:
                        compiled = re.compile(pattern)
                    except re.error:
                        compiled = re.compile(".*")
                    invalid_mask = series.map(
                        lambda x: not bool(compiled.match(str(x)))
                        if pd.notna(x) and str(x) != ""
                        else False
                    )
                elif rule_type == "enum":
                    allowed = params.get("values") or params.get("options") or []
                    if allowed:
                        invalid_mask = series.notna() & ~series.isin(allowed)
                    else:
                        invalid_mask = pd.Series([False] * len(df), index=df.index)
                elif rule_type == "url":
                    invalid_mask = series.map(
                        lambda x: not self._is_valid_url(str(x))
                        if pd.notna(x) and str(x) != ""
                        else False
                    )
                elif rule_type == "uuid":
                    invalid_mask = series.map(
                        lambda x: not self._is_valid_uuid(str(x))
                        if pd.notna(x) and str(x) != ""
                        else False
                    )
                elif rule_type == "required":
                    invalid_mask = series.isna() | (series.astype(str).str.strip() == "")
                else:
                    invalid_mask = pd.Series([False] * len(df), index=df.index)

                error_count = int(invalid_mask.sum())
                if error_count > 0:
                    field_errors += error_count
                    report["is_valid"] = False
                    report["errors"].append({
                        "field": field.name,
                        "rule": rule_type,
                        "count": error_count,
                    })

            report["summary"][field.name] = {
                "total": len(df),
                "invalid": int(field_errors),
            }

        return report

    def _is_valid_email(self, email: str) -> bool:
        return bool(re.match(r"[^@]+@[^@]+\.[^@]+", email))

    def _is_valid_phone(self, phone: str, locale: str) -> bool:
        cleaned = phone.strip()
        pattern = _PHONE_PATTERNS.get(locale) or _PHONE_PATTERNS["generic"]
        # Also accept loosely digit-heavy strings for generic generation output
        if pattern.match(cleaned):
            return True
        digits = re.sub(r"\D", "", cleaned)
        if locale == "US" and len(digits) in (10, 11):
            return True
        if locale == "IN" and len(digits) in (10, 12):
            return True
        if locale == "E164" and cleaned.startswith("+") and 8 <= len(digits) <= 15:
            return True
        if locale == "generic" and 7 <= len(digits) <= 15:
            return True
        return False

    def _is_valid_url(self, url: str) -> bool:
        return bool(re.match(r"^https?://[^\s/$.?#].[^\s]*$", url, re.I))

    def _is_valid_uuid(self, value: str) -> bool:
        return bool(
            re.match(
                r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$",
                value,
            )
        )


validation_engine = ValidationEngine()
