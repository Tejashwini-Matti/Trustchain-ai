"""Indian Rupee (INR) formatting and reducing-balance EMI calculation helpers."""

from typing import Optional


def format_inr(amount: Optional[float]) -> str:
    """Format a numeric amount in Indian grouping (e.g., ₹5,00,000)."""
    if amount is None:
        return "Not provided"
    negative = amount < 0
    rounded = int(round(abs(amount)))
    s = str(rounded)
    if len(s) <= 3:
        grouped = s
    else:
        last_three = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.append(rest)
        grouped = ",".join(reversed(parts)) + "," + last_three
    return f"-₹{grouped}" if negative else f"₹{grouped}"


def compute_reducing_balance_emi(
    principal: Optional[float],
    annual_rate_pct: Optional[float],
    term_months: Optional[int],
) -> Optional[float]:
    """Compute standard monthly EMI deterministically if all loan terms are present."""
    if (
        principal is None
        or annual_rate_pct is None
        or term_months is None
        or principal <= 0
        or term_months <= 0
        or annual_rate_pct < 0
    ):
        return None
    if annual_rate_pct == 0:
        return principal / term_months
    r = (annual_rate_pct / 100.0) / 12.0
    factor = (1.0 + r) ** term_months
    return principal * r * factor / (factor - 1.0)
