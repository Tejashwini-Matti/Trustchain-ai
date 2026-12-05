import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  FileSearch,
  Scale,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  ApplicantAssessment,
  ApplicationRecord,
  AssessmentDimension,
  ConflictItem,
  EvidenceItem,
  PolicyCheckResult,
  PolicyVersionInfo,
  Recommendation,
  SufficiencyBreakdown,
} from '../types';
import { InfoTip } from './InfoTip';
import { useI18n } from '../contexts/LanguageContext';
import { localizeAssessmentDimension } from '../i18n/domainFormatters';

const DIMENSION_ICONS: Record<AssessmentDimension['key'], React.ReactNode> = {
  payment_affordability: <Wallet className="h-4 w-4 text-[var(--tc-accent)]" />,
  income_consistency: <Scale className="h-4 w-4 text-[var(--tc-accent)]" />,
  credit_information: <CreditCard className="h-4 w-4 text-[var(--tc-accent)]" />,
  evidence_quality: <FileSearch className="h-4 w-4 text-[var(--tc-accent)]" />,
};

const DimensionStatusPill: React.FC<{
  status: string;
  tone: AssessmentDimension['tone'];
}> = ({ status, tone }) => {
  if (tone === 'positive') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--tc-ok-text)]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {status}
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--tc-warn-text)]">
        <AlertTriangle className="h-3.5 w-3.5" />
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--tc-err-text)]">
      <XCircle className="h-3.5 w-3.5" />
      {status}
    </span>
  );
};

interface ApplicantAssessmentSectionProps {
  assessment: ApplicantAssessment;
  title?: string;
  application?: ApplicationRecord;
  policy?: PolicyVersionInfo;
  evidence?: EvidenceItem[];
  conflicts?: ConflictItem[];
  sufficiency?: SufficiencyBreakdown;
  checks?: PolicyCheckResult[];
  recommendation?: Recommendation;
}

export const ApplicantAssessmentSection: React.FC<ApplicantAssessmentSectionProps> = ({
  assessment,
  title,
  application,
  policy,
  evidence,
  conflicts,
  sufficiency,
  checks,
  recommendation,
}) => {
  const { t, formatINR, formatNumber } = useI18n();

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--tc-text)]">
            {title ?? t('keyAssessmentTitle')}
          </h2>
          <p className="text-xs text-[var(--tc-text-muted)]">{t('assessmentDisclaimer')}</p>
        </div>
        <span className="self-start rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-2.5 py-1 font-mono text-xs text-[var(--tc-text-muted)]">
          {t('ruleSetLabel')}: {assessment.policy_version}
        </span>
      </div>

      <div className="tc-stagger grid grid-cols-1 gap-4 lg:grid-cols-2">
        {assessment.dimensions.map((rawDim) => {
          const dim = localizeAssessmentDimension({
            dim: rawDim,
            application,
            policy,
            evidence,
            conflicts,
            sufficiency,
            checks,
            recommendation,
            t,
            formatINR,
            formatNumber,
          });
          return (
            <div
              key={dim.key}
              className={`tc-card-interactive tc-surface flex flex-col justify-between rounded-xl border border-[var(--tc-border)] border-t-2 bg-[var(--tc-card)] p-5 space-y-3.5 ${
                dim.tone === 'positive'
                  ? 'border-t-[var(--tc-ok-text)]'
                  : dim.tone === 'warning'
                  ? 'border-t-[var(--tc-warn-text)]'
                  : 'border-t-[var(--tc-err-text)]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tc-accent-soft)] ring-1 ring-inset ring-[var(--tc-accent-border)] shrink-0">
                      {DIMENSION_ICONS[dim.key]}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--tc-text)]">{dim.title}</h3>
                    <InfoTip text={dim.helpTip} label={dim.title} />
                  </div>
                  <DimensionStatusPill status={dim.status} tone={dim.tone} />
                </div>

                {dim.metrics.length > 0 && (
                  <dl className="grid grid-cols-1 gap-1 text-xs rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-3.5 py-2.5">
                    {dim.metrics.map((m) => (
                      <div
                        key={m.label}
                        className="flex items-baseline justify-between gap-3 border-b border-[var(--tc-border)] py-1.5 last:border-b-0"
                      >
                        <dt className="text-[var(--tc-text-muted)]">
                          {m.label}
                          {m.secondary_label && (
                            <span className="ml-1.5 text-[11px] text-[var(--tc-text-faint)]">
                              ({m.secondary_label})
                            </span>
                          )}
                        </dt>
                        <dd className="shrink-0 text-right font-mono font-medium text-[var(--tc-text)]">
                          {m.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="space-y-1.5 text-xs leading-relaxed text-[var(--tc-text-muted)]">
                  <div>
                    <span className="font-semibold text-[var(--tc-text-soft)]">
                      {t('lblWhereItCameFrom')}{' '}
                    </span>
                    {dim.sources.join(', ')}
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--tc-text-soft)]">
                      {t('lblRuleChecked')}{' '}
                    </span>
                    {dim.comparison}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--tc-text-soft)]">{dim.explanation}</p>
              </div>

              <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--tc-text-muted)]">
                <span className="font-semibold text-[var(--tc-text)]">{t('lblHowAffected')} </span>
                {dim.impact_summary}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

interface ApplicantAssessmentComparisonProps {
  original: ApplicantAssessment;
  replay: ApplicantAssessment;
  application?: ApplicationRecord;
  origPolicy?: PolicyVersionInfo;
  replayPolicy?: PolicyVersionInfo;
  evidence?: EvidenceItem[];
  origConflicts?: ConflictItem[];
  replayConflicts?: ConflictItem[];
  origSufficiency?: SufficiencyBreakdown;
  replaySufficiency?: SufficiencyBreakdown;
  origChecks?: PolicyCheckResult[];
  replayChecks?: PolicyCheckResult[];
  origRecommendation?: Recommendation;
  replayRecommendation?: Recommendation;
}

export const ApplicantAssessmentComparison: React.FC<ApplicantAssessmentComparisonProps> = ({
  original,
  replay,
  application,
  origPolicy,
  replayPolicy,
  evidence,
  origConflicts,
  replayConflicts,
  origSufficiency,
  replaySufficiency,
  origChecks,
  replayChecks,
  origRecommendation,
  replayRecommendation,
}) => {
  const { t, formatINR, formatNumber } = useI18n();
  const replayMap = new Map(replay.dimensions.map((d) => [d.key, d]));

  return (
    <section className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
      <div className="border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/50 px-5 py-4">
        <h3 className="text-sm font-semibold text-[var(--tc-text)]">{t('assessmentCompTitle')}</h3>
        <p className="text-xs text-[var(--tc-text-muted)]">
          {t('assessmentCompSub', {
            orig: original.policy_version,
            replay: replay.policy_version,
          })}
        </p>
      </div>

      <div className="divide-y divide-[var(--tc-border)]">
        {original.dimensions.map((rawOrigDim) => {
          const rawRepDim = replayMap.get(rawOrigDim.key);
          if (!rawRepDim) return null;

          const origDim = localizeAssessmentDimension({
            dim: rawOrigDim,
            application,
            policy: origPolicy,
            evidence,
            conflicts: origConflicts,
            sufficiency: origSufficiency,
            checks: origChecks,
            recommendation: origRecommendation,
            t,
            formatINR,
            formatNumber,
          });
          const repDim = localizeAssessmentDimension({
            dim: rawRepDim,
            application,
            policy: replayPolicy,
            evidence,
            conflicts: replayConflicts,
            sufficiency: replaySufficiency,
            checks: replayChecks,
            recommendation: replayRecommendation,
            t,
            formatINR,
            formatNumber,
          });

          return (
            <div
              key={origDim.key}
              className={`p-5 space-y-3 ${
                origDim.status !== repDim.status ? 'bg-[var(--tc-warn-bg)]' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {DIMENSION_ICONS[origDim.key]}
                  <span className="text-sm font-semibold text-[var(--tc-text)]">{origDim.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <DimensionStatusPill status={origDim.status} tone={origDim.tone} />
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--tc-text-faint)]" />
                  <DimensionStatusPill status={repDim.status} tone={repDim.tone} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-3 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--tc-text-faint)]">
                    {t('originalDecisionTag', { version: original.policy_version })}
                  </div>
                  <div className="font-medium leading-relaxed text-[var(--tc-text)]">
                    {origDim.comparison}
                  </div>
                  <p className="leading-relaxed text-[var(--tc-text-muted)]">{origDim.impact_summary}</p>
                </div>
                <div className="rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-subcard)] p-3 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--tc-accent)]">
                    {t('latestRecheckTag', { version: replay.policy_version })}
                  </div>
                  <div className="font-medium leading-relaxed text-[var(--tc-text)]">
                    {repDim.comparison}
                  </div>
                  <p className="leading-relaxed text-[var(--tc-text-soft)]">{repDim.impact_summary}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
