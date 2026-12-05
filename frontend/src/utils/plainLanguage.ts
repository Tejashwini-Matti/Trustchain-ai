import type {
  CheckStatus,
  ConflictItem,
  DecisionResponse,
  PolicyCheckResult,
  Recommendation,
  RuleDiffItem,
} from '../types';

export function formatRecommendation(rec: Recommendation): string {
  if (rec === 'APPROVE') return 'Approve';
  if (rec === 'REJECT') return 'Reject';
  return 'Review needed';
}

export function getNextStepGuidance(
  rec: Recommendation,
  hasMismatch = false,
  missingLoanTerms = false
): string {
  if (rec === 'APPROVE') {
    if (missingLoanTerms) {
      return 'Review the summary and supporting documents. Note: the loan term or interest rate is missing, so the proposed EMI cannot be estimated.';
    }
    return 'Review the summary and supporting information.';
  }
  if (rec === 'REJECT') {
    return 'Review the failed requirements and recorded reasons.';
  }
  if (hasMismatch) {
    return 'Check the income shown on the application against the salary slip and bank statement.';
  }
  return 'Check the listed missing or unchecked supporting documents.';
}

export function formatCheckStatus(status: CheckStatus, critical = true): string {
  if (status === 'PASS') return 'Meets requirement';
  if (status === 'MISSING') return 'Information missing';
  return critical ? 'Does not meet requirement' : 'Needs staff review';
}

export const RULE_LABELS: Record<
  string,
  { friendly: string; technical?: string; reasonNoun: string; critical: boolean }
> = {
  REQ_INFO_PRESENT: {
    friendly: 'Required information and proof provided',
    technical: 'Required information present',
    reasonNoun: 'complete supporting information',
    critical: false,
  },
  MIN_MONTHLY_INCOME: {
    friendly: 'Monthly income',
    technical: 'Minimum monthly income',
    reasonNoun: 'higher monthly income',
    critical: true,
  },
  MIN_CREDIT_SCORE: {
    friendly: 'Credit score',
    technical: 'Minimum credit score',
    reasonNoun: 'a higher credit score',
    critical: true,
  },
  MAX_EMI_TO_INCOME: {
    friendly: 'Share of monthly income used for existing loan payments',
    technical: 'EMI-to-income ratio',
    reasonNoun: 'a smaller share of income spent on existing loan payments',
    critical: true,
  },
  EVIDENCE_SUFFICIENCY: {
    friendly: 'How complete and well-supported the information is',
    technical: 'Evidence sufficiency',
    reasonNoun: 'stronger supporting information',
    critical: false,
  },
  NO_UNRESOLVED_CONFLICTS: {
    friendly: 'Information matches across sources',
    technical: 'No unresolved conflicts',
    reasonNoun: 'matching information across sources',
    critical: false,
  },
};

export const FACTOR_LABELS: Record<string, { friendly: string; technical?: string }> = {
  Completeness: { friendly: 'All required fields filled in', technical: 'Completeness' },
  Verification: { friendly: 'Documents/sources checked', technical: 'Verification' },
  Corroboration: { friendly: 'Supported by another source', technical: 'Corroboration' },
  Consistency: { friendly: 'Information matches across sources', technical: 'Consistency' },
  Recency: { friendly: 'How recent the documents are', technical: 'Recency' },
};

export function buildConciseOutcomeReason(outcome: {
  recommendation: Recommendation;
  policy_version: string;
  policy_checks: PolicyCheckResult[];
  conflicts: ConflictItem[];
}): string {
  if (outcome.recommendation === 'APPROVE') {
    return `All checks in rule set ${outcome.policy_version} passed and supporting documents match.`;
  }

  if (outcome.recommendation === 'REJECT') {
    const failed = outcome.policy_checks.filter((c) => c.critical && c.status === 'FAIL');
    if (failed.length === 0) {
      return `One or more required thresholds in rule set ${outcome.policy_version} were not met.`;
    }
    const parts = failed.map((c) => {
      const label = RULE_LABELS[c.rule_id]?.friendly ?? c.rule_name;
      const threshold = c.threshold_display
        .replace('>= ', 'at least ')
        .replace('<= ', 'at most ')
        .replace('/mo', '/month');
      return `${label}: ${c.observed_display.replace('/mo', '/month')} (requires ${threshold})`;
    });
    return `${parts.join('; ')}, so these checks do not pass.`;
  }

  if (outcome.conflicts.length > 0) {
    const c = outcome.conflicts[0];
    return `Information does not match: ${c.source_a_label} says ${c.source_a_value.replace('/mo', '/month')}; ${c.source_b_label} says ${c.source_b_value.replace('/mo', '/month')}. Staff review is needed.`;
  }

  const missing = outcome.policy_checks.find((c) => c.status === 'MISSING');
  if (missing) {
    return `${missing.observed_display}. Staff review is needed to check missing documents.`;
  }

  return `Supporting information needs a staff member to check under rule set ${outcome.policy_version}.`;
}

export function buildConciseDecisionReason(decision: DecisionResponse): string {
  return buildConciseOutcomeReason(decision);
}

export function describeRuleRequirement(
  ruleId: string,
  observedDisplay: string,
  thresholdDisplay: string,
  status?: CheckStatus
): string {
  const cleanThreshold = thresholdDisplay
    .replace('>= ', 'at least ')
    .replace('<= ', 'at most ');
  const suffix =
    status === 'FAIL'
      ? ', so this check does not pass.'
      : status === 'PASS'
      ? ', so this check meets the requirement.'
      : '.';

  if (ruleId === 'MIN_MONTHLY_INCOME') {
    return `Monthly income: ${observedDisplay}. This rule set requires ${cleanThreshold}${suffix}`;
  }
  if (ruleId === 'MIN_CREDIT_SCORE') {
    return `Credit score: ${observedDisplay}. This rule set requires ${cleanThreshold}${suffix}`;
  }
  if (ruleId === 'MAX_EMI_TO_INCOME') {
    return `Share of monthly income used for existing loan payments (EMI-to-income ratio): ${observedDisplay}. This rule set allows ${cleanThreshold}${suffix}`;
  }
  if (ruleId === 'EVIDENCE_SUFFICIENCY') {
    return `How complete and well-supported the information is: ${observedDisplay}. This rule set requires ${cleanThreshold}${suffix}`;
  }
  if (ruleId === 'NO_UNRESOLVED_CONFLICTS') {
    return `Cross-source match check: ${observedDisplay}. This rule set requires ${cleanThreshold}${suffix}`;
  }
  if (ruleId === 'REQ_INFO_PRESENT') {
    return `Required information: ${observedDisplay}. This rule set requires ${cleanThreshold}${suffix}`;
  }
  return `${observedDisplay}. Requirement: ${cleanThreshold}${suffix}`;
}

export function buildPlainReplaySummary(
  originalRec: Recommendation,
  replayRec: Recommendation,
  ruleDiffs: RuleDiffItem[],
  replayChecks: PolicyCheckResult[]
): string {
  const origLabel = formatRecommendation(originalRec);
  const replayLabel = formatRecommendation(replayRec);
  const changed = ruleDiffs.filter((d) => d.changed);

  if (originalRec === replayRec) {
    if (changed.length === 0) {
      return `The applicant's information did not change, and the result stayed ${replayLabel} under this rule set.`;
    }
    return `The applicant's information did not change. The result stayed ${replayLabel}, though ${changed.length} ${
      changed.length === 1 ? 'check' : 'checks'
    } changed.`;
  }

  const failingDiffs = changed.filter(
    (d) => d.replay_status === 'FAIL' || d.replay_status === 'MISSING'
  );
  const passingDiffs = changed.filter((d) => d.replay_status === 'PASS');

  const reasons =
    replayRec === 'REJECT' || replayRec === 'HUMAN REVIEW'
      ? failingDiffs
      : passingDiffs;

  const reasonPhrases = (reasons.length > 0 ? reasons : changed).map(
    (d) => RULE_LABELS[d.rule_id]?.reasonNoun ?? d.rule_name.toLowerCase()
  );

  if (reasonPhrases.length === 0) {
    const activeFails = replayChecks
      .filter((c) => c.status !== 'PASS')
      .map((c) => RULE_LABELS[c.rule_id]?.reasonNoun ?? c.rule_name.toLowerCase());
    if (activeFails.length > 0) {
      return `The applicant's information did not change. The result changed from ${origLabel} to ${replayLabel} based on ${joinList(
        activeFails
      )}.`;
    }
    return `The applicant's information did not change. The result changed from ${origLabel} to ${replayLabel} under this rule set.`;
  }

  const verb =
    replayRec === 'REJECT' || replayRec === 'HUMAN REVIEW'
      ? 'requires'
      : 'allows';

  return `The applicant's information did not change. The stricter/updated limits caused the result to change from ${origLabel} to ${replayLabel} because this rule set ${verb} ${joinList(
    reasonPhrases
  )}.`;
}

function joinList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}
