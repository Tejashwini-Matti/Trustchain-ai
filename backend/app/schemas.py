"""Pydantic schemas for TrustChain AI API requests and responses."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


Recommendation = Literal["APPROVE", "REJECT", "HUMAN REVIEW"]
CheckStatus = Literal["PASS", "FAIL", "MISSING"]
VerificationStatus = Literal["VERIFIED", "UNVERIFIED", "MISSING", "CONTRADICTED"]
ConflictSeverity = Literal["CRITICAL", "MODERATE"]
DisbursementStatus = Literal["NOT_DISBURSED", "DISBURSED"]
ContributorCategory = Literal["evidence", "conflict", "rule_set", "insufficient"]
OutcomeAvailabilityStatus = Literal[
    "AVAILABLE",
    "DISBURSED_NO_OUTCOME",
    "NOT_DISBURSED",
    "REJECTED_NOT_ISSUED",
]
OutcomeType = Literal[
    "ON_TIME_PAYMENT",
    "MISSED_PAYMENT",
    "LOAN_REPAID",
    "DEFAULT_RECORDED",
]


class EvidenceItemCreate(BaseModel):
    source_name: str = Field(..., min_length=2, max_length=120)
    source_type: Literal[
        "APPLICANT_DECLARATION",
        "SALARY_SLIP",
        "BANK_STATEMENT",
        "FORM_16_ITR",
        "EMPLOYMENT_LETTER",
        "CREDIT_BUREAU",
        "REPAYMENT_RECORD",
        "PDF_UPLOAD",
    ]
    category: Literal["INCOME", "OBLIGATION", "CREDIT", "EMPLOYMENT", "IDENTITY"]
    field_name: str
    field_value: str
    numeric_value: Optional[float] = None
    verification_status: VerificationStatus = "VERIFIED"
    document_age_days: int = Field(default=15, ge=0, le=3650)
    extracted_summary: str = ""


class ApplicationCreateRequest(BaseModel):
    id: Optional[str] = Field(default=None, max_length=40, description="Optional custom reference ID such as APP-2026-201")
    applicant_name: str = Field(..., min_length=2, max_length=120, description="Synthetic applicant label")
    monthly_income: Optional[float] = Field(default=None, ge=0, le=50_000_000)
    existing_monthly_emi: Optional[float] = Field(default=None, ge=0, le=50_000_000)
    credit_score: Optional[int] = Field(default=None, ge=300, le=900)
    requested_amount: float = Field(..., gt=0, le=500_000_000)
    interest_rate_annual: Optional[float] = Field(default=None, ge=0, le=60)
    loan_term_months: Optional[int] = Field(default=None, ge=1, le=480)
    employment_status: str = Field(..., min_length=2, max_length=80)
    income_source_note: Optional[str] = Field(default="", max_length=500)
    policy_version: str = Field(default="v1.0-baseline")
    salary_slip_income: Optional[float] = Field(default=None, ge=0, le=50_000_000)
    salary_slip_verified: bool = True
    bureau_credit_verified: bool = True
    bank_statement_income: Optional[float] = Field(default=None, ge=0, le=50_000_000)
    itr_income: Optional[float] = Field(default=None, ge=0, le=50_000_000)
    pdf_filename: Optional[str] = None
    pdf_extracted_income: Optional[float] = None
    pdf_extracted_text_preview: Optional[str] = None


class EvidenceItemResponse(BaseModel):
    id: str
    application_id: str
    source_id: str
    source_name: str
    source_type: str
    category: str
    field_name: str
    field_value: str
    numeric_value: Optional[float] = None
    verification_status: VerificationStatus
    document_age_days: int
    extracted_summary: str
    recorded_at: str


class ConflictItem(BaseModel):
    id: str
    field_name: str
    severity: ConflictSeverity
    status: Literal["UNRESOLVED", "RESOLVED"]
    source_a_label: str
    source_a_value: str
    source_b_label: str
    source_b_value: str
    variance_pct: Optional[float] = None
    summary: str
    evidence_ids: List[str]


class PolicyCheckResult(BaseModel):
    rule_id: str
    rule_name: str
    status: CheckStatus
    threshold_display: str
    observed_display: str
    explanation: str
    critical: bool = True


class SufficiencyFactor(BaseModel):
    factor: str
    weight: float
    raw_score: float
    weighted_contribution: float
    rationale: str


class SufficiencyBreakdown(BaseModel):
    score: float
    score_pct: int
    label: str
    disclaimer: str
    factors: List[SufficiencyFactor]


class AssessmentMetricItem(BaseModel):
    label: str
    value: str
    secondary_label: Optional[str] = None
    source: Optional[str] = None


class AssessmentDimension(BaseModel):
    key: Literal[
        "payment_affordability",
        "income_consistency",
        "credit_information",
        "evidence_quality",
    ]
    title: str
    status: str
    tone: Literal["positive", "warning", "critical"]
    observed_value: str
    sources: List[str]
    comparison: str
    explanation: str
    impact_summary: str
    metrics: List[AssessmentMetricItem] = Field(default_factory=list)
    technical_rule_ids: List[str] = Field(default_factory=list)


class ApplicantAssessment(BaseModel):
    policy_version: str
    disclaimer: str
    dimensions: List[AssessmentDimension]


class GraphNode(BaseModel):
    id: str
    type: Literal["applicant", "source", "evidence", "conflict", "policy_rule", "decision"]
    label: str
    subtitle: str
    status: str
    details: Dict[str, Any]


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    label: Literal["DERIVED_FROM", "SUPPORTS", "CONTRADICTS", "INFLUENCES", "EVALUATES"]
    severity: Literal["normal", "positive", "warning", "critical"] = "normal"


class EvidenceGraphPayload(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]


class DecisionResponse(BaseModel):
    id: str
    application_id: str
    policy_version: str
    recommendation: Recommendation
    explanation: str
    review_flag: str
    sufficiency: SufficiencyBreakdown
    policy_checks: List[PolicyCheckResult]
    conflicts: List[ConflictItem]
    assessment: ApplicantAssessment
    created_at: str


class ApplicationSummary(BaseModel):
    id: str
    applicant_name: str
    requested_amount: float
    monthly_income: Optional[float] = None
    credit_score: Optional[int] = None
    employment_status: str
    recommendation: Recommendation
    review_flag: str
    sufficiency_score_pct: int
    open_conflicts_count: int
    policy_version: str
    has_replay: bool = False
    original_recommendation: Optional[Recommendation] = None
    original_policy_version: Optional[str] = None
    disbursement_status: DisbursementStatus = "NOT_DISBURSED"
    disbursed_at: Optional[str] = None
    created_at: str


class RuleDiffItem(BaseModel):
    rule_id: str
    rule_name: str
    original_status: CheckStatus
    replay_status: CheckStatus
    changed: bool
    original_threshold: str
    replay_threshold: str
    observed_display: str


class ReplayResponse(BaseModel):
    id: str
    application_id: str
    original_decision_id: str
    original_policy_version: str
    replay_policy_version: str
    original_recommendation: Recommendation
    replay_recommendation: Recommendation
    outcome_changed: bool
    change_summary: str
    rule_diffs: List[RuleDiffItem]
    replay_sufficiency: SufficiencyBreakdown
    replay_policy_checks: List[PolicyCheckResult]
    replay_conflicts: List[ConflictItem]
    replay_assessment: ApplicantAssessment
    created_at: str


class ReplayRequest(BaseModel):
    policy_version: str


class AuditEventResponse(BaseModel):
    id: str
    application_id: str
    sequence_index: int
    event_type: str
    actor: str
    summary: str
    payload: Dict[str, Any]
    timestamp: str
    prev_hash: str
    event_hash: str


class AuditVerificationResult(BaseModel):
    scope: str
    valid: bool
    checked_events: int
    applications_checked: int
    broken_at_application_id: Optional[str] = None
    broken_at_sequence: Optional[int] = None
    message: str
    verified_at: str


class OutcomeRecordCreateRequest(BaseModel):
    outcome_type: OutcomeType
    observed_date: str = Field(..., min_length=10, max_length=10)
    source_description: str = Field(..., min_length=2, max_length=200)
    note: Optional[str] = Field(default=None, max_length=400)

    @field_validator("observed_date")
    @classmethod
    def validate_observed_date(cls, value: str) -> str:
        cleaned = value.strip()
        try:
            datetime.strptime(cleaned, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Observation date must use YYYY-MM-DD format.") from exc
        return cleaned

    @field_validator("source_description")
    @classmethod
    def validate_source_description(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Source description must be at least 2 characters.")
        return cleaned

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class OutcomeRecordResponse(BaseModel):
    id: str
    application_id: str
    outcome_type: OutcomeType
    observed_date: str
    recorded_at: str
    source_description: str
    note: Optional[str] = None
    synthetic_label: str = "SYNTHETIC_DEMO_UNVERIFIED"


class PossibleContributor(BaseModel):
    category: ContributorCategory
    detail_code: str
    related_id: str
    related_label: str
    observed_value: Optional[str] = None
    threshold_value: Optional[str] = None
    replay_policy_version: Optional[str] = None
    replay_threshold_value: Optional[str] = None
    explanation: str


class OutcomeAnalysis(BaseModel):
    has_outcome: bool
    is_disbursed: bool
    has_enough_history: bool
    availability_status: OutcomeAvailabilityStatus
    latest_outcome: Optional[OutcomeRecordResponse] = None
    outcome_event_count: int = 0
    attribution_applicable: bool = False
    possible_contributors: List[PossibleContributor] = Field(default_factory=list)


class ApplicationDetailResponse(BaseModel):
    application: Dict[str, Any]
    decision: DecisionResponse
    evidence: List[EvidenceItemResponse]
    graph: EvidenceGraphPayload
    replays: List[ReplayResponse]
    audit_events: List[AuditEventResponse]
    outcomes: List[OutcomeRecordResponse] = Field(default_factory=list)
    outcome_analysis: Optional[OutcomeAnalysis] = None


class PolicyVersionInfo(BaseModel):
    version: str
    name: str
    description: str
    min_monthly_income: float
    min_credit_score: int
    max_emi_to_income_ratio: float
    min_evidence_sufficiency: float
    income_conflict_tolerance_pct: float
    max_document_age_days: int
    require_income_corroboration: bool


class DisbursementMarkRequest(BaseModel):
    disbursed_date: Optional[str] = Field(default=None, min_length=10, max_length=10)
    note: Optional[str] = Field(default=None, max_length=300)

    @field_validator("disbursed_date")
    @classmethod
    def validate_disbursed_date(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        try:
            datetime.strptime(cleaned, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Disbursement date must use YYYY-MM-DD format.") from exc
        return cleaned

    @field_validator("note")
    @classmethod
    def normalize_disbursement_note(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class OutcomeSummaryStats(BaseModel):
    disbursed_count: int = 0
    disbursed_with_outcome_count: int = 0
    not_disbursed_count: int = 0
    total_outcomes: int = 0
    on_time_payment_count: int = 0
    missed_payment_count: int = 0
    loan_repaid_count: int = 0
    default_recorded_count: int = 0
    no_outcome_recorded_count: int = 0


class OverviewResponse(BaseModel):
    total_applications: int
    human_review_count: int
    approve_count: int
    reject_count: int
    open_conflicts_count: int
    total_replays: int
    audit_integrity: AuditVerificationResult
    active_policy_version: str
    recent_decisions: List[ApplicationSummary]
    outcome_summary: OutcomeSummaryStats = Field(default_factory=OutcomeSummaryStats)


class PdfExtractionResponse(BaseModel):
    filename: str
    page_count: int
    extracted_char_count: int
    detected_monthly_income: Optional[float] = None
    detected_emi: Optional[float] = None
    detected_credit_score: Optional[int] = None
    text_preview: str
    note: str

