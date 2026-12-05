import type { TranslationVars } from '../contexts/LanguageContext';
import type { TranslationKey } from './en';
import type {
  ApplicationRecord,
  ApplicationSummary,
  AssessmentDimension,
  AssessmentMetricItem,
  AuditEvent,
  CheckStatus,
  ConflictItem,
  EvidenceItem,
  GraphEdgeData,
  GraphNodeData,
  OutcomeType,
  PolicyCheckResult,
  PolicyVersionInfo,
  PossibleContributor,
  Recommendation,
  RuleDiffItem,
  SufficiencyBreakdown,
  VerificationStatus,
} from '../types';

export type TranslateFn = (key: TranslationKey, vars?: TranslationVars) => string;
export type FormatINRFn = (value: number | null | undefined, suffix?: string) => string;
export type FormatNumberFn = (value: number | null | undefined, maximumFractionDigits?: number) => string;
export type FormatDateFn = (value: string | Date | null | undefined, withTime?: boolean) => string;

export function formatApplicantDisplayName(rawName: string): string {
  return rawName.replace(/\s*\(Synthetic Sample\)\s*$/i, '').trim();
}

export function formatRecommendationLabel(rec: Recommendation | string, t: TranslateFn): string {
  switch (rec) {
    case 'APPROVE':
      return t('recApprove');
    case 'HUMAN REVIEW':
      return t('recReviewNeeded');
    case 'REJECT':
      return t('recReject');
    default:
      return rec;
  }
}

export function formatCheckStatusLabel(status: CheckStatus | string, t: TranslateFn): string {
  switch (status) {
    case 'PASS':
      return t('checkPass');
    case 'MISSING':
      return t('checkMissing');
    case 'FAIL':
      return t('checkFail');
    default:
      return status;
  }
}

export function formatVerificationLabel(status: VerificationStatus | string, t: TranslateFn): string {
  switch (status) {
    case 'VERIFIED':
      return t('srcDocumentChecked');
    case 'UNVERIFIED':
      return t('srcNotChecked');
    case 'MISSING':
      return t('srcNotProvided');
    case 'CONTRADICTED':
      return t('srcMismatch');
    default:
      return status;
  }
}

export function translateEmploymentStatus(status: string, t: TranslateFn): string {
  switch (status) {
    case 'Salaried (Private Sector)':
      return t('occPrivate');
    case 'Salaried (Public Sector)':
      return t('occPublic');
    case 'Salaried (Retail Operations)':
      return t('occRetail');
    case 'Self-Employed (Consulting)':
      return t('occConsultant');
    case 'Self-Employed (Business)':
      return t('occBusiness');
    default:
      return status;
  }
}

export function translatePolicyName(version: string, fallbackName: string | undefined, t: TranslateFn): string {
  if (version.startsWith('v1.1') || version.startsWith('v3')) return t('policyFlexibleName');
  if (version.startsWith('v1')) return t('policyBaselineName');
  if (version.startsWith('v2')) return t('policyStrictName');
  return fallbackName || version;
}

export function translateSourceName(sourceName: string, t: TranslateFn): string {
  switch (sourceName) {
    case 'Loan Application (Self-Declared)':
      return t('srcSelfDeclared');
    case 'Fictional Credit Bureau Report':
      return t('srcFictionalBureau');
    case 'Salary Slip (Sample Document)':
      return t('srcSalarySlip');
    case 'Bank Statement (90 days, Synthetic)':
      return t('srcBankStatement');
    case 'Form 16 / Income-Tax Return (Synthetic)':
      return t('srcForm16Itr');
    case 'Existing Loan Repayment Record (Synthetic)':
      return t('srcRepaymentRecord');
    default:
      return sourceName;
  }
}

export function translateFieldName(fieldName: string, t: TranslateFn): string {
  switch (fieldName) {
    case 'monthly_income':
      return t('fieldIncome');
    case 'existing_monthly_emi':
      return t('fieldEmi');
    case 'credit_score':
      return t('ruleMinCredit');
    case 'requested_amount':
      return t('lblRequested');
    case 'employment_status':
      return t('fldOccupation');
    default:
      return fieldName.replace(/_/g, ' ');
  }
}

function isSelfDeclared(sourceType: string): boolean {
  return sourceType === 'APPLICANT_DECLARATION' || sourceType === 'self_declared';
}

function isUploadedPdf(sourceType: string): boolean {
  return sourceType === 'PDF_UPLOAD' || sourceType === 'uploaded_pdf';
}

function isBureauReport(sourceType: string): boolean {
  return sourceType === 'CREDIT_BUREAU' || sourceType === 'BUREAU_REPORT' || sourceType === 'bureau_report';
}

export function translateSourceStatusLabel(
  item: Pick<EvidenceItem, 'source_type' | 'verification_status'>,
  t: TranslateFn
): string {
  if (item.verification_status === 'MISSING') return t('srcNotProvided');
  if (item.verification_status === 'CONTRADICTED') return t('srcMismatch');
  if (isSelfDeclared(item.source_type)) return t('srcApplicantEntered');
  if (isUploadedPdf(item.source_type)) {
    return item.verification_status === 'VERIFIED' ? t('srcDocumentChecked') : t('srcReadFromDoc');
  }
  return item.verification_status === 'VERIFIED' ? t('srcDocumentChecked') : t('srcNotChecked');
}

export function translateSourceStatusTip(
  item: Pick<EvidenceItem, 'source_type' | 'verification_status'>,
  t: TranslateFn
): string {
  if (item.verification_status === 'MISSING') return t('srcNotProvidedTip');
  if (item.verification_status === 'CONTRADICTED') return t('srcMismatchTip');
  if (isSelfDeclared(item.source_type)) return t('srcApplicantEnteredTip');
  if (isUploadedPdf(item.source_type)) return t('srcReadFromDocTip');
  return item.verification_status === 'VERIFIED' ? t('srcDocumentCheckedTip') : t('srcNotCheckedTip');
}

export function formatEvidenceAgeLabel(
  item: Pick<EvidenceItem, 'source_type' | 'verification_status' | 'document_age_days'>,
  t: TranslateFn
): string {
  if (item.verification_status === 'MISSING') return t('srcNotProvided');
  if (isSelfDeclared(item.source_type)) return t('enteredOnForm');
  return t('daysAgo', { days: item.document_age_days });
}

export function getRulePlainName(ruleId: string, fallbackName: string, t: TranslateFn): string {
  switch (ruleId) {
    case 'REQ_INFO_PRESENT':
      return t('ruleReqInfo');
    case 'MIN_MONTHLY_INCOME':
      return t('ruleMinIncome');
    case 'MIN_CREDIT_SCORE':
      return t('ruleMinCredit');
    case 'MAX_EMI_TO_INCOME':
    case 'MAX_EMI_RATIO':
      return t('ruleMaxEmi');
    case 'EVIDENCE_SUFFICIENCY':
    case 'MIN_EVIDENCE_SUFFICIENCY':
      return t('ruleInfoQuality');
    case 'NO_UNRESOLVED_CONFLICTS':
    case 'NO_CRITICAL_CONFLICTS':
      return t('ruleInfoMatch');
    default:
      return fallbackName;
  }
}

export function getRuleTechnicalName(ruleId: string, t: TranslateFn): string {
  switch (ruleId) {
    case 'REQ_INFO_PRESENT':
      return t('ruleReqInfoTech');
    case 'MIN_MONTHLY_INCOME':
      return t('ruleMinIncomeTech');
    case 'MIN_CREDIT_SCORE':
      return t('ruleMinCreditTech');
    case 'MAX_EMI_TO_INCOME':
    case 'MAX_EMI_RATIO':
      return t('ruleMaxEmiTech');
    case 'EVIDENCE_SUFFICIENCY':
    case 'MIN_EVIDENCE_SUFFICIENCY':
      return t('ruleInfoQualityTech');
    case 'NO_UNRESOLVED_CONFLICTS':
    case 'NO_CRITICAL_CONFLICTS':
      return t('ruleInfoMatchTech');
    default:
      return ruleId;
  }
}

function parseFirstNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '');
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

function translateMissingFieldList(raw: string, t: TranslateFn): string {
  const cleaned = raw.replace(/^Missing:\s*/i, '').trim();
  if (!cleaned) return '';
  return cleaned
    .split(',')
    .map((part) => translateFieldName(part.trim(), t))
    .join(', ');
}

export function formatRuleThresholdDisplay(
  ruleId: string,
  thresholdDisplay: string,
  policy: PolicyVersionInfo | undefined,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn
): string {
  switch (ruleId) {
    case 'REQ_INFO_PRESENT':
      return t('ruleThreshAllPresent');
    case 'MIN_MONTHLY_INCOME': {
      const val = policy ? policy.min_monthly_income : parseFirstNumber(thresholdDisplay);
      return val !== null ? t('lblAtLeast', { val: `${formatINR(val)}${t('perMonthUnit')}` }) : thresholdDisplay;
    }
    case 'MIN_CREDIT_SCORE': {
      const val = policy ? policy.min_credit_score : parseFirstNumber(thresholdDisplay);
      return val !== null ? t('lblAtLeast', { val: formatNumber(val) }) : thresholdDisplay;
    }
    case 'MAX_EMI_TO_INCOME':
    case 'MAX_EMI_RATIO': {
      const val = policy ? Math.round(policy.max_emi_to_income_ratio * 100) : parseFirstNumber(thresholdDisplay);
      return val !== null ? t('lblAtMost', { val: `${formatNumber(val)}%` }) : thresholdDisplay;
    }
    case 'EVIDENCE_SUFFICIENCY':
    case 'MIN_EVIDENCE_SUFFICIENCY': {
      const val = policy ? Math.round(policy.min_evidence_sufficiency * 100) : parseFirstNumber(thresholdDisplay);
      return val !== null ? t('lblAtLeast', { val: `${formatNumber(val)}%` }) : thresholdDisplay;
    }
    case 'NO_UNRESOLVED_CONFLICTS':
    case 'NO_CRITICAL_CONFLICTS':
      return t('ruleThreshNoConflicts');
    default:
      return thresholdDisplay;
  }
}

export function formatRuleObservedDisplay(
  ruleId: string,
  observedDisplay: string,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn
): string {
  const trimmed = observedDisplay.trim();
  if (/not provided/i.test(trimmed)) return t('ruleObsNotProvided');

  switch (ruleId) {
    case 'REQ_INFO_PRESENT':
      if (/^Missing:/i.test(trimmed)) {
        return t('ruleObsMissingPrefix', { items: translateMissingFieldList(trimmed, t) });
      }
      return t('ruleObsAllPresent');
    case 'MIN_MONTHLY_INCOME': {
      const val = parseFirstNumber(trimmed);
      return val !== null ? `${formatINR(val)}${t('perMonthUnit')}` : trimmed;
    }
    case 'MIN_CREDIT_SCORE': {
      const val = parseFirstNumber(trimmed);
      return val !== null ? formatNumber(val) : trimmed;
    }
    case 'MAX_EMI_TO_INCOME':
    case 'MAX_EMI_RATIO': {
      if (/insufficient/i.test(trimmed)) return t('ruleObsNeedIncomeEmi');
      const pctMatch = trimmed.match(/(\d+(?:\.\d+)?)%/);
      if (pctMatch) return `${pctMatch[1]}%`;
      return trimmed;
    }
    case 'EVIDENCE_SUFFICIENCY':
    case 'MIN_EVIDENCE_SUFFICIENCY': {
      const val = parseFirstNumber(trimmed);
      return val !== null ? `${formatNumber(val)}%` : trimmed;
    }
    case 'NO_UNRESOLVED_CONFLICTS':
    case 'NO_CRITICAL_CONFLICTS': {
      const val = parseFirstNumber(trimmed);
      if (val === 0) return t('ruleObsNoConflicts');
      if (val !== null) return t('ruleObsConflictsCount', { count: formatNumber(val) });
      return trimmed;
    }
    default:
      return trimmed;
  }
}

export function translateRuleExplanation(
  check: PolicyCheckResult,
  policy: PolicyVersionInfo | undefined,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn
): string {
  const obs = formatRuleObservedDisplay(check.rule_id, check.observed_display, t, formatINR, formatNumber);
  const thr = formatRuleThresholdDisplay(
    check.rule_id,
    check.threshold_display,
    policy,
    t,
    formatINR,
    formatNumber
  );

  switch (check.rule_id) {
    case 'REQ_INFO_PRESENT': {
      if (check.status === 'PASS') return t('ruleExplReqPass');
      const items = translateMissingFieldList(check.observed_display, t) || obs;
      return t('ruleExplReqMissing', { items });
    }
    case 'MIN_MONTHLY_INCOME': {
      if (check.status === 'MISSING') return t('ruleExplIncomeMissing');
      return check.status === 'PASS'
        ? t('ruleExplIncomePass', { observed: obs, threshold: thr })
        : t('ruleExplIncomeFail', { observed: obs, threshold: thr });
    }
    case 'MIN_CREDIT_SCORE': {
      if (check.status === 'MISSING') return t('ruleExplScoreMissing');
      return check.status === 'PASS'
        ? t('ruleExplScorePass', { observed: obs, threshold: thr })
        : t('ruleExplScoreFail', { observed: obs, threshold: thr });
    }
    case 'MAX_EMI_TO_INCOME':
    case 'MAX_EMI_RATIO': {
      if (check.status === 'MISSING') return t('ruleExplEmiMissing');
      const obsNum = parseFirstNumber(check.observed_display) ?? 0;
      const limitNum = policy
        ? Math.round(policy.max_emi_to_income_ratio * 100)
        : (parseFirstNumber(check.threshold_display) ?? 0);
      return check.status === 'PASS'
        ? t('ruleExplEmiPass', { pct: formatNumber(obsNum, 1), limit: formatNumber(limitNum) })
        : t('ruleExplEmiFail', { pct: formatNumber(obsNum, 1), limit: formatNumber(limitNum) });
    }
    case 'EVIDENCE_SUFFICIENCY':
    case 'MIN_EVIDENCE_SUFFICIENCY': {
      const obsNum = parseFirstNumber(check.observed_display) ?? 0;
      const limitNum = policy
        ? Math.round(policy.min_evidence_sufficiency * 100)
        : (parseFirstNumber(check.threshold_display) ?? 0);
      return check.status === 'PASS'
        ? t('ruleExplQualityPass', { pct: formatNumber(obsNum), limit: formatNumber(limitNum) })
        : t('ruleExplQualityFail', { pct: formatNumber(obsNum), limit: formatNumber(limitNum) });
    }
    case 'NO_UNRESOLVED_CONFLICTS':
    case 'NO_CRITICAL_CONFLICTS': {
      if (check.status === 'PASS') return t('ruleExplConflictPass');
      const cnt = parseFirstNumber(check.observed_display) ?? 1;
      return t('ruleExplConflictFail', { count: formatNumber(cnt) });
    }
    default:
      return check.explanation;
  }
}

export function translateCheckStatusForDisplay(
  check: PolicyCheckResult,
  recommendation: Recommendation,
  t: TranslateFn
): string {
  if (check.status === 'PASS') return t('checkPass');
  if (check.status === 'MISSING') return t('checkMissing');
  if (
    check.rule_id === 'NO_UNRESOLVED_CONFLICTS' ||
    check.rule_id === 'NO_CRITICAL_CONFLICTS' ||
    check.rule_id === 'EVIDENCE_SUFFICIENCY' ||
    check.rule_id === 'MIN_EVIDENCE_SUFFICIENCY' ||
    recommendation === 'HUMAN REVIEW'
  ) {
    return t('checkReview');
  }
  return t('checkFail');
}

export function buildConciseOutcomeReason(params: {
  recommendation: Recommendation;
  policyVersion: string;
  policy?: PolicyVersionInfo;
  checks: PolicyCheckResult[];
  conflicts: ConflictItem[];
  t: TranslateFn;
  formatINR: FormatINRFn;
  formatNumber: FormatNumberFn;
}): string {
  const { recommendation, policyVersion, policy, checks, conflicts, t, formatINR, formatNumber } = params;

  if (recommendation === 'APPROVE') {
    return t('reasonApprove', { version: policyVersion });
  }

  const unresolved = conflicts.filter((c) => c.status === 'UNRESOLVED');
  const criticalFails = checks.filter((c) => c.critical && c.status === 'FAIL');

  if (recommendation === 'REJECT') {
    if (criticalFails.length === 0) {
      return t('reasonRejectFallback', { version: policyVersion });
    }
    const parts = criticalFails.slice(0, 2).map((c) => {
      const label = getRulePlainName(c.rule_id, c.rule_name, t);
      const obs = formatRuleObservedDisplay(c.rule_id, c.observed_display, t, formatINR, formatNumber);
      const thr = formatRuleThresholdDisplay(c.rule_id, c.threshold_display, policy, t, formatINR, formatNumber);
      return t('reasonRejectPart', { label, observed: obs, threshold: thr });
    });
    return t('reasonRejectJoined', { parts: parts.join(' & ') });
  }

  if (unresolved.length > 0) {
    const first = unresolved[0];
    return t('reasonMismatch', {
      srcA: translateSourceName(first.source_a_label, t),
      valA: first.source_a_value,
      srcB: translateSourceName(first.source_b_label, t),
      valB: first.source_b_value,
    });
  }

  const missingCheck = checks.find((c) => c.status === 'MISSING');
  if (missingCheck) {
    return t('reasonMissing', {
      missing: formatRuleObservedDisplay(
        missingCheck.rule_id,
        missingCheck.observed_display,
        t,
        formatINR,
        formatNumber
      ),
    });
  }

  return t('reasonReviewFallback', { version: policyVersion });
}

export function getNextStepGuidance(
  recommendation: Recommendation,
  conflicts: ConflictItem[],
  checks: PolicyCheckResult[],
  hasTermsForProposedEmi: boolean,
  t: TranslateFn
): string {
  const unresolved = conflicts.filter((c) => c.status === 'UNRESOLVED');
  const hasMissing = checks.some((c) => c.status === 'MISSING');

  if (recommendation === 'APPROVE') {
    return hasTermsForProposedEmi ? t('nextStepApproveFull') : t('nextStepApproveNoEmi');
  }
  if (recommendation === 'REJECT') {
    return t('nextStepReject');
  }
  if (unresolved.length > 0) {
    return t('nextStepMismatch');
  }
  if (hasMissing) {
    return t('nextStepMissing');
  }
  return t('nextStepMissing');
}

export function buildPlainReplaySummary(
  originalRec: Recommendation,
  replayRec: Recommendation,
  changedCount: number,
  t: TranslateFn,
  formatNumber: FormatNumberFn
): string {
  const origLabel = formatRecommendationLabel(originalRec, t);
  const replayLabel = formatRecommendationLabel(replayRec, t);
  if (originalRec === replayRec) {
    if (changedCount === 0) {
      return t('replaySummarySame', { rec: replayLabel });
    }
    return t('replaySummarySameDiffs', { rec: replayLabel, count: formatNumber(changedCount) });
  }
  return t('replaySummaryChanged', { orig: origLabel, replay: replayLabel });
}

export function translateSummaryReviewFlag(
  summary: Pick<
    ApplicationSummary,
    'recommendation' | 'open_conflicts_count' | 'sufficiency_score_pct' | 'policy_version' | 'review_flag'
  >,
  t: TranslateFn
): string {
  if (summary.open_conflicts_count > 0) {
    return t('ruleExplConflictFail', { count: summary.open_conflicts_count });
  }
  if (summary.recommendation === 'APPROVE') {
    return t('reasonApprove', { version: summary.policy_version });
  }
  if (summary.recommendation === 'REJECT') {
    return t('reasonRejectFallback', { version: summary.policy_version });
  }
  if (/missing/i.test(summary.review_flag)) {
    return t('reasonReviewFallback', { version: summary.policy_version });
  }
  return t('reasonReviewFallback', { version: summary.policy_version });
}

export function translateFactorLabel(factorName: string, t: TranslateFn): string {
  switch (factorName) {
    case 'Completeness':
      return t('factorCompleteness');
    case 'Verification':
      return t('factorVerification');
    case 'Corroboration':
      return t('factorCorroboration');
    case 'Consistency':
      return t('factorConsistency');
    case 'Recency':
      return t('factorRecency');
    default:
      return factorName;
  }
}

export function translateFactorRationale(factorName: string, rawRationale: string, t: TranslateFn): string {
  // Preserve structured numbers from backend rationale cleanly using localized labels/patterns
  const nums = rawRationale.match(/\d+(?:\.\d+)?/g) || [];
  switch (factorName) {
    case 'Completeness':
      return nums.length >= 2
        ? `${t('factorCompleteness')}: ${nums[0]}/${nums[1]}`
        : rawRationale;
    case 'Verification':
      return nums.length >= 2
        ? `${t('factorVerification')}: ${nums[0]}/${nums[1]}`
        : rawRationale;
    case 'Corroboration':
      return nums.length >= 2
        ? `${t('factorCorroboration')}: ${nums[0]}/${nums[1]}`
        : rawRationale;
    case 'Consistency': {
      const count = nums.length >= 1 ? Number(nums[0]) : 0;
      return count === 0 ? t('ruleObsNoConflicts') : t('ruleObsConflictsCount', { count });
    }
    case 'Recency':
      return nums.length >= 1
        ? `${t('factorRecency')} (${nums[0]}d)`
        : t('factorRecency');
    default:
      return rawRationale;
  }
}

function estimateMonthlyEmi(principal: number, annualRatePct: number, months: number): number | null {
  if (principal <= 0 || months <= 0 || annualRatePct < 0) return null;
  if (annualRatePct === 0) return principal / months;
  const r = annualRatePct / 12 / 100;
  const factor = Math.pow(1 + r, months);
  return (principal * r * factor) / (factor - 1);
}

function translateDimensionStatus(
  dim: AssessmentDimension,
  application: ApplicationRecord | undefined,
  conflicts: ConflictItem[],
  t: TranslateFn
): string {
  if (dim.key === 'payment_affordability') {
    if (application) {
      if (application.monthly_income === null || application.existing_monthly_emi === null) {
        return t('statusNotEnoughInfo');
      }
      if (dim.tone === 'critical') return t('checkFail');
      return t('checkPass');
    }
    if (/not enough/i.test(dim.status)) return t('statusNotEnoughInfo');
    return dim.tone === 'critical' ? t('checkFail') : t('checkPass');
  }
  if (dim.key === 'income_consistency') {
    const unresolvedIncome = conflicts.some((c) => c.status === 'UNRESOLVED' && c.field_name === 'monthly_income');
    if (unresolvedIncome) return t('needsStaffReviewBadge');
    if (/not enough/i.test(dim.status)) return t('statusNotEnoughInfo');
    if (/needs review/i.test(dim.status)) return t('needsStaffReviewBadge');
    return t('statusMatches');
  }
  if (dim.key === 'credit_information') {
    if (/not enough/i.test(dim.status)) return t('statusNotEnoughInfo');
    if (dim.tone === 'critical') return t('checkFail');
    if (dim.tone === 'warning') return t('needsStaffReviewBadge');
    return t('checkPass');
  }
  if (dim.key === 'evidence_quality') {
    if (dim.tone === 'warning' || dim.tone === 'critical') return t('needsStaffReviewBadge');
    return t('checkPass');
  }
  return dim.status;
}

export interface LocalizedAssessmentDimension {
  key: AssessmentDimension['key'];
  title: string;
  helpTip: string;
  status: string;
  tone: AssessmentDimension['tone'];
  observed_value: string;
  sources: string[];
  comparison: string;
  explanation: string;
  impact_summary: string;
  metrics: AssessmentMetricItem[];
  technical_rule_ids: string[];
}

export function localizeAssessmentDimension(params: {
  dim: AssessmentDimension;
  application?: ApplicationRecord;
  policy?: PolicyVersionInfo;
  evidence?: EvidenceItem[];
  conflicts?: ConflictItem[];
  sufficiency?: SufficiencyBreakdown;
  checks?: PolicyCheckResult[];
  recommendation?: Recommendation;
  t: TranslateFn;
  formatINR: FormatINRFn;
  formatNumber: FormatNumberFn;
}): LocalizedAssessmentDimension {
  const {
    dim,
    application,
    policy,
    evidence = [],
    conflicts = [],
    sufficiency,
    checks = [],
    recommendation = 'HUMAN REVIEW',
    t,
    formatINR,
    formatNumber,
  } = params;

  const localizedSources = dim.sources.map((s) => translateSourceName(s, t));
  const status = translateDimensionStatus(dim, application, conflicts, t);

  if (dim.key === 'payment_affordability') {
    const income = application?.monthly_income ?? null;
    const emi = application?.existing_monthly_emi ?? null;
    const hasBoth = income !== null && income > 0 && emi !== null;
    const ratioPct = hasBoth ? (emi / income) * 100 : null;
    const rate = application?.interest_rate_annual ?? null;
    const term = application?.loan_term_months ?? null;
    const principal = application?.requested_amount ?? null;
    const proposedEmi =
      principal && rate !== null && rate !== undefined && term
        ? estimateMonthlyEmi(principal, rate, term)
        : null;
    const combinedPct =
      income && income > 0 && emi !== null && proposedEmi !== null
        ? ((emi + proposedEmi) / income) * 100
        : null;

    const observedValue =
      ratioPct !== null && emi !== null && income !== null
        ? t('assessAffordObserved', {
            pct: formatNumber(ratioPct, 1),
            emi: formatINR(emi),
            income: formatINR(income),
          })
        : t('statusNotEnoughInfo');

    const baseCalc =
      ratioPct !== null && emi !== null && income !== null
        ? t('assessAffordCalc', {
            emi: formatINR(emi),
            income: formatINR(income),
            pct: formatNumber(ratioPct, 1),
          })
        : t('assessAffordMissingCalc');

    const proposedCalc =
      proposedEmi !== null && principal !== null && rate !== null && term !== null
        ? t('assessProposedExplWithTerms', {
            emi: formatINR(proposedEmi),
            principal: formatINR(principal),
            rate: formatNumber(rate, 2),
            months: formatNumber(term),
          })
        : t('assessProposedExplMissing');

    const minIncomeStr = policy ? formatINR(policy.min_monthly_income) : '—';
    const maxEmiStr = policy ? formatNumber(Math.round(policy.max_emi_to_income_ratio * 100)) : '—';
    const comparison = policy
      ? t('assessAffordComp', { minIncome: minIncomeStr, maxEmi: maxEmiStr })
      : dim.comparison;

    const impact = !hasBoth
      ? t('assessAffordImpactMissing')
      : dim.tone === 'critical'
      ? t('assessAffordImpactFail')
      : t('assessAffordImpactPass');

    const metrics: AssessmentMetricItem[] = [
      {
        label: t('lblMonthlyIncomeMetric'),
        value: income !== null ? `${formatINR(income)}${t('perMonthUnit')}` : t('srcNotProvided'),
        source: t('srcSelfDeclared'),
      },
      {
        label: t('lblExistingPaymentsMetric'),
        value: emi !== null ? `${formatINR(emi)}${t('perMonthUnit')}` : t('srcNotProvided'),
        source: t('srcSelfDeclared'),
      },
      {
        label: t('lblPaymentShareMetric'),
        secondary_label: t('lblPaymentShareSecondary'),
        value: ratioPct !== null ? `${formatNumber(ratioPct, 1)}%` : t('lblCannotEstimatePlain'),
      },
      {
        label: t('lblProposedEmiMetric'),
        value:
          proposedEmi !== null && principal !== null && rate !== null && term !== null
            ? t('assessProposedWithTerms', {
                emi: formatINR(proposedEmi),
                principal: formatINR(principal),
                rate: formatNumber(rate, 2),
                months: formatNumber(term),
              })
            : t('lblCannotEstimateShort'),
      },
    ];
    if (combinedPct !== null) {
      metrics.push({
        label: t('lblPostLoanShareMetric'),
        value: `${formatNumber(combinedPct, 1)}%`,
      });
    }

    return {
      key: dim.key,
      title: t('dimPaymentAffordability'),
      helpTip: t('dimHelpAfford'),
      status,
      tone: dim.tone,
      observed_value: observedValue,
      sources: localizedSources,
      comparison,
      explanation: `${baseCalc} ${proposedCalc}`,
      impact_summary: impact,
      metrics,
      technical_rule_ids: dim.technical_rule_ids,
    };
  }

  if (dim.key === 'income_consistency') {
    const tol = policy ? formatNumber(policy.income_conflict_tolerance_pct) : '15';
    const incomeEvidences = evidence.filter(
      (e) => e.field_name === 'monthly_income' && e.verification_status !== 'MISSING' && e.numeric_value !== null
    );
    const decl = incomeEvidences.find((e) => isSelfDeclared(e.source_type));
    const externalDocs = incomeEvidences.filter((e) => !isSelfDeclared(e.source_type));
    const hasMismatch = conflicts.some((c) => c.status === 'UNRESOLVED' && c.field_name === 'monthly_income');

    let observed = dim.observed_value;
    if (incomeEvidences.length > 0) {
      if (externalDocs.length === 0 && decl?.numeric_value !== null && decl?.numeric_value !== undefined) {
        observed = t('assessIncObsNoDoc', { val: `${formatINR(decl.numeric_value)}${t('perMonthUnit')}` });
      } else if (hasMismatch && decl?.numeric_value !== null && decl?.numeric_value !== undefined) {
        const docsSummary = externalDocs
          .map((e) => `${translateSourceName(e.source_name, t)}: ${formatINR(e.numeric_value)}`)
          .join('; ');
        observed = t('assessIncObsMismatch', {
          decl: formatINR(decl.numeric_value),
          docs: docsSummary,
        });
      } else if (externalDocs.length > 0) {
        observed = t('assessIncObsMatch', { count: formatNumber(incomeEvidences.length), tol });
      }
    }

    const explanation =
      externalDocs.length === 0 && evidence.length > 0
        ? t('assessIncExplNoDoc')
        : hasMismatch
        ? t('assessIncExplMismatch', { tol })
        : t('assessIncExplMatch', { tol });

    const impact =
      externalDocs.length === 0 && evidence.length > 0
        ? t('assessIncImpactNoDoc')
        : hasMismatch
        ? recommendation === 'REJECT'
          ? t('assessIncImpactMismatchReject')
          : t('assessIncImpactMismatchReview')
        : t('assessIncImpactMatch');

    const metrics: AssessmentMetricItem[] =
      incomeEvidences.length > 0
        ? incomeEvidences.map((e) => ({
            label: translateSourceName(e.source_name, t),
            value:
              e.numeric_value !== null
                ? `${formatINR(e.numeric_value)}${t('perMonthUnit')}`
                : e.field_value,
            source: translateSourceStatusLabel(e, t),
          }))
        : dim.metrics;

    return {
      key: dim.key,
      title: t('dimIncomeMatch'),
      helpTip: t('dimHelpIncome'),
      status,
      tone: dim.tone,
      observed_value: observed,
      sources: localizedSources,
      comparison: t('assessIncComp', { tol }),
      explanation,
      impact_summary: impact,
      metrics,
      technical_rule_ids: dim.technical_rule_ids,
    };
  }

  if (dim.key === 'credit_information') {
    const score = application?.credit_score ?? null;
    const minScore = policy?.min_credit_score ?? 680;
    const bureauEv = evidence.find(
      (e) => e.field_name === 'credit_score' && (isBureauReport(e.source_type) || e.source_name.toLowerCase().includes('bureau'))
    );
    const bureauChecked = bureauEv?.verification_status === 'VERIFIED';
    const scoreStr = score !== null ? formatNumber(score) : t('srcNotProvided');
    const minScoreStr = formatNumber(minScore);

    let observed = dim.observed_value;
    if (score === null) {
      observed = t('srcNotProvided');
    } else if (bureauChecked) {
      observed = t('assessCredObsChecked', { score: scoreStr });
    } else {
      observed = t('assessCredObsUnchecked', { score: scoreStr });
    }

    let explanation = dim.explanation;
    let impact = dim.impact_summary;
    if (score === null) {
      explanation = t('assessCredExplMissing');
      impact = t('assessCredImpactMissing');
    } else if (score < minScore) {
      explanation = t('assessCredExplFail', { score: scoreStr, minScore: minScoreStr });
      impact = t('assessCredImpactFail');
    } else if (!bureauChecked && evidence.length > 0) {
      explanation = t('assessCredExplUnchecked', { score: scoreStr, minScore: minScoreStr });
      impact = t('assessCredImpactUnchecked');
    } else {
      explanation = t('assessCredExplPass', { score: scoreStr, minScore: minScoreStr });
      impact = t('assessCredImpactPass');
    }

    const metrics: AssessmentMetricItem[] = [
      {
        label: t('lblSyntheticScoreMetric'),
        value: scoreStr,
        source: bureauChecked ? t('srcFictionalBureau') : t('srcSelfDeclared'),
      },
      {
        label: t('lblRuleSetMinMetric'),
        value: t('lblAtLeast', { val: minScoreStr }),
      },
      {
        label: t('lblSourceStatusMetric'),
        value:
          score === null
            ? t('srcNotProvided')
            : bureauChecked
            ? t('assessCredStatusBureauChecked')
            : t('assessCredStatusEnteredNotChecked'),
      },
    ];

    return {
      key: dim.key,
      title: t('dimCreditInfo'),
      helpTip: t('dimHelpCredit'),
      status,
      tone: dim.tone,
      observed_value: observed,
      sources: localizedSources,
      comparison: t('assessCredComp', { minScore: minScoreStr }),
      explanation,
      impact_summary: impact,
      metrics,
      technical_rule_ids: dim.technical_rule_ids,
    };
  }

  // evidence_quality
  const suffPct = sufficiency?.score_pct ?? (parseFirstNumber(dim.observed_value) ?? 0);
  const minPct = policy ? Math.round(policy.min_evidence_sufficiency * 100) : 70;
  const maxAgeDays = policy?.max_document_age_days ?? 90;

  const missingCount = evidence.filter((e) => e.verification_status === 'MISSING').length;
  const uncheckedCount = evidence.filter((e) => e.verification_status === 'UNVERIFIED').length;
  const outdatedCount = evidence.filter(
    (e) => e.verification_status !== 'MISSING' && e.document_age_days > maxAgeDays
  ).length;
  const mismatchCount = conflicts.filter((c) => c.status === 'UNRESOLVED').length;

  const issues: string[] = [];
  if (missingCount > 0) issues.push(t('issueMissingCount', { count: formatNumber(missingCount) }));
  if (uncheckedCount > 0) {
    issues.push(t('issueUncheckedDocsCount', { count: formatNumber(uncheckedCount) }));
  }
  if (outdatedCount > 0) {
    issues.push(t('issueOutdatedDocsCount', { count: formatNumber(outdatedCount), days: formatNumber(maxAgeDays) }));
  }
  if (mismatchCount > 0) issues.push(t('issueMismatchCount', { count: formatNumber(mismatchCount) }));

  const explanation =
    issues.length > 0
      ? t('assessQualExplIssues', { issues: issues.join(', ') })
      : t('assessQualExplClean');

  const qualCheck = checks.find((c) => c.rule_id === 'MIN_EVIDENCE_SUFFICIENCY');
  const impact =
    qualCheck?.status === 'FAIL' || missingCount > 0
      ? t('assessQualImpactLow', { pct: formatNumber(suffPct), minPct: formatNumber(minPct) })
      : mismatchCount > 0
      ? t('assessQualImpactMismatch', { pct: formatNumber(suffPct), minPct: formatNumber(minPct) })
      : t('assessQualImpactPass', { pct: formatNumber(suffPct), minPct: formatNumber(minPct) });

  const metrics: AssessmentMetricItem[] = [
    {
      label: t('lblHowCompleteMetric'),
      secondary_label: t('lblEvidenceStrengthSec'),
      value: `${formatNumber(suffPct)}%`,
    },
    { label: t('lblMissingItemsMetric'), value: formatNumber(missingCount) },
    { label: t('lblUncheckedItemsMetric'), value: formatNumber(uncheckedCount) },
    { label: t('lblOldDocsMetric', { days: formatNumber(maxAgeDays) }), value: formatNumber(outdatedCount) },
    { label: t('lblMismatchedItemsMetric'), value: formatNumber(mismatchCount) },
  ];

  return {
    key: dim.key,
    title: t('dimInfoQuality'),
    helpTip: t('dimHelpQuality'),
    status,
    tone: dim.tone,
    observed_value: t('assessQualObs', { pct: formatNumber(suffPct) }),
    sources: localizedSources,
    comparison: t('assessQualComp', { minPct: formatNumber(minPct) }),
    explanation,
    impact_summary: impact,
    metrics,
    technical_rule_ids: dim.technical_rule_ids,
  };
}

export function translateOutcomeType(outcomeType: OutcomeType | string, t: TranslateFn): string {
  switch (outcomeType) {
    case 'ON_TIME_PAYMENT':
      return t('outcomeTypeOnTime');
    case 'MISSED_PAYMENT':
      return t('outcomeTypeMissed');
    case 'LOAN_REPAID':
      return t('outcomeTypeRepaid');
    case 'DEFAULT_RECORDED':
      return t('outcomeTypeDefault');
    default:
      return outcomeType;
  }
}

export function translateContributor(
  item: PossibleContributor,
  t: TranslateFn
): { badge: string; explanation: string; relatedDisplay: string } {
  const badge =
    item.category === 'evidence'
      ? t('attrEvidenceBadge')
      : item.category === 'conflict'
      ? t('attrConflictBadge')
      : item.category === 'rule_set'
      ? t('attrRuleSetBadge')
      : t('attrInsufficientBadge');

  let explanation = item.explanation;
  let relatedDisplay = `${item.related_id} · ${item.related_label}`;

  switch (item.detail_code) {
    case 'MISSING_REQUIRED_FIELD': {
      const ruleName = getRulePlainName(item.related_id, item.related_label, t);
      const items = translateMissingFieldList(item.observed_value ?? '', t) || item.observed_value || '—';
      explanation = t('attrMissingField', { items, rule: ruleName });
      relatedDisplay = `${item.related_id} · ${ruleName}`;
      break;
    }
    case 'INCOME_DOCUMENT_UNCHECKED':
      explanation = t('attrIncomeUnchecked', {
        id: item.related_id,
        source: translateSourceName(item.related_label, t),
      });
      relatedDisplay = `${item.related_id} · ${translateSourceName(item.related_label, t)}`;
      break;
    case 'INCOME_ONLY_SELF_DECLARED':
      explanation = t('attrIncomeSelfDeclared', { id: item.related_id });
      relatedDisplay = `${item.related_id} · ${translateSourceName(item.related_label, t)}`;
      break;
    case 'OBLIGATION_SOURCE_NOT_CHECKED':
      explanation = t('attrObligationUnchecked', {
        id: item.related_id,
        val: item.observed_value ?? '—',
      });
      relatedDisplay = `${item.related_id} · ${translateSourceName(item.related_label, t)}`;
      break;
    case 'CREDIT_SOURCE_NOT_CHECKED':
      explanation = t('attrCreditUnchecked', {
        id: item.related_id,
        val: item.observed_value ?? '—',
      });
      relatedDisplay = `${item.related_id} · ${translateSourceName(item.related_label, t)}`;
      break;
    case 'PRE_DECISION_CONFLICT':
      explanation = t('attrConflictFound', {
        id: item.related_id,
        val: item.observed_value ?? translateFieldName(item.related_label, t),
      });
      relatedDisplay = `${item.related_id} · ${translateFieldName(item.related_label, t)}`;
      break;
    case 'PASSED_ORIGINAL_NEAR_LIMIT': {
      const ruleName = getRulePlainName(item.related_id, item.related_label, t);
      explanation = t('attrRuleNearLimit', {
        id: item.related_id,
        rule: ruleName,
        observed: item.observed_value ?? '—',
        threshold: item.threshold_value ?? '—',
      });
      relatedDisplay = `${item.related_id} · ${ruleName}`;
      break;
    }
    case 'NOT_ENOUGH_TRACE_INFO':
      explanation = t('attrInsufficient');
      relatedDisplay = `${item.related_id} (${item.related_label})`;
      break;
  }

  return { badge, explanation, relatedDisplay };
}

export function translateAuditEvent(
  ev: AuditEvent,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn,
  formatDate?: FormatDateFn
): { title: string; actor: string; summary: string } {
  const payload = (ev.payload || {}) as Record<string, unknown>;
  switch (ev.event_type) {
    case 'APPLICATION_RECEIVED':
    case 'APPLICATION_SUBMITTED': {
      const rawAmt =
        typeof payload.requested_amount === 'number'
          ? payload.requested_amount
          : parseFirstNumber(ev.summary.replace(/APP-\d+-\d+/i, ''));
      const amt = rawAmt !== null ? formatINR(rawAmt) : '—';
      return {
        title: t('evAppReceived'),
        actor: t('evAppReceivedActor'),
        summary: t('audSummaryReceived', { appId: ev.application_id, amount: amt }),
      };
    }
    case 'EVIDENCE_RECORDED':
    case 'EVIDENCE_INGESTED': {
      const cnt =
        typeof payload.evidence_count === 'number'
          ? payload.evidence_count
          : typeof payload.count === 'number'
          ? payload.count
          : parseFirstNumber(ev.summary) ?? 0;
      return {
        title: t('evEvidenceRecorded'),
        actor: t('evEvidenceRecordedActor'),
        summary: t('audSummaryEvidence', { count: formatNumber(cnt) }),
      };
    }
    case 'CONFLICTS_CHECKED':
    case 'CONFLICTS_DETECTED': {
      const cnt =
        typeof payload.conflict_count === 'number'
          ? payload.conflict_count
          : typeof payload.conflicts_count === 'number'
          ? payload.conflicts_count
          : parseFirstNumber(ev.summary) ?? 0;
      return {
        title: t('evConflictsChecked'),
        actor: t('evConflictsCheckedActor'),
        summary:
          cnt === 0
            ? t('audSummaryConflictsZero')
            : t('audSummaryConflictsFound', { count: formatNumber(cnt) }),
      };
    }
    case 'POLICIES_EVALUATED': {
      const verMatch = ev.summary.match(/v\d+\.\d+(?:-[a-z]+)?/i);
      const ver =
        typeof payload.policy_version === 'string'
          ? payload.policy_version
          : verMatch?.[0] ?? '';
      const rawScore =
        typeof payload.sufficiency_score === 'number'
          ? payload.sufficiency_score <= 1
            ? Math.round(payload.sufficiency_score * 100)
            : Math.round(payload.sufficiency_score)
          : parseFirstNumber(ev.summary.replace(ver, '')) ?? 0;
      return {
        title: t('evPoliciesEvaluated'),
        actor: t('evPoliciesEvaluatedActor'),
        summary: t('audSummaryPolicies', { version: ver, pct: formatNumber(rawScore) }),
      };
    }
    case 'DECISION_GENERATED':
    case 'DECISION_RECORDED': {
      const recMatch = ev.summary.match(/\b(APPROVE|REJECT|HUMAN REVIEW)\b/);
      const rec =
        typeof payload.recommendation === 'string'
          ? payload.recommendation
          : recMatch?.[1] ?? '';
      return {
        title: t('evDecisionGenerated'),
        actor: t('evDecisionGeneratedActor'),
        summary: t('audSummaryDecision', { rec: formatRecommendationLabel(rec, t) }),
      };
    }
    case 'REPLAY_PERFORMED':
    case 'DECISION_REPLAYED': {
      const verMatch = ev.summary.match(/v\d+\.\d+(?:-[a-z]+)?/i);
      const ver =
        typeof payload.replay_policy_version === 'string'
          ? payload.replay_policy_version
          : verMatch?.[0] ?? '';
      const orig = typeof payload.original_recommendation === 'string' ? payload.original_recommendation : '';
      const rep = typeof payload.replay_recommendation === 'string' ? payload.replay_recommendation : '';
      return {
        title: t('evReplayPerformed'),
        actor: t('evReplayPerformedActor'),
        summary:
          orig && rep
            ? t('audSummaryReplay', {
                version: ver,
                orig: formatRecommendationLabel(orig, t),
                replay: formatRecommendationLabel(rep, t),
              })
            : ev.summary,
      };
    }
    case 'OUTCOME_RECORDED': {
      const oType = typeof payload.outcome_type === 'string' ? payload.outcome_type : '';
      const rawDate = typeof payload.observed_date === 'string' ? payload.observed_date : '';
      const src = typeof payload.source_description === 'string' ? payload.source_description : '';
      const displayDate = rawDate && formatDate ? formatDate(rawDate) : rawDate;
      return {
        title: t('evOutcomeRecorded'),
        actor: t('evOutcomeRecordedActor'),
        summary:
          oType && rawDate && src
            ? t('audSummaryOutcome', {
                type: translateOutcomeType(oType, t),
                date: displayDate,
                source: src,
              })
            : ev.summary,
      };
    }
    case 'LOAN_DISBURSED': {
      const ver = typeof payload.policy_version === 'string' ? payload.policy_version : '';
      const rawDate = typeof payload.disbursed_at === 'string' ? payload.disbursed_at : '';
      const displayDate = rawDate && formatDate ? formatDate(rawDate) : rawDate;
      return {
        title: t('evLoanDisbursed'),
        actor: t('evLoanDisbursedActor'),
        summary: t('audSummaryDisbursed', { version: ver, date: displayDate }),
      };
    }
    default:
      return {
        title: ev.event_type,
        actor: ev.actor,
        summary: ev.summary,
      };
  }
}

function formatEvidenceValueDisplay(
  fieldName: string,
  rawVal: string,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn
): string {
  if (!rawVal || /^not\s+provided$/i.test(rawVal.trim())) {
    return t('srcNotProvided');
  }
  if (fieldName === 'monthly_income' || fieldName === 'existing_monthly_emi') {
    const num = parseFirstNumber(rawVal);
    return num !== null ? `${formatINR(num)}${t('perMonthUnit')}` : rawVal;
  }
  if (fieldName === 'requested_amount') {
    const num = parseFirstNumber(rawVal);
    return num !== null ? formatINR(num) : rawVal;
  }
  if (fieldName === 'credit_score') {
    const num = parseFirstNumber(rawVal);
    return num !== null ? formatNumber(num) : rawVal;
  }
  if (fieldName === 'employment_status') {
    return translateEmploymentStatus(rawVal, t);
  }
  return rawVal;
}

export function translateGraphNode(
  node: GraphNodeData,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn,
  formatDate?: FormatDateFn
): {
  header: string;
  label: string;
  subtitle: string;
  status: string;
  primaryDetails: Array<{ key: string; value: string }>;
  techDetails: Array<{ key: string; value: string }>;
} {
  const d = node.details || {};

  switch (node.type) {
    case 'applicant': {
      const appId = d['Applicant Reference ID'] || node.id.replace(/^APP::/, '');
      const rawReq = parseFirstNumber(d['Loan Amount Requested'] || node.subtitle);
      const reqDisplay = rawReq !== null ? formatINR(rawReq) : d['Loan Amount Requested'] || '—';
      const occ = d['Occupation'] || '';
      const rawInc = d['Monthly Income (Entered)'] || '';
      const incNum = parseFirstNumber(rawInc);
      const incDisplay = /^not\s+provided$/i.test(rawInc.trim()) || incNum === null
        ? t('srcNotProvided')
        : `${formatINR(incNum)}${t('perMonthUnit')}`;
      const rawScore = d['Synthetic Credit Score'] || '';
      const scoreNum = parseFirstNumber(rawScore);
      const scoreDisplay = /^not\s+provided$/i.test(rawScore.trim()) || scoreNum === null
        ? t('srcNotProvided')
        : formatNumber(scoreNum);

      return {
        header: t('nodeApplicant'),
        label: formatApplicantDisplayName(node.label),
        subtitle: `${appId} · ${reqDisplay}`,
        status: formatRecommendationLabel(node.status, t),
        primaryDetails: [
          { key: t('colApplicant'), value: formatApplicantDisplayName(node.label) },
          { key: t('lblRequested'), value: reqDisplay },
          { key: t('fldOccupation').replace(/\s*\*$/, ''), value: translateEmploymentStatus(occ, t) },
          { key: t('lblMonthlyIncomeMetric'), value: incDisplay },
          { key: t('lblSyntheticScoreMetric'), value: scoreDisplay },
        ],
        techDetails: [{ key: t('lblAppId').replace(/:$/, ''), value: appId }],
      };
    }

    case 'source': {
      const srcType = d['Source Type'] || '';
      const rawVerif = d['Verification'] || node.status;
      const ageNum = parseFirstNumber(d['Document Age'] || '');
      const ageLabel =
        rawVerif === 'MISSING'
          ? t('srcNotProvided')
          : ageNum === 0
          ? t('enteredOnForm')
          : ageNum !== null
          ? t('daysAgo', { days: formatNumber(ageNum) })
          : d['Document Age'] || '';
      const localizedStatus = translateSourceStatusLabel(
        { source_type: srcType, verification_status: rawVerif as VerificationStatus },
        t
      );

      return {
        header: t('nodeSource'),
        label: translateSourceName(node.label, t),
        subtitle: ageLabel || localizedStatus,
        status: localizedStatus,
        primaryDetails: [
          { key: t('colWhereFrom'), value: translateSourceName(node.label, t) },
          { key: t('colSourceStatus'), value: localizedStatus },
          { key: t('colNotes'), value: ageLabel },
        ],
        techDetails: [
          ...(d['Source ID'] ? [{ key: 'Source ID', value: d['Source ID'] }] : []),
          ...(srcType ? [{ key: 'Source Type', value: srcType }] : []),
        ],
      };
    }

    case 'evidence': {
      const fieldName = d['Field'] || d.field || '';
      const rawValue = d['Value'] || (node.label.includes(':') ? node.label.split(':').slice(1).join(':').trim() : node.label);
      const formattedVal = formatEvidenceValueDisplay(fieldName, rawValue, t, formatINR, formatNumber);
      const fieldLabel = translateFieldName(fieldName, t);
      const sourceName = d['Source'] || '';
      const rawVerif = d['Verification'] || node.status;
      const localizedStatus = formatVerificationLabel(rawVerif, t);
      const ageNum = parseFirstNumber(d['Age'] || '');
      const ageNote =
        rawVerif === 'MISSING'
          ? t('srcNotProvided')
          : ageNum === 0
          ? t('enteredOnForm')
          : ageNum !== null
          ? t('daysAgo', { days: formatNumber(ageNum) })
          : '';

      return {
        header: t('nodeSupportingInfo'),
        label: fieldLabel ? `${fieldLabel}: ${formattedVal}` : formattedVal,
        subtitle: sourceName ? `${translateSourceName(sourceName, t)} · ${localizedStatus}` : localizedStatus,
        status: localizedStatus,
        primaryDetails: [
          ...(fieldName ? [{ key: t('colItem'), value: fieldLabel }] : []),
          { key: t('colValue'), value: formattedVal },
          ...(sourceName ? [{ key: t('colWhereFrom'), value: translateSourceName(sourceName, t) }] : []),
          { key: t('colSourceStatus'), value: localizedStatus },
          ...(ageNote ? [{ key: t('colNotes'), value: ageNote }] : []),
        ],
        techDetails: [
          ...(d['Evidence ID'] ? [{ key: 'Evidence ID', value: d['Evidence ID'] }] : []),
          ...(d['Category'] ? [{ key: 'Category', value: d['Category'] }] : []),
        ],
      };
    }

    case 'conflict': {
      const rawField = d.field || (node.label.toLowerCase().includes('emi') ? 'existing_monthly_emi' : 'monthly_income');
      const fieldLabel = translateFieldName(rawField, t);
      const varPct = parseFirstNumber(node.subtitle);
      const standardKeys = new Set(['Conflict ID', 'Severity', 'Status', 'Summary', 'field']);
      const sourceEntries = Object.entries(d).filter(([k]) => !standardKeys.has(k));
      const [srcARaw, valARaw] = sourceEntries[0] ?? ['', ''];
      const [srcBRaw, valBRaw] = sourceEntries[1] ?? ['', ''];
      const srcA = translateSourceName(srcARaw, t);
      const srcB = translateSourceName(srcBRaw, t);
      const valA = formatEvidenceValueDisplay(rawField, valARaw, t, formatINR, formatNumber);
      const valB = formatEvidenceValueDisplay(rawField, valBRaw, t, formatINR, formatNumber);

      const primaryDetails: Array<{ key: string; value: string }> = [
        { key: t('colItem'), value: fieldLabel },
        { key: t('colSourceStatus'), value: t('needsStaffReviewBadge') },
        ...(srcARaw ? [{ key: srcA, value: valA }] : []),
        ...(srcBRaw ? [{ key: srcB, value: valB }] : []),
        ...(srcARaw && srcBRaw
          ? [{ key: t('colNotes'), value: t('mismatchSentence', { field: fieldLabel, srcA, valA, srcB, valB }) }]
          : []),
      ];

      return {
        header: t('nodeMismatch'),
        label: t('mismatchTitle', { field: fieldLabel }),
        subtitle:
          varPct !== null ? `${formatNumber(varPct, 1)}% · ${t('needsStaffReviewBadge')}` : t('needsStaffReviewBadge'),
        status: t('needsStaffReviewBadge'),
        primaryDetails,
        techDetails: [
          ...(d['Conflict ID'] ? [{ key: 'Conflict ID', value: d['Conflict ID'] }] : []),
          ...(d['Severity'] ? [{ key: 'Severity', value: d['Severity'] }] : []),
          ...(d['Status'] ? [{ key: 'Status', value: d['Status'] }] : []),
        ],
      };
    }

    case 'policy_rule': {
      const ruleId = d['Rule ID'] || d.rule_id || '';
      const plainRule = getRulePlainName(ruleId, node.label, t);
      const rawObs =
        d['Observed'] ||
        node.subtitle.replace(/^(PASS|FAIL|MISSING)\s*·\s*/i, '').replace(/^Observed:\s*/i, '');
      const obs = formatRuleObservedDisplay(ruleId, rawObs, t, formatINR, formatNumber);
      const reqDisplay = formatRuleThresholdDisplay(
        ruleId,
        d['Threshold'] || '',
        undefined,
        t,
        formatINR,
        formatNumber
      );
      const explanation = translateRuleExplanation(
        {
          rule_id: ruleId,
          rule_name: node.label,
          status: (node.status as CheckStatus) || 'PASS',
          threshold_display: d['Threshold'] || '',
          observed_display: rawObs,
          explanation: d['Explanation'] || '',
          critical: d['Critical Rule'] === 'Yes',
        },
        undefined,
        t,
        formatINR,
        formatNumber
      );

      return {
        header: t('nodeRuleCheck'),
        label: plainRule,
        subtitle: obs,
        status: formatCheckStatusLabel(node.status, t),
        primaryDetails: [
          { key: t('colRule'), value: `${plainRule} (${getRuleTechnicalName(ruleId, t)})` },
          { key: t('colRequirement'), value: reqDisplay },
          { key: t('colApplicantValue'), value: obs },
          { key: t('colSourceStatus'), value: formatCheckStatusLabel(node.status, t) },
          { key: t('colNotes'), value: explanation },
        ],
        techDetails: [
          ...(ruleId ? [{ key: 'Rule ID', value: ruleId }] : []),
          ...(d['Critical Rule'] ? [{ key: 'Critical Rule', value: d['Critical Rule'] }] : []),
        ],
      };
    }

    case 'decision': {
      const policyVersion = d['Policy Version'] || '';
      const suffPct = parseFirstNumber(d['Evidence Sufficiency'] || node.subtitle);
      const timestamp = d['Timestamp'] || '';
      const recLabel = formatRecommendationLabel(node.status, t);

      return {
        header: t('nodeResult'),
        label: recLabel,
        subtitle: `${policyVersion} · ${t('colInfoQuality')}: ${suffPct !== null ? `${formatNumber(suffPct)}%` : '—'}`,
        status: recLabel,
        primaryDetails: [
          { key: t('nodeResult'), value: recLabel },
          { key: t('ruleSetLabel'), value: policyVersion },
          { key: t('colInfoQuality'), value: suffPct !== null ? `${formatNumber(suffPct)}%` : '—' },
          ...(timestamp
            ? [
                {
                  key: t('outcomeRecordedLabel').replace(/:$/, ''),
                  value: formatDate ? formatDate(timestamp, true) : timestamp,
                },
              ]
            : []),
        ],
        techDetails: [
          ...(d['Decision ID'] ? [{ key: 'Decision ID', value: d['Decision ID'] }] : []),
          ...(policyVersion ? [{ key: 'Policy Version', value: policyVersion }] : []),
        ],
      };
    }

    default: {
      const primaryDetails = Object.entries(d).map(([k, v]) => ({
        key: translateFieldName(k, t),
        value: v,
      }));
      return {
        header: node.type,
        label: node.label,
        subtitle: node.subtitle,
        status: node.status,
        primaryDetails,
        techDetails: [],
      };
    }
  }
}

export function translateGraphEdgeLabel(label: GraphEdgeData['label'], t: TranslateFn): string {
  switch (label) {
    case 'DERIVED_FROM':
      return t('edgeCameFrom');
    case 'SUPPORTS':
      return t('edgeSupports');
    case 'CONTRADICTS':
      return t('edgeDoesNotMatch');
    case 'INFLUENCES':
      return t('edgeAffects');
    case 'EVALUATES':
      return t('edgeChecks');
    default:
      return label;
  }
}

export function translateRuleDiff(
  diff: RuleDiffItem,
  origPolicy: PolicyVersionInfo | undefined,
  replayPolicy: PolicyVersionInfo | undefined,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn
) {
  return {
    plainName: getRulePlainName(diff.rule_id, diff.rule_name, t),
    observed: formatRuleObservedDisplay(diff.rule_id, diff.observed_display, t, formatINR, formatNumber),
    origThreshold: formatRuleThresholdDisplay(
      diff.rule_id,
      diff.original_threshold,
      origPolicy,
      t,
      formatINR,
      formatNumber
    ),
    replayThreshold: formatRuleThresholdDisplay(
      diff.rule_id,
      diff.replay_threshold,
      replayPolicy,
      t,
      formatINR,
      formatNumber
    ),
    origStatusLabel: formatCheckStatusLabel(diff.original_status, t),
    replayStatusLabel: formatCheckStatusLabel(diff.replay_status, t),
  };
}
