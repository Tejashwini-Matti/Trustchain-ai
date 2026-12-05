export type Recommendation = 'APPROVE' | 'REJECT' | 'HUMAN REVIEW';
export type CheckStatus = 'PASS' | 'FAIL' | 'MISSING';
export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'MISSING' | 'CONTRADICTED';
export type ConflictSeverity = 'CRITICAL' | 'MODERATE';
export type DisbursementStatus = 'NOT_DISBURSED' | 'DISBURSED';
export type ContributorCategory = 'evidence' | 'conflict' | 'rule_set' | 'insufficient';
export type OutcomeAvailabilityStatus =
  | 'AVAILABLE'
  | 'DISBURSED_NO_OUTCOME'
  | 'NOT_DISBURSED'
  | 'REJECTED_NOT_ISSUED';
export type OutcomeType =
  | 'ON_TIME_PAYMENT'
  | 'MISSED_PAYMENT'
  | 'LOAN_REPAID'
  | 'DEFAULT_RECORDED';

export interface OutcomeRecord {
  id: string;
  application_id: string;
  outcome_type: OutcomeType;
  observed_date: string;
  recorded_at: string;
  source_description: string;
  note?: string | null;
  synthetic_label: string;
}

export interface PossibleContributor {
  category: ContributorCategory;
  detail_code: string;
  related_id: string;
  related_label: string;
  observed_value?: string | null;
  threshold_value?: string | null;
  replay_policy_version?: string | null;
  replay_threshold_value?: string | null;
  explanation: string;
}

export interface OutcomeAnalysis {
  has_outcome: boolean;
  is_disbursed: boolean;
  has_enough_history: boolean;
  availability_status: OutcomeAvailabilityStatus;
  latest_outcome?: OutcomeRecord | null;
  outcome_event_count: number;
  attribution_applicable: boolean;
  possible_contributors: PossibleContributor[];
}

export interface CreateOutcomePayload {
  outcome_type: OutcomeType;
  observed_date: string;
  source_description: string;
  note?: string;
}

export interface SufficiencyFactor {
  factor: string;
  weight: number;
  raw_score: number;
  weighted_contribution: number;
  rationale: string;
}

export interface SufficiencyBreakdown {
  score: number;
  score_pct: number;
  label: string;
  disclaimer: string;
  factors: SufficiencyFactor[];
}

export interface AssessmentMetricItem {
  label: string;
  value: string;
  secondary_label?: string | null;
  source?: string | null;
}

export interface AssessmentDimension {
  key:
    | 'payment_affordability'
    | 'income_consistency'
    | 'credit_information'
    | 'evidence_quality';
  title: string;
  status: string;
  tone: 'positive' | 'warning' | 'critical';
  observed_value: string;
  sources: string[];
  comparison: string;
  explanation: string;
  impact_summary: string;
  metrics: AssessmentMetricItem[];
  technical_rule_ids: string[];
}

export interface ApplicantAssessment {
  policy_version: string;
  disclaimer: string;
  dimensions: AssessmentDimension[];
}

export interface PolicyCheckResult {
  rule_id: string;
  rule_name: string;
  status: CheckStatus;
  threshold_display: string;
  observed_display: string;
  explanation: string;
  critical: boolean;
}

export interface ConflictItem {
  id: string;
  field_name: string;
  severity: ConflictSeverity;
  status: 'UNRESOLVED' | 'RESOLVED';
  source_a_label: string;
  source_a_value: string;
  source_b_label: string;
  source_b_value: string;
  variance_pct: number | null;
  summary: string;
  evidence_ids: string[];
}

export interface EvidenceItem {
  id: string;
  application_id: string;
  source_id: string;
  source_name: string;
  source_type: string;
  category: string;
  field_name: string;
  field_value: string;
  numeric_value: number | null;
  verification_status: VerificationStatus;
  document_age_days: number;
  extracted_summary: string;
  recorded_at: string;
}

export interface GraphNodeData {
  id: string;
  type: 'applicant' | 'source' | 'evidence' | 'conflict' | 'policy_rule' | 'decision';
  label: string;
  subtitle: string;
  status: string;
  details: Record<string, string>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  label: 'DERIVED_FROM' | 'SUPPORTS' | 'CONTRADICTS' | 'INFLUENCES' | 'EVALUATES';
  severity: 'normal' | 'positive' | 'warning' | 'critical';
}

export interface EvidenceGraphPayload {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface DecisionResponse {
  id: string;
  application_id: string;
  policy_version: string;
  recommendation: Recommendation;
  explanation: string;
  review_flag: string;
  sufficiency: SufficiencyBreakdown;
  policy_checks: PolicyCheckResult[];
  conflicts: ConflictItem[];
  assessment: ApplicantAssessment;
  created_at: string;
}

export interface ApplicationSummary {
  id: string;
  applicant_name: string;
  requested_amount: number;
  monthly_income: number | null;
  credit_score: number | null;
  employment_status: string;
  recommendation: Recommendation;
  review_flag: string;
  sufficiency_score_pct: number;
  open_conflicts_count: number;
  policy_version: string;
  has_replay?: boolean;
  original_recommendation?: Recommendation | null;
  original_policy_version?: string | null;
  disbursement_status?: DisbursementStatus;
  disbursed_at?: string | null;
  created_at: string;
}

export interface RuleDiffItem {
  rule_id: string;
  rule_name: string;
  original_status: CheckStatus;
  replay_status: CheckStatus;
  changed: boolean;
  original_threshold: string;
  replay_threshold: string;
  observed_display: string;
}

export interface ReplayResponse {
  id: string;
  application_id: string;
  original_decision_id: string;
  original_policy_version: string;
  replay_policy_version: string;
  original_recommendation: Recommendation;
  replay_recommendation: Recommendation;
  outcome_changed: boolean;
  change_summary: string;
  rule_diffs: RuleDiffItem[];
  replay_sufficiency: SufficiencyBreakdown;
  replay_policy_checks: PolicyCheckResult[];
  replay_conflicts: ConflictItem[];
  replay_assessment: ApplicantAssessment;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  application_id: string;
  sequence_index: number;
  event_type: string;
  actor: string;
  summary: string;
  payload: Record<string, unknown>;
  timestamp: string;
  prev_hash: string;
  event_hash: string;
}

export interface AuditVerificationResult {
  scope: string;
  valid: boolean;
  checked_events: number;
  applications_checked: number;
  broken_at_application_id: string | null;
  broken_at_sequence: number | null;
  message: string;
  verified_at: string;
}

export interface ApplicationRecord {
  id: string;
  applicant_name: string;
  monthly_income: number | null;
  existing_monthly_emi: number | null;
  credit_score: number | null;
  requested_amount: number;
  interest_rate_annual?: number | null;
  loan_term_months?: number | null;
  employment_status: string;
  income_source_note: string;
  disbursement_status?: DisbursementStatus;
  disbursed_at?: string | null;
  disbursement_note?: string | null;
  created_at: string;
}

export interface ApplicationDetailResponse {
  application: ApplicationRecord;
  decision: DecisionResponse;
  evidence: EvidenceItem[];
  graph: EvidenceGraphPayload;
  replays: ReplayResponse[];
  audit_events: AuditEvent[];
  outcomes: OutcomeRecord[];
  outcome_analysis?: OutcomeAnalysis | null;
}

export interface PolicyVersionInfo {
  version: string;
  name: string;
  description: string;
  min_monthly_income: number;
  min_credit_score: number;
  max_emi_to_income_ratio: number;
  min_evidence_sufficiency: number;
  income_conflict_tolerance_pct: number;
  max_document_age_days: number;
  require_income_corroboration: boolean;
}

export interface OutcomeSummaryStats {
  disbursed_count: number;
  disbursed_with_outcome_count: number;
  not_disbursed_count: number;
  total_outcomes: number;
  on_time_payment_count: number;
  missed_payment_count: number;
  loan_repaid_count: number;
  default_recorded_count: number;
  no_outcome_recorded_count: number;
}

export interface OverviewResponse {
  total_applications: number;
  human_review_count: number;
  approve_count: number;
  reject_count: number;
  open_conflicts_count: number;
  total_replays: number;
  audit_integrity: AuditVerificationResult;
  active_policy_version: string;
  recent_decisions: ApplicationSummary[];
  outcome_summary?: OutcomeSummaryStats;
}

export interface PdfExtractionResponse {
  filename: string;
  page_count: number;
  extracted_char_count: number;
  detected_monthly_income: number | null;
  detected_emi: number | null;
  detected_credit_score: number | null;
  text_preview: string;
  note: string;
}

export interface CreateApplicationPayload {
  id?: string;
  applicant_name: string;
  monthly_income: number | null;
  existing_monthly_emi: number | null;
  credit_score: number | null;
  requested_amount: number;
  interest_rate_annual?: number | null;
  loan_term_months?: number | null;
  employment_status: string;
  income_source_note?: string;
  policy_version: string;
  salary_slip_income: number | null;
  salary_slip_verified: boolean;
  bureau_credit_verified: boolean;
  bank_statement_income: number | null;
  itr_income?: number | null;
  pdf_filename?: string;
  pdf_extracted_income?: number;
  pdf_extracted_text_preview?: string;
}

