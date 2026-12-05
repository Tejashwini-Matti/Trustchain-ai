import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitCompare,
  History,
  Lock,
  Play,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type {
  ApplicationRecord,
  DecisionResponse,
  EvidenceItem,
  OutcomeRecord,
  OutcomeSummaryStats,
  PolicyVersionInfo,
  ReplayResponse,
} from '../types';
import { CheckStatusBadge, RecommendationBadge } from '../components/StatusBadge';
import { InfoTip, TechnicalDetails } from '../components/InfoTip';
import { ApplicantAssessmentComparison } from '../components/ApplicantAssessmentSection';
import { useI18n } from '../contexts/LanguageContext';
import {
  buildPlainReplaySummary,
  formatRecommendationLabel,
  getNextStepGuidance,
  getRulePlainName,
  getRuleTechnicalName,
  translateOutcomeType,
  translatePolicyName,
  translateRuleDiff,
  translateRuleExplanation,
} from '../i18n/domainFormatters';

interface DecisionReplayViewProps {
  applicationId: string;
  application?: ApplicationRecord;
  evidence?: EvidenceItem[];
  outcomes?: OutcomeRecord[];
  outcomeSummary?: OutcomeSummaryStats;
  originalDecision: DecisionResponse;
  replays: ReplayResponse[];
  policies: PolicyVersionInfo[];
  onReplayComplete: () => Promise<void>;
}

const CRITICAL_RULE_IDS = new Set([
  'MIN_MONTHLY_INCOME',
  'MIN_CREDIT_SCORE',
  'MAX_EMI_TO_INCOME',
  'MAX_EMI_RATIO',
]);

export const DecisionReplayView: React.FC<DecisionReplayViewProps> = ({
  applicationId,
  application,
  evidence,
  outcomes = [],
  outcomeSummary,
  originalDecision,
  replays,
  policies,
  onReplayComplete,
}) => {
  const { t, formatINR, formatDate, formatNumber } = useI18n();

  const alternativePolicies = policies.filter(
    (p) => p.version !== originalDecision.policy_version
  );
  const [targetPolicy, setTargetPolicy] = useState<string>(
    alternativePolicies[0]?.version ?? policies[0]?.version ?? 'v2.0-strict'
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedReplayId, setSelectedReplayId] = useState<string | null>(
    replays[0]?.id ?? null
  );
  const [showAllRules, setShowAllRules] = useState(false);

  useEffect(() => {
    setSelectedReplayId(replays[0]?.id ?? null);
  }, [replays]);

  const activeReplay = replays.find((r) => r.id === selectedReplayId) ?? replays[0] ?? null;
  const selectedPolicyObj = policies.find((p) => p.version === targetPolicy);

  const handleRunReplay = async () => {
    setError(null);
    setRunning(true);
    try {
      const created = await api.replayDecision(applicationId, targetPolicy);
      await onReplayComplete();
      setSelectedReplayId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setRunning(false);
    }
  };

  const changedDiffs = activeReplay ? activeReplay.rule_diffs.filter((d) => d.changed) : [];

  const origPolicyObj = activeReplay
    ? policies.find((p) => p.version === activeReplay.original_policy_version)
    : undefined;
  const replayPolicyObj = activeReplay
    ? policies.find((p) => p.version === activeReplay.replay_policy_version)
    : undefined;

  const plainSummary = activeReplay
    ? buildPlainReplaySummary(
        activeReplay.original_recommendation,
        activeReplay.replay_recommendation,
        changedDiffs.length,
        t,
        formatNumber
      )
    : '';

  const hasTerms = Boolean(
    application && application.interest_rate_annual != null && application.loan_term_months != null
  );

  return (
    <div className="space-y-6">
      {/* Control Card */}
      <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--tc-accent)]">
              <Lock className="h-3.5 w-3.5" />
              {t('replayBannerSaved')}
            </div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-semibold text-[var(--tc-text)]">
              {t('replayTitle')}
              <InfoTip text={t('replayTip')} />
            </h2>
            <p className="text-xs text-[var(--tc-text-muted)]">{t('replaySubtitle')}</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={targetPolicy}
              onChange={(e) => setTargetPolicy(e.target.value)}
              aria-label={t('replaySelectAria')}
              className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-3 py-2 text-xs text-[var(--tc-text)] focus:border-[var(--tc-accent)] focus:outline-none"
            >
              {policies.map((p) => (
                <option key={p.version} value={p.version}>
                  {translatePolicyName(p.version, p.name, t)} ({p.version})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleRunReplay}
              disabled={running}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2 text-xs font-semibold text-[var(--tc-accent-btn-text)] transition hover:bg-[var(--tc-accent-btn-hover)] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? t('replayingBtn') : t('replayBtn')}
            </button>
          </div>
        </div>

        {selectedPolicyObj && (
          <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-4 py-2.5 text-xs text-[var(--tc-text-muted)]">
            <strong className="text-[var(--tc-text)]">
              {translatePolicyName(selectedPolicyObj.version, selectedPolicyObj.name, t)}
            </strong>{' '}
            —{' '}
            {t('replayPolicyPreview', {
              minIncome: formatINR(selectedPolicyObj.min_monthly_income),
              minScore: formatNumber(selectedPolicyObj.min_credit_score),
              maxEmi: formatNumber(Math.round(selectedPolicyObj.max_emi_to_income_ratio * 100)),
              minQuality: formatNumber(
                Math.round(selectedPolicyObj.min_evidence_sufficiency * 100)
              ),
            })}
          </div>
        )}

        {error && <p className="text-xs text-[var(--tc-err-text)]">{error}</p>}
      </div>

      {/* Comparison View */}
      {activeReplay ? (
        <div className="space-y-5">
          {/* Original result vs Latest recheck side-by-side summary */}
          <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tc-text-muted)]">
                  {t('originalDecisionTag', { version: activeReplay.original_policy_version })}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <RecommendationBadge
                    recommendation={activeReplay.original_recommendation}
                    size="md"
                  />
                  <span className="text-xs text-[var(--tc-text-muted)]">
                    {t('underRuleSet', {
                      name: translatePolicyName(
                        activeReplay.original_policy_version,
                        origPolicyObj?.name,
                        t
                      ),
                    })}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--tc-text-soft)]">
                  {t('originalDecisionSentence', {
                    rec: formatRecommendationLabel(activeReplay.original_recommendation, t),
                    name: translatePolicyName(
                      activeReplay.original_policy_version,
                      origPolicyObj?.name,
                      t
                    ),
                  })}
                </p>
              </div>

              <div className="tc-charcoal-surface rounded-xl border border-[#4e5668] p-4 text-[#f3f4f6] space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ec7442]">
                  {activeReplay.id === replays[0]?.id
                    ? t('latestRecheckTag', { version: activeReplay.replay_policy_version })
                    : t('selectedRecheckLabel')}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <RecommendationBadge
                    recommendation={activeReplay.replay_recommendation}
                    size="md"
                  />
                  <span className="text-xs text-[#d1d5db]">
                    {t('underRuleSet', {
                      name: translatePolicyName(
                        activeReplay.replay_policy_version,
                        replayPolicyObj?.name,
                        t
                      ),
                    })}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#f3f4f6]">
                  {t('latestRecheckSentence', {
                    label:
                      activeReplay.id === replays[0]?.id
                        ? t('latestRecheckTag', { version: activeReplay.replay_policy_version })
                        : t('selectedRecheckLabel'),
                    rec: formatRecommendationLabel(activeReplay.replay_recommendation, t),
                    name: translatePolicyName(
                      activeReplay.replay_policy_version,
                      replayPolicyObj?.name,
                      t
                    ),
                  })}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--tc-text)]">{plainSummary}</p>

            {/* Simple comparison of changed checks */}
            {changedDiffs.length > 0 && (
              <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-text-muted)]">
                  {t('checksThatChanged')}
                </div>
                <div className="divide-y divide-[var(--tc-border)]">
                  {changedDiffs.map((diff) => {
                    const isCritical = CRITICAL_RULE_IDS.has(diff.rule_id);
                    const tr = translateRuleDiff(
                      diff,
                      origPolicyObj,
                      replayPolicyObj,
                      t,
                      formatINR,
                      formatNumber
                    );
                    const syntheticCheck = {
                      rule_id: diff.rule_id,
                      rule_name: diff.rule_name,
                      status: diff.replay_status,
                      threshold_display: diff.replay_threshold,
                      observed_display: diff.observed_display,
                      explanation: '',
                      critical: isCritical,
                    };
                    return (
                      <div key={diff.rule_id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="text-xs font-medium text-[var(--tc-text)]">
                          {translateRuleExplanation(
                            syntheticCheck,
                            replayPolicyObj,
                            t,
                            formatINR,
                            formatNumber
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--tc-text-muted)]">
                          <span>{t('originalThresholdLabel', { threshold: tr.origThreshold })}</span>
                          <CheckStatusBadge status={diff.original_status} critical={isCritical} />
                          <ArrowRight className="h-3 w-3 text-[var(--tc-text-faint)]" />
                          <span>{t('newThresholdLabel', { threshold: tr.replayThreshold })}</span>
                          <CheckStatusBadge status={diff.replay_status} critical={isCritical} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-3.5 py-2.5 text-xs text-[var(--tc-text-soft)]">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tc-accent)]" />
              <span>
                <strong className="text-[var(--tc-text)]">{t('nextStepLabel')} </strong>
                {getNextStepGuidance(
                  activeReplay.replay_recommendation,
                  activeReplay.replay_conflicts,
                  activeReplay.replay_policy_checks,
                  hasTerms,
                  t
                )}
              </span>
            </div>

            <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tc-text)]">
                  <CalendarClock className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
                  {t('replayOutcomeTitle')}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {outcomeSummary && (
                    <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--tc-text-muted)]">
                      {t('ovPortfolioSummaryChip', {
                        eligible: formatNumber(outcomeSummary.disbursed_count),
                        withOutcome: formatNumber(outcomeSummary.disbursed_with_outcome_count),
                      })}
                    </span>
                  )}
                  <span className="rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tc-warn-text)]">
                    {t('outcomeSyntheticBadge')}
                  </span>
                </div>
              </div>

              {outcomes.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {outcomes.map((out) => {
                    const isPos =
                      out.outcome_type === 'ON_TIME_PAYMENT' || out.outcome_type === 'LOAN_REPAID';
                    const isMissed = out.outcome_type === 'MISSED_PAYMENT';
                    const cls = isPos
                      ? 'border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]'
                      : isMissed
                      ? 'border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]'
                      : 'border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]';
                    return (
                      <div
                        key={out.id}
                        className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-2.5 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${cls}`}
                          >
                            {out.outcome_type === 'LOAN_REPAID' ? (
                              <BadgeCheck className="h-3 w-3" />
                            ) : isPos ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : isMissed ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {translateOutcomeType(out.outcome_type, t)}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--tc-text-faint)]">
                            {t('outcomeObservedLabel')} {formatDate(out.observed_date)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--tc-text-muted)]">
                          {out.source_description}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs text-[var(--tc-text-muted)]">
                  <strong className="text-[var(--tc-text)]">{t('ctxNoRepaymentAvail')}:</strong>{' '}
                  {originalDecision.recommendation === 'REJECT'
                    ? t('ctxNoRepaymentRejected')
                    : application?.disbursement_status === 'DISBURSED'
                    ? t('ctxNoRepaymentDisbursedEmpty')
                    : t('ctxNoRepaymentNotDisbursed')}
                </div>
              )}

              <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed text-[var(--tc-text-muted)]">
                <li>
                  {t('replayOutcomeBullet1', {
                    orig: activeReplay.original_policy_version,
                    replay: activeReplay.replay_policy_version,
                  })}
                </li>
                <li>{t('replayOutcomeBullet2')}</li>
                <li>{t('replayOutcomeBullet3')}</li>
                <li className="font-medium text-[var(--tc-text-soft)]">
                  {t('replayOutcomeBullet4')}
                </li>
              </ul>
            </div>
          </div>

          {/* Expandable Full Rule-by-Rule Table */}
          <div className="rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAllRules((prev) => !prev)}
              aria-expanded={showAllRules}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm font-semibold text-[var(--tc-text)] hover:bg-[var(--tc-hover)]"
            >
              <span className="inline-flex items-center gap-2">
                {showAllRules ? (
                  <ChevronDown className="h-4 w-4 text-[var(--tc-accent)]" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-[var(--tc-text-faint)]" />
                )}
                {t('allRulesSideBySide', { count: formatNumber(activeReplay.rule_diffs.length) })}
              </span>
              <span className="text-xs font-normal text-[var(--tc-text-muted)]">
                {showAllRules ? t('hideTable') : t('seeAllRules')}
              </span>
            </button>

            {showAllRules && (
              <div className="tc-view-enter overflow-x-auto border-t border-[var(--tc-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--tc-subcard)] text-[11px] uppercase tracking-wider text-[var(--tc-text-faint)]">
                    <tr>
                      <th className="px-5 py-3">{t('colRule')}</th>
                      <th className="px-4 py-3">{t('colApplicantValue')}</th>
                      <th className="px-4 py-3">
                        {t('colOriginalCol', { version: activeReplay.original_policy_version })}
                      </th>
                      <th className="px-4 py-3">
                        {t('colRecheckCol', { version: activeReplay.replay_policy_version })}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tc-border)]">
                    {activeReplay.rule_diffs.map((diff) => {
                      const isCritical = CRITICAL_RULE_IDS.has(diff.rule_id);
                      const tr = translateRuleDiff(
                        diff,
                        origPolicyObj,
                        replayPolicyObj,
                        t,
                        formatINR,
                        formatNumber
                      );
                      return (
                        <tr
                          key={diff.rule_id}
                          className={`align-top ${diff.changed ? 'bg-[var(--tc-warn-bg)]' : ''}`}
                        >
                          <td className="px-5 py-3">
                            <div className="font-medium text-[var(--tc-text)]">
                              {getRulePlainName(diff.rule_id, diff.rule_name, t)}
                            </div>
                            <div className="text-[11px] text-[var(--tc-text-faint)]">
                              {getRuleTechnicalName(diff.rule_id, t)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-[var(--tc-text-soft)]">
                            {tr.observed}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <CheckStatusBadge status={diff.original_status} critical={isCritical} />
                              <span className="font-mono text-[11px] text-[var(--tc-text-faint)]">
                                {tr.origThreshold}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <CheckStatusBadge status={diff.replay_status} critical={isCritical} />
                              <span className="font-mono text-[11px] text-[var(--tc-text-faint)]">
                                {tr.replayThreshold}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Assessment Comparison */}
          <ApplicantAssessmentComparison
            original={originalDecision.assessment}
            replay={activeReplay.replay_assessment}
            application={application}
            origPolicy={origPolicyObj}
            replayPolicy={replayPolicyObj}
            evidence={evidence}
            origConflicts={originalDecision.conflicts}
            replayConflicts={activeReplay.replay_conflicts}
            origSufficiency={originalDecision.sufficiency}
            replaySufficiency={activeReplay.replay_sufficiency}
            origChecks={originalDecision.policy_checks}
            replayChecks={activeReplay.replay_policy_checks}
            origRecommendation={originalDecision.recommendation}
            replayRecommendation={activeReplay.replay_recommendation}
          />

          {/* Replay History */}
          {replays.length > 1 && (
            <div className="rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--tc-text-muted)] mb-3">
                <History className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
                {t('savedRecheckHistory', { count: formatNumber(replays.length) })}
              </div>
              <div className="flex flex-wrap gap-2">
                {replays.map((r, idx) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReplayId(r.id)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                      r.id === activeReplay.id
                        ? 'border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] text-[var(--tc-text)]'
                        : 'border-[var(--tc-border)] bg-[var(--tc-subcard)] text-[var(--tc-text-muted)] hover:border-[var(--tc-border-strong)]'
                    }`}
                  >
                    <div className="font-mono text-[11px] text-[var(--tc-accent)]">
                      {idx === 0 ? `${t('latestRecheckTag', { version: r.replay_policy_version })} → ` : `${r.replay_policy_version} → `}
                      {formatRecommendationLabel(r.replay_recommendation, t)}
                    </div>
                    <div className="text-[10px] text-[var(--tc-text-faint)]">
                      {formatDate(r.created_at, true)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Collapsed Technical Details */}
          <TechnicalDetails title={t('replayTechSummary')}>
            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 font-mono text-[11px]">
                <div>
                  <span className="text-[var(--tc-text-faint)]">{t('lblReplayId')}</span>{' '}
                  <span className="text-[var(--tc-text)]">{activeReplay.id}</span>
                </div>
                <div>
                  <span className="text-[var(--tc-text-faint)]">{t('lblOrigDecId')}</span>{' '}
                  <span className="text-[var(--tc-text)]">{activeReplay.original_decision_id}</span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--tc-text-muted)]">{activeReplay.change_summary}</p>
            </div>
          </TechnicalDetails>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--tc-border-strong)] bg-[var(--tc-panel)] p-10 text-center">
          <GitCompare className="mx-auto h-7 w-7 text-[var(--tc-accent)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--tc-text)]">{t('noReplaysYet')}</h3>
          <p className="mt-1 text-xs text-[var(--tc-text-muted)]">{t('noReplaysYetSub')}</p>
        </div>
      )}
    </div>
  );
};
