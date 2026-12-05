import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  GitCompare,
  Info,
  Plus,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type {
  ApplicationDetailResponse,
  OutcomeSummaryStats,
  OutcomeType,
  PolicyVersionInfo,
  VerificationStatus,
} from '../types';
import {
  CheckStatusBadge,
  RecommendationBadge,
  VerificationBadge,
} from '../components/StatusBadge';
import { InfoTip, TechnicalDetails } from '../components/InfoTip';
import { ApplicantAssessmentSection } from '../components/ApplicantAssessmentSection';
import { useI18n } from '../contexts/LanguageContext';
import type { TranslationKey } from '../i18n/en';
import {
  buildConciseOutcomeReason,
  formatRecommendationLabel,
  formatRuleObservedDisplay,
  formatRuleThresholdDisplay,
  getNextStepGuidance,
  getRulePlainName,
  translateContributor,
  translateEmploymentStatus,
  translateFactorLabel,
  translateFactorRationale,
  translateFieldName,
  translateOutcomeType,
  translateRuleExplanation,
  translateSourceName,
} from '../i18n/domainFormatters';

interface DecisionDetailViewProps {
  detail: ApplicationDetailResponse;
  policies: PolicyVersionInfo[];
  outcomeSummary?: OutcomeSummaryStats;
  onSwitchTab: (tab: 'graph' | 'replay' | 'audit') => void;
  onOutcomeRecorded: () => Promise<void>;
}

export const DecisionDetailView: React.FC<DecisionDetailViewProps> = ({
  detail,
  policies,
  outcomeSummary,
  onSwitchTab,
  onOutcomeRecorded,
}) => {
  const { t, formatINR, formatDate, formatNumber } = useI18n();
  const { application, decision, evidence, replays, outcomes, outcome_analysis: outcomeAnalysis } = detail;
  const latestReplay = replays[0] ?? null;

  const [showQualityBreakdown, setShowQualityBreakdown] = useState(false);
  const [showAllDetails, setShowAllDetails] = useState(false);
  const [inspectSource, setInspectSource] = useState<'latest' | 'original'>(
    latestReplay ? 'latest' : 'original'
  );

  // Day 1 Outcome & Disbursement Gating state
  const isDisbursed = application.disbursement_status === 'DISBURSED';
  const canDisburse = !isDisbursed && decision.recommendation === 'APPROVE';
  const [markingDisbursed, setMarkingDisbursed] = useState(false);
  const [outcomeFormOpen, setOutcomeFormOpen] = useState(false);
  const [outcomeType, setOutcomeType] = useState<OutcomeType>('ON_TIME_PAYMENT');
  const [observedDate, setObservedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sourceDescription, setSourceDescription] = useState('');
  const [outcomeNote, setOutcomeNote] = useState('');
  const [savingOutcome, setSavingOutcome] = useState(false);
  const [outcomeErrKey, setOutcomeErrKey] = useState<TranslationKey | null>(null);
  const [outcomeRawErr, setOutcomeRawErr] = useState<string | null>(null);

  const handleMarkDisbursed = async () => {
    setOutcomeErrKey(null);
    setOutcomeRawErr(null);
    setMarkingDisbursed(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.markDisbursed(application.id, today);
      await onOutcomeRecorded();
    } catch (err) {
      setOutcomeRawErr(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setMarkingDisbursed(false);
    }
  };

  const handleRecordOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    setOutcomeErrKey(null);
    setOutcomeRawErr(null);

    if (!observedDate || !/^\d{4}-\d{2}-\d{2}$/.test(observedDate.trim())) {
      setOutcomeErrKey('outcomeErrDate');
      return;
    }
    if (sourceDescription.trim().length < 2) {
      setOutcomeErrKey('outcomeErrSource');
      return;
    }

    setSavingOutcome(true);
    try {
      await api.recordOutcome(application.id, {
        outcome_type: outcomeType,
        observed_date: observedDate.trim(),
        source_description: sourceDescription.trim(),
        note: outcomeNote.trim() ? outcomeNote.trim() : undefined,
      });
      await onOutcomeRecorded();
      setSourceDescription('');
      setOutcomeNote('');
      setOutcomeFormOpen(false);
    } catch (err) {
      setOutcomeRawErr(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setSavingOutcome(false);
    }
  };

  useEffect(() => {
    setInspectSource(latestReplay ? 'latest' : 'original');
  }, [application.id, latestReplay?.id]);

  const statusPriority: Record<VerificationStatus, number> = {
    CONTRADICTED: 4,
    MISSING: 3,
    UNVERIFIED: 2,
    VERIFIED: 1,
  };
  const sourceMap = new Map<
    string,
    { id: string; name: string; type: string; status: VerificationStatus; age: number }
  >();
  for (const e of evidence) {
    const existing = sourceMap.get(e.source_id);
    if (!existing || statusPriority[e.verification_status] > statusPriority[existing.status]) {
      sourceMap.set(e.source_id, {
        id: e.source_id,
        name: e.source_name,
        type: e.source_type,
        status: e.verification_status,
        age: e.document_age_days,
      });
    }
  }
  const uniqueSources = Array.from(sourceMap.values());

  const origPolicyObj = policies.find((p) => p.version === decision.policy_version);
  const replayPolicyObj = latestReplay
    ? policies.find((p) => p.version === latestReplay.replay_policy_version)
    : undefined;

  const originalReason = buildConciseOutcomeReason({
    recommendation: decision.recommendation,
    policyVersion: decision.policy_version,
    policy: origPolicyObj,
    checks: decision.policy_checks,
    conflicts: decision.conflicts,
    t,
    formatINR,
    formatNumber,
  });

  const latestReplayReason = latestReplay
    ? buildConciseOutcomeReason({
        recommendation: latestReplay.replay_recommendation,
        policyVersion: latestReplay.replay_policy_version,
        policy: replayPolicyObj,
        checks: latestReplay.replay_policy_checks,
        conflicts: latestReplay.replay_conflicts,
        t,
        formatINR,
        formatNumber,
      })
    : '';

  const showingLatest = Boolean(latestReplay && inspectSource === 'latest');
  const activeChecks =
    showingLatest && latestReplay ? latestReplay.replay_policy_checks : decision.policy_checks;
  const activeConflicts =
    showingLatest && latestReplay ? latestReplay.replay_conflicts : decision.conflicts;
  const activeSufficiency =
    showingLatest && latestReplay ? latestReplay.replay_sufficiency : decision.sufficiency;
  const activeAssessment =
    showingLatest && latestReplay ? latestReplay.replay_assessment : decision.assessment;
  const activePolicyVersion =
    showingLatest && latestReplay ? latestReplay.replay_policy_version : decision.policy_version;
  const activePolicyObj = showingLatest ? replayPolicyObj : origPolicyObj;
  const activeRecommendation =
    showingLatest && latestReplay ? latestReplay.replay_recommendation : decision.recommendation;

  const currentRec = latestReplay ? latestReplay.replay_recommendation : decision.recommendation;
  const currentConflicts = latestReplay ? latestReplay.replay_conflicts : decision.conflicts;
  const currentChecks = latestReplay ? latestReplay.replay_policy_checks : decision.policy_checks;

  const missingRules = activeChecks.filter((r) => r.status === 'MISSING');
  const needsAttention = activeConflicts.length > 0 || missingRules.length > 0;
  const hasTermsForProposedEmi =
    application.interest_rate_annual != null && application.loan_term_months != null;
  const nextStep = getNextStepGuidance(
    currentRec,
    currentConflicts,
    currentChecks,
    hasTermsForProposedEmi,
    t
  );

  const formatConflictVal = (raw: string): string => {
    const cleaned = raw.replace(/,/g, '');
    const match = cleaned.match(/(\d+(?:\.\d+)?)/);
    if (/\/mo/i.test(raw) && match) {
      return formatINR(Number(match[1]), t('perMonthUnit'));
    }
    return raw;
  };

  return (
    <div className="space-y-6">
      {/* 1. What is the current result? & 2. Why did the system reach it? */}
      <section
        className={`tc-surface rounded-xl border border-[var(--tc-border)] border-l-4 bg-[var(--tc-card)] p-6 space-y-5 ${
          currentRec === 'APPROVE'
            ? 'border-l-[var(--tc-ok-text)]'
            : currentRec === 'HUMAN REVIEW'
            ? 'border-l-[var(--tc-warn-text)]'
            : 'border-l-[var(--tc-err-text)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--tc-text-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--tc-subcard)] px-2 py-0.5 font-mono text-[var(--tc-accent)] border border-[var(--tc-border)]">
              {application.id}
            </span>
            <span className="rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--tc-warn-text)]">
              {t('detailSampleTag')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[var(--tc-text-faint)]">
            <Clock className="h-3.5 w-3.5" />
            {formatDate(decision.created_at, true)}
          </span>
        </div>

        {/* Result row */}
        <div className="space-y-4">
          <div className="space-y-3">
            {latestReplay ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tc-text-muted)]">
                    {t('originalDecisionTag', { version: decision.policy_version })}
                  </div>
                  <RecommendationBadge recommendation={decision.recommendation} size="md" />
                  <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                    <strong className="text-[var(--tc-text-soft)]">
                      {t('originalDecisionReasonLabel')}{' '}
                    </strong>
                    {originalReason}
                  </p>
                </div>
                <div className="tc-charcoal-surface rounded-xl border border-[#4e5668] p-4 text-[#f3f4f6] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ec7442]">
                    {t('latestRecheckTag', { version: latestReplay.replay_policy_version })} ·{' '}
                    {t('currentStatusTag')}
                  </div>
                  <RecommendationBadge
                    recommendation={latestReplay.replay_recommendation}
                    size="md"
                  />
                  <p className="text-xs leading-relaxed text-[#e5e7eb]">
                    <strong className="text-[#ec7442]">{t('currentReasonLabel')} </strong>
                    {latestReplayReason}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-text-muted)]">
                    {t('originalDecisionTag', { version: decision.policy_version })}
                  </span>
                  <RecommendationBadge recommendation={decision.recommendation} size="lg" />
                  <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-2.5 py-1 font-mono text-xs text-[var(--tc-text-muted)]">
                    {t('ruleSetLabel')}: {decision.policy_version}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-text-muted)]">
                    {t('mainReasonLabel')}
                  </div>
                  <p className="max-w-3xl text-base leading-relaxed text-[var(--tc-text)]">
                    {originalReason}
                  </p>
                </div>
              </>
            )}

            {/* Key application facts + primary action */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[var(--tc-text-muted)]">
                <span>
                  {t('loanRequestedFact')}{' '}
                  <strong className="font-mono text-[var(--tc-text)]">
                    {formatINR(application.requested_amount)}
                  </strong>
                </span>
                <span>
                  {t('occupationFact')}{' '}
                  <strong className="text-[var(--tc-text)]">
                    {translateEmploymentStatus(application.employment_status, t)}
                  </strong>
                </span>
                <span>
                  {t('infoQualityFact')}{' '}
                  <strong className="font-mono text-[var(--tc-text)]">
                    {t('completeSupportedSuffix', { pct: formatNumber(activeSufficiency.score_pct) })}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSwitchTab('replay')}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--tc-accent)] transition hover:opacity-90"
              >
                <GitCompare className="h-3.5 w-3.5" />
                {latestReplay ? t('btnCompareReplay') : t('btnRecheckRules')}
              </button>
            </div>

            {/* Next step */}
            <div className="flex items-start gap-2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--tc-text-soft)]">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tc-accent)]" />
              <span>
                <strong className="text-[var(--tc-text)]">{t('nextStepLabel')} </strong>
                {nextStep}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Switcher when a replay exists */}
      {latestReplay && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-panel)] px-4 py-3 text-xs">
          <span className="text-[var(--tc-text-muted)]">
            {t('viewingDetailsFor')}{' '}
            <strong className="text-[var(--tc-text)]">
              {showingLatest
                ? t('latestRecheckTag', { version: latestReplay.replay_policy_version })
                : t('originalDecisionTag', { version: decision.policy_version })}
            </strong>
          </span>
          <div className="inline-flex rounded-lg border border-[var(--tc-border)] bg-[var(--tc-canvas)] p-0.5">
            <button
              type="button"
              onClick={() => setInspectSource('latest')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                showingLatest
                  ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]'
                  : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)]'
              }`}
            >
              {t('latestRecheckTag', { version: latestReplay.replay_policy_version })}
            </button>
            <button
              type="button"
              onClick={() => setInspectSource('original')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                !showingLatest
                  ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]'
                  : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)]'
              }`}
            >
              {t('originalDecisionTag', { version: decision.policy_version })}
            </button>
          </div>
        </div>
      )}

      {/* 3. What needs attention */}
      <section className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--tc-text)]">{t('whatNeedsAttention')}</h2>
            {latestReplay && (
              <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--tc-text-muted)]">
                {showingLatest
                  ? t('latestRecheckTag', { version: activePolicyVersion })
                  : t('originalDecisionTag', { version: activePolicyVersion })}
              </span>
            )}
          </div>
          {!needsAttention && activeChecks.every((r) => !(r.critical && r.status === 'FAIL')) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--tc-ok-text)]">
              <CheckCircle2 className="h-4 w-4" />
              {t('noMismatchesOrMissing')}
            </span>
          )}
        </div>

        {!needsAttention && activeChecks.every((r) => !(r.critical && r.status === 'FAIL')) ? (
          <p className="text-xs text-[var(--tc-text-muted)]">{t('allRequiredMatch')}</p>
        ) : (
          <div className="space-y-3">
            {activeChecks
              .filter((r) => r.critical && r.status === 'FAIL')
              .map((failRule) => (
                <div
                  key={`fail-${failRule.rule_id}`}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] p-4 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tc-err-text)]" />
                    <div className="space-y-1">
                      <div className="font-semibold text-[var(--tc-err-text)]">
                        {getRulePlainName(failRule.rule_id, failRule.rule_name, t)}
                      </div>
                      <p className="leading-relaxed text-[var(--tc-text)]">
                        {translateRuleExplanation(
                          failRule,
                          activePolicyObj,
                          t,
                          formatINR,
                          formatNumber
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-[var(--tc-err-border)] bg-[var(--tc-subcard)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--tc-err-text)]">
                    {latestReplay
                      ? showingLatest
                        ? t('latestRecheckTag', { version: activePolicyVersion })
                        : t('originalDecisionTag', { version: activePolicyVersion })
                      : activePolicyVersion}
                  </span>
                </div>
              ))}
            {activeConflicts.map((c) => {
              const fieldLabel = translateFieldName(c.field_name, t);
              const srcA = translateSourceName(c.source_a_label, t);
              const srcB = translateSourceName(c.source_b_label, t);
              const valA = formatConflictVal(c.source_a_value);
              const valB = formatConflictVal(c.source_b_value);

              return (
                <div
                  key={c.id}
                  className="rounded-lg border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--tc-err-text)]">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>{t('mismatchTitle', { field: fieldLabel })}</span>
                    </div>
                    <span className="rounded border border-[var(--tc-err-border)] bg-[var(--tc-subcard)] px-2 py-0.5 text-[11px] font-medium text-[var(--tc-err-text)]">
                      {t('needsStaffReviewBadge')}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--tc-text)]">
                    {t('mismatchSentence', { field: fieldLabel, srcA, valA, srcB, valB })}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                      <div className="text-[11px] text-[var(--tc-text-faint)]">{srcA}</div>
                      <div className="mt-0.5 font-mono font-semibold text-[var(--tc-text)]">
                        {valA}
                      </div>
                    </div>
                    <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                      <div className="text-[11px] text-[var(--tc-text-faint)]">{srcB}</div>
                      <div className="mt-0.5 font-mono font-semibold text-[var(--tc-err-text)]">
                        {valB}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {missingRules.map((m) => (
              <div
                key={m.rule_id}
                className="flex items-start gap-3 rounded-lg border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] p-4 text-xs"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tc-warn-text)]" />
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--tc-warn-text)]">
                    {t('missingInfoPrefix')}{' '}
                    {formatRuleObservedDisplay(m.rule_id, m.observed_display, t, formatINR, formatNumber)}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--tc-text-soft)]">
                    {t('missingInfoStaffNote')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Key Assessment Values */}
      <ApplicantAssessmentSection
        assessment={activeAssessment}
        application={application}
        policy={activePolicyObj}
        evidence={evidence}
        conflicts={activeConflicts}
        sufficiency={activeSufficiency}
        checks={activeChecks}
        recommendation={activeRecommendation}
        title={
          latestReplay
            ? showingLatest
              ? t('keyAssessmentLatestTitle', { version: activePolicyVersion })
              : t('keyAssessmentOrigTitle', { version: activePolicyVersion })
            : t('keyAssessmentTitle')
        }
      />

      {/* Expandable Information Quality Factor Breakdown */}
      <div className="rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowQualityBreakdown((prev) => !prev)}
          aria-expanded={showQualityBreakdown}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-[var(--tc-text)] hover:bg-[var(--tc-hover)]"
        >
          <span className="inline-flex items-center gap-2">
            {showQualityBreakdown ? (
              <ChevronDown className="h-4 w-4 text-[var(--tc-accent)]" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[var(--tc-text-faint)]" />
            )}
            {t('seeQualityBreakdown', { pct: formatNumber(activeSufficiency.score_pct) })}
          </span>
          <span className="text-[11px] text-[var(--tc-text-muted)]">
            {showQualityBreakdown ? t('hideBreakdown') : t('seeDetails')}
          </span>
        </button>

        {showQualityBreakdown && (
          <div className="tc-view-enter border-t border-[var(--tc-border)] p-5 space-y-4">
            <div className="flex items-start gap-2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] p-3 text-xs text-[var(--tc-text-muted)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tc-accent)]" />
              <span>{t('qualityScoreNote')}</span>
            </div>

            <div className="space-y-3">
              {activeSufficiency.factors.map((f) => {
                const rawPct = Math.round(f.raw_score * 100);
                return (
                  <div key={f.factor} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--tc-text)]">
                        {translateFactorLabel(f.factor, t)}{' '}
                        <span className="font-mono text-[var(--tc-text-faint)]">
                          · {t('weightLabel', { pct: formatNumber(Math.round(f.weight * 100)) })}
                        </span>
                      </span>
                      <span className="font-mono text-[var(--tc-text-muted)]">
                        {formatNumber(rawPct)}% →{' '}
                        {t('ptsLabel', { pts: formatNumber(Math.round(f.weighted_contribution * 100)) })}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--tc-subcard)] border border-[var(--tc-border)]">
                      <div
                        className="h-full"
                        style={{
                          width: `${rawPct}%`,
                          backgroundColor:
                            rawPct >= 75
                              ? 'var(--tc-ok-text)'
                              : rawPct >= 45
                              ? 'var(--tc-warn-text)'
                              : 'var(--tc-err-text)',
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--tc-text-muted)]">
                      {translateFactorRationale(f.factor, f.rationale, t)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Rule Checks */}
      <section className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
        <div className="border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/50 px-5 py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--tc-text)]">
              {t('ruleChecksTitle', {
                label: latestReplay
                  ? showingLatest
                    ? t('latestRecheckTag', { version: activePolicyVersion })
                    : t('originalDecisionTag', { version: activePolicyVersion })
                  : `${t('ruleSetLabel')}: ${activePolicyVersion}`,
              })}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--tc-text-muted)]">
              {t('ruleChecksSubtitle')}
            </p>
          </div>
        </div>
        <div className="divide-y divide-[var(--tc-border)]">
          {activeChecks.map((rule) => (
            <div
              key={rule.rule_id}
              className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[var(--tc-hover)]/45 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <CheckStatusBadge status={rule.status} critical={rule.critical} />
                  <span className="text-sm font-medium text-[var(--tc-text)]">
                    {getRulePlainName(rule.rule_id, rule.rule_name, t)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                  {translateRuleExplanation(rule, activePolicyObj, t, formatINR, formatNumber)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 shrink-0 text-xs font-mono sm:w-72">
                <div>
                  <div className="text-[10px] uppercase text-[var(--tc-text-faint)]">
                    {t('colRequirement')}
                  </div>
                  <div className="mt-0.5 text-[var(--tc-text-muted)]">
                    {formatRuleThresholdDisplay(
                      rule.rule_id,
                      rule.threshold_display,
                      activePolicyObj,
                      t,
                      formatINR,
                      formatNumber
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[var(--tc-text-faint)]">
                    {t('colApplicantVal')}
                  </div>
                  <div className="mt-0.5 text-[var(--tc-text)] font-semibold">
                    {formatRuleObservedDisplay(
                      rule.rule_id,
                      rule.observed_display,
                      t,
                      formatINR,
                      formatNumber
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Where did the information come from? */}
      <section className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
        <div className="border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/50 px-5 py-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tc-text)]">
              {t('sourcesSectionTitle')}
              <InfoTip text={t('sourcesSectionTip')} />
            </h2>
            <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
              {t('sourcesSectionSub')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSwitchTab('graph')}
            className="shrink-0 text-xs font-medium text-[var(--tc-accent)] hover:underline"
          >
            {t('openGraphLink')}
          </button>
        </div>

        <div className="tc-stagger p-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {uniqueSources.map((src) => (
            <div
              key={src.id}
              className="tc-card-interactive flex items-center justify-between rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="font-medium text-[var(--tc-text)]">
                  {translateSourceName(src.name, t)}
                </div>
                <div className="text-[11px] text-[var(--tc-text-faint)]">
                  {src.age === 0 ? t('enteredOnForm') : t('daysAgo', { days: formatNumber(src.age) })}
                </div>
              </div>
              <VerificationBadge status={src.status} sourceType={src.type} />
            </div>
          ))}
        </div>

        <div className="border-t border-[var(--tc-border)]">
          <button
            type="button"
            onClick={() => setShowAllDetails((prev) => !prev)}
            aria-expanded={showAllDetails}
            className="flex w-full items-center justify-between px-5 py-3 text-left text-xs font-medium text-[var(--tc-text-muted)] hover:bg-[var(--tc-hover)] hover:text-[var(--tc-text)]"
          >
            <span className="inline-flex items-center gap-2">
              {showAllDetails ? (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--tc-text-faint)]" />
              )}
              <FileText className="h-3.5 w-3.5" />
              {t('supportingItemsToggle', { count: formatNumber(evidence.length) })}
            </span>
            <span className="text-[11px]">
              {showAllDetails ? t('hideDetails') : t('seeDetails')}
            </span>
          </button>

          {showAllDetails && (
            <div className="tc-view-enter overflow-x-auto border-t border-[var(--tc-border)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--tc-subcard)] text-[11px] uppercase tracking-wider text-[var(--tc-text-faint)]">
                  <tr>
                    <th className="px-5 py-3">{t('colItem')}</th>
                    <th className="px-4 py-3">{t('colValue')}</th>
                    <th className="px-4 py-3">{t('colWhereFrom')}</th>
                    <th className="px-4 py-3">{t('colSourceStatus')}</th>
                    <th className="px-5 py-3">{t('colNotes')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tc-border)]">
                  {evidence.map((ev) => (
                    <tr key={ev.id} className="align-top hover:bg-[var(--tc-hover)]">
                      <td className="px-5 py-3 font-medium text-[var(--tc-text)]">
                        {translateFieldName(ev.field_name, t)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[var(--tc-text)] whitespace-nowrap">
                        {ev.verification_status === 'MISSING' || /^not\s+provided$/i.test(ev.field_value.trim())
                          ? t('srcNotProvided')
                          : ev.field_name === 'requested_amount' ||
                            ev.field_name === 'monthly_income' ||
                            ev.field_name === 'existing_monthly_emi'
                          ? ev.numeric_value !== null
                            ? formatINR(
                                ev.numeric_value,
                                ev.field_name === 'requested_amount' ? '' : t('perMonthUnit')
                              )
                            : formatConflictVal(ev.field_value)
                          : ev.field_name === 'credit_score' && ev.numeric_value !== null
                          ? formatNumber(ev.numeric_value)
                          : ev.field_name === 'employment_status'
                          ? translateEmploymentStatus(ev.field_value, t)
                          : ev.field_value}
                      </td>
                      <td className="px-4 py-3 text-[var(--tc-text-muted)]">
                        {translateSourceName(ev.source_name, t)}
                      </td>
                      <td className="px-4 py-3">
                        <VerificationBadge
                          status={ev.verification_status}
                          sourceType={ev.source_type}
                        />
                      </td>
                      <td className="px-5 py-3 leading-relaxed text-[var(--tc-text-muted)] max-w-md">
                        {ev.extracted_summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Post-decision fictional outcome records (strict disbursement gating + append-only log) */}
      <section className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
        <div className="border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/50 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tc-text)]">
                {t('outcomeSectionTitle')}
                <InfoTip text={t('outcomeSectionTip')} />
              </h2>
              {isDisbursed ? (
                <span className="inline-flex items-center gap-1 rounded border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--tc-ok-text)]">
                  <CheckCircle2 className="h-3 w-3" />
                  {t('disbStatusDisbursed')}
                  {application.disbursed_at
                    ? ` · ${t('disbSinceLabel', { date: formatDate(application.disbursed_at) })}`
                    : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-2 py-0.5 text-[11px] font-medium text-[var(--tc-text-muted)]">
                  {t('disbStatusNotDisbursed')}
                </span>
              )}
              <span className="rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tc-warn-text)]">
                {t('outcomeSyntheticBadge')}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
              {t('outcomeSectionSub')}
            </p>
          </div>
          {isDisbursed ? (
            <button
              type="button"
              onClick={() => {
                setOutcomeErrKey(null);
                setOutcomeRawErr(null);
                setOutcomeFormOpen((prev) => !prev);
              }}
              aria-expanded={outcomeFormOpen}
              className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[var(--tc-accent-btn)] px-3.5 py-2 text-xs font-semibold text-[var(--tc-accent-btn-text)] transition hover:bg-[var(--tc-accent-btn-hover)] shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {outcomeFormOpen ? t('outcomeBtnClose') : t('outcomeBtnOpen')}
            </button>
          ) : canDisburse ? (
            <button
              type="button"
              onClick={handleMarkDisbursed}
              disabled={markingDisbursed}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--tc-accent)] transition hover:opacity-90 disabled:opacity-50 shrink-0"
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              {markingDisbursed ? t('disbMarkingBtn') : t('disbMarkBtn')}
            </button>
          ) : null}
        </div>

        <div className="p-5 space-y-4">
          {/* Day 2 Descriptive Outcome Context & Possible Contributing Factors */}
          <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                {t('ctxTitle')}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {outcomeSummary && (
                  <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--tc-text-muted)]">
                    {t('ovPortfolioSummaryChip', {
                      eligible: formatNumber(outcomeSummary.disbursed_count),
                      withOutcome: formatNumber(outcomeSummary.disbursed_with_outcome_count),
                    })}
                  </span>
                )}
              </div>
            </div>

            {outcomes.length > 0 && outcomeAnalysis?.latest_outcome ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-2.5">
                    <div className="text-[11px] text-[var(--tc-text-faint)]">
                      {t('ctxOrigDecisionLbl')}
                    </div>
                    <div className="mt-1 font-semibold text-[var(--tc-text)]">
                      {formatRecommendationLabel(decision.recommendation, t)}{' '}
                      <span className="font-mono text-[11px] text-[var(--tc-text-muted)]">
                        ({decision.policy_version})
                      </span>
                    </div>
                  </div>
                  <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-2.5">
                    <div className="text-[11px] text-[var(--tc-text-faint)]">
                      {t('ctxLatestOutcomeLbl')}
                    </div>
                    <div className="mt-1 font-semibold text-[var(--tc-text)]">
                      {translateOutcomeType(outcomeAnalysis.latest_outcome.outcome_type, t)}
                    </div>
                    <div className="text-[11px] text-[var(--tc-text-muted)]">
                      {formatDate(outcomeAnalysis.latest_outcome.observed_date)} ·{' '}
                      {outcomeAnalysis.latest_outcome.source_description}
                    </div>
                  </div>
                  <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-2.5">
                    <div className="text-[11px] text-[var(--tc-text-faint)]">
                      {t('ctxDisbursedStatusLbl')}
                    </div>
                    <div
                      className={`mt-1 font-semibold ${
                        isDisbursed ? 'text-[var(--tc-ok-text)]' : 'text-[var(--tc-text-muted)]'
                      }`}
                    >
                      {isDisbursed ? t('disbStatusDisbursed') : t('disbStatusNotDisbursed')}
                    </div>
                    {application.disbursed_at && (
                      <div className="font-mono text-[11px] text-[var(--tc-text-muted)]">
                        {formatDate(application.disbursed_at)}
                      </div>
                    )}
                  </div>
                  <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-2.5">
                    <div className="text-[11px] text-[var(--tc-text-faint)]">
                      {t('ctxHistoryLbl')}
                    </div>
                    <div className="mt-1 text-[var(--tc-text-soft)]">
                      {outcomeAnalysis.has_enough_history
                        ? t('ctxHistoryEnough', { count: formatNumber(outcomes.length) })
                        : t('ctxHistoryNone')}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[var(--tc-text-muted)]">{t('ctxDescriptiveNote')}</p>

                {/* Traceable findings from the original review */}
                <div className="border-t border-[var(--tc-border)] pt-3 space-y-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--tc-text)]">
                      <span>{t('attrTitle')}</span>
                      <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--tc-text-muted)]">
                        {t('originalDecisionTag', { version: decision.policy_version })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--tc-text-muted)]">{t('attrSub')}</p>
                  </div>

                  {!outcomeAnalysis.possible_contributors.length ? (
                    <div className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-3 text-xs space-y-1">
                      <span className="inline-flex items-center rounded border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-2 py-0.5 text-[11px] font-semibold text-[var(--tc-text-muted)]">
                        {t('attrInsufficientBadge')}
                      </span>
                      <p className="text-[var(--tc-text-soft)] leading-relaxed">
                        {t('attrInsufficient')}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {outcomeAnalysis.possible_contributors.map((item, idx) => {
                        const tr = translateContributor(item, t);
                        const badgeStyle =
                          item.category === 'conflict'
                            ? 'border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]'
                            : item.category === 'insufficient'
                            ? 'border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] text-[var(--tc-text-muted)]'
                            : 'border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]';
                        return (
                          <div
                            key={`${item.detail_code}-${item.related_id}-${idx}`}
                            className="rounded border border-[var(--tc-border)] bg-[var(--tc-card)] p-3 text-xs space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                              >
                                {tr.badge}
                              </span>
                              <span className="font-mono text-[11px] text-[var(--tc-text-faint)]">
                                {t('attrRelatedRecordLbl')} {tr.relatedDisplay}
                              </span>
                            </div>
                            <p className="text-[var(--tc-text-soft)] leading-relaxed">
                              {tr.explanation}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                <div className="font-semibold text-[var(--tc-text)]">
                  {t('ctxNoRepaymentAvail')}
                </div>
                <p className="text-[var(--tc-text-muted)]">
                  {decision.recommendation === 'REJECT'
                    ? t('ctxNoRepaymentRejected')
                    : isDisbursed
                    ? t('ctxNoRepaymentDisbursedEmpty')
                    : t('ctxNoRepaymentNotDisbursed')}
                </p>
                <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-[var(--tc-text-faint)]">
                  <span>
                    {t('ctxOrigDecisionLbl')}{' '}
                    <strong className="text-[var(--tc-text-soft)]">
                      {formatRecommendationLabel(decision.recommendation, t)} ({decision.policy_version})
                    </strong>
                  </span>
                  <span>
                    {t('ctxDisbursedStatusLbl')}{' '}
                    <strong className="text-[var(--tc-text-soft)]">
                      {isDisbursed ? t('disbStatusDisbursed') : t('disbStatusNotDisbursed')}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {!isDisbursed && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-3.5 py-2.5 text-xs text-[var(--tc-text-muted)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tc-accent)]" />
              <span>{canDisburse ? t('disbApprovePrompt') : t('disbBlockedReason')}</span>
            </div>
          )}

          {!outcomeFormOpen && outcomeRawErr && (
            <div className="rounded border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-3 py-2 text-xs text-[var(--tc-err-text)]">
              {outcomeRawErr}
            </div>
          )}

          {isDisbursed && outcomeFormOpen && (
            <form
              onSubmit={handleRecordOutcome}
              noValidate
              className="tc-view-enter rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-subcard)] p-4 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                  {t('outcomeFormTitle')}
                </h3>
                <span className="rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tc-warn-text)]">
                  {t('outcomeSyntheticBadge')}
                </span>
              </div>

              {(outcomeErrKey || outcomeRawErr) && (
                <div className="rounded border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-3 py-2 text-xs text-[var(--tc-err-text)]">
                  {outcomeErrKey ? t(outcomeErrKey) : outcomeRawErr}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1">
                    {t('outcomeFldType')}
                  </label>
                  <select
                    value={outcomeType}
                    onChange={(e) => setOutcomeType(e.target.value as OutcomeType)}
                    className="w-full rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs text-[var(--tc-text)] focus:border-[var(--tc-accent)] focus:outline-none"
                  >
                    <option value="ON_TIME_PAYMENT">{t('outcomeTypeOnTime')}</option>
                    <option value="MISSED_PAYMENT">{t('outcomeTypeMissed')}</option>
                    <option value="LOAN_REPAID">{t('outcomeTypeRepaid')}</option>
                    <option value="DEFAULT_RECORDED">{t('outcomeTypeDefault')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1">
                    {t('outcomeFldDate')}
                  </label>
                  <input
                    type="date"
                    value={observedDate}
                    onChange={(e) => setObservedDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs font-mono text-[var(--tc-text)] focus:border-[var(--tc-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1">
                    {t('outcomeFldSource')}
                  </label>
                  <input
                    type="text"
                    value={sourceDescription}
                    onChange={(e) => setSourceDescription(e.target.value)}
                    placeholder={t('outcomePhSource')}
                    className="w-full rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs text-[var(--tc-text)] placeholder-[var(--tc-text-faint)] focus:border-[var(--tc-accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1">
                  {t('outcomeFldNote')}
                </label>
                <textarea
                  rows={2}
                  value={outcomeNote}
                  onChange={(e) => setOutcomeNote(e.target.value)}
                  placeholder={t('outcomePhNote')}
                  className="w-full rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs text-[var(--tc-text)] placeholder-[var(--tc-text-faint)] focus:border-[var(--tc-accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOutcomeFormOpen(false)}
                  className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-1.5 text-xs font-medium text-[var(--tc-text-muted)] hover:text-[var(--tc-text)]"
                >
                  {t('cancelBtn')}
                </button>
                <button
                  type="submit"
                  disabled={savingOutcome}
                  className="rounded-lg bg-[var(--tc-accent-btn)] px-4 py-1.5 text-xs font-semibold text-[var(--tc-accent-btn-text)] transition hover:bg-[var(--tc-accent-btn-hover)] disabled:opacity-50"
                >
                  {savingOutcome ? t('outcomeSavingBtn') : t('outcomeSaveBtn')}
                </button>
              </div>
            </form>
          )}

          {isDisbursed && outcomes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] p-5 text-center">
              <p className="text-xs font-medium text-[var(--tc-text)]">{t('outcomeEmptyTitle')}</p>
              <p className="mt-1 text-xs text-[var(--tc-text-muted)]">{t('outcomeEmptySub')}</p>
            </div>
          ) : outcomes.length > 0 ? (
            <div className="space-y-2.5">
              {outcomes.map((out) => {
                const isPositive =
                  out.outcome_type === 'ON_TIME_PAYMENT' || out.outcome_type === 'LOAN_REPAID';
                const isMissed = out.outcome_type === 'MISSED_PAYMENT';
                const badgeClass = isPositive
                  ? 'border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]'
                  : isMissed
                  ? 'border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]'
                  : 'border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]';

                return (
                  <div
                    key={out.id}
                    className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                        >
                          {out.outcome_type === 'LOAN_REPAID' ? (
                            <BadgeCheck className="h-3.5 w-3.5" />
                          ) : isPositive ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : isMissed ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          {translateOutcomeType(out.outcome_type, t)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[var(--tc-text-muted)]">
                        <span>
                          {t('outcomeObservedLabel')} {formatDate(out.observed_date)}
                        </span>
                        <span className="text-[var(--tc-text-faint)]">
                          {t('outcomeRecordedLabel')} {formatDate(out.recorded_at, true)}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-[var(--tc-text-soft)]">
                      <span className="font-medium text-[var(--tc-text-muted)]">
                        {t('outcomeSourceLabel')}{' '}
                      </span>
                      {out.source_description}
                    </div>

                    {out.note && (
                      <p className="text-xs text-[var(--tc-text-muted)] leading-relaxed">
                        {out.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* Collapsed-by-default Technical Details */}
      <TechnicalDetails title={t('technicalDetailsSummary')}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[11px]">
            <div>
              <span className="text-[var(--tc-text-faint)]">{t('lblAppId')}</span>{' '}
              <span className="text-[var(--tc-text)]">{application.id}</span>
            </div>
            <div>
              <span className="text-[var(--tc-text-faint)]">{t('lblOrigDecId')}</span>{' '}
              <span className="text-[var(--tc-text)]">{decision.id}</span>
            </div>
            <div>
              <span className="text-[var(--tc-text-faint)]">{t('lblRuleSetId')}</span>{' '}
              <span className="text-[var(--tc-accent)]">{decision.policy_version}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[10px]">
            {decision.policy_checks.map((r) => (
              <span
                key={r.rule_id}
                className="rounded border border-[var(--tc-border)] bg-[var(--tc-canvas)] px-2 py-0.5"
              >
                {r.rule_id}: {r.status}
              </span>
            ))}
            {evidence.map((e) => (
              <span
                key={e.id}
                className="rounded border border-[var(--tc-border)] bg-[var(--tc-canvas)] px-2 py-0.5 text-[var(--tc-text-faint)]"
              >
                {e.id} ← {e.source_id}
              </span>
            ))}
            {outcomes.map((o) => (
              <span
                key={o.id}
                className="rounded border border-[var(--tc-border)] bg-[var(--tc-canvas)] px-2 py-0.5 text-[var(--tc-text-faint)]"
              >
                {o.id} ({o.outcome_type})
              </span>
            ))}
          </div>
          <p className="text-[11px] text-[var(--tc-text-faint)]">{t('lblEngineNote')}</p>
        </div>
      </TechnicalDetails>
    </div>
  );
};
