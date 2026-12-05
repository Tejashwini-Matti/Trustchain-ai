import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  FilePlus2,
  Layers,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ApplicationSummary, OverviewResponse, PolicyVersionInfo } from '../types';
import { RecommendationBadge } from '../components/StatusBadge';
import { InfoTip } from '../components/InfoTip';
import { useI18n } from '../contexts/LanguageContext';
import {
  formatApplicantDisplayName,
  formatRecommendationLabel,
  translateSummaryReviewFlag,
} from '../i18n/domainFormatters';

interface OverviewViewProps {
  overview: OverviewResponse;
  applications: ApplicationSummary[];
  policies: PolicyVersionInfo[];
  onSelectApplication: (id: string, tab?: 'detail' | 'graph' | 'replay' | 'audit') => void;
  onNavigate: (view: 'applications' | 'new') => void;
  onVerifyAudit: () => void;
  verifyingAudit: boolean;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  overview,
  applications,
  policies,
  onSelectApplication,
  onNavigate,
  onVerifyAudit,
  verifyingAudit,
}) => {
  const { t, formatINR, formatNumber } = useI18n();
  const [activeResultKey, setActiveResultKey] = useState<'approve' | 'review' | 'reject' | null>(null);

  const total = overview.total_applications || 1;
  const maxBarCount = Math.max(
    1,
    overview.approve_count,
    overview.human_review_count,
    overview.reject_count
  );
  const midAxisCount = Math.round(maxBarCount / 2);
  const approvePct = Math.round((overview.approve_count / total) * 100);
  const reviewPct = Math.round((overview.human_review_count / total) * 100);
  const rejectPct = Math.max(0, 100 - approvePct - reviewPct);

  const breakdownRows = [
    {
      key: 'approve' as const,
      label: t('recApprove'),
      count: overview.approve_count,
      pct: approvePct,
      color: 'var(--tc-ok-text)',
      icon: <CheckCircle2 className="h-3.5 w-3.5 text-[var(--tc-ok-text)] shrink-0" />,
    },
    {
      key: 'review' as const,
      label: t('recReviewNeeded'),
      count: overview.human_review_count,
      pct: reviewPct,
      color: 'var(--tc-warn-text)',
      icon: <AlertTriangle className="h-3.5 w-3.5 text-[var(--tc-warn-text)] shrink-0" />,
    },
    {
      key: 'reject' as const,
      label: t('recReject'),
      count: overview.reject_count,
      pct: rejectPct,
      color: 'var(--tc-err-text)',
      icon: <ShieldAlert className="h-3.5 w-3.5 text-[var(--tc-err-text)] shrink-0" />,
    },
  ];

  const reviewCases = applications
    .filter((app) => app.recommendation === 'HUMAN REVIEW' || app.open_conflicts_count > 0)
    .slice(0, 6);

  const activePolicy = policies.find((p) => p.version === overview.active_policy_version);

  return (
    <div className="w-full space-y-6">
      {/* Welcome lighter-grey header banner */}
      <div className="tc-charcoal-surface rounded-2xl border border-[#4a5263] p-5 sm:p-6 text-[#f3f4f6]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ec7442]">
              {t('overviewBadge')}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {t('overviewTitle')}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[#d1d5db]">
              {t('overviewSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#555e71] bg-[#434a59] px-4 py-2.5 text-sm font-medium text-[#f3f4f6] transition hover:border-[#f4946c] hover:text-[#f4946c]"
            >
              <Layers className="h-4 w-4" />
              {t('browseAppsBtn')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('new')}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--tc-accent-btn-hover)]"
            >
              <FilePlus2 className="h-4 w-4" />
              {t('newSampleAppBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Real application KPI cards */}
      <div className="tc-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="tc-card-interactive rounded-xl border border-[var(--tc-border)] border-t-2 border-t-[var(--tc-accent)] bg-[var(--tc-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--tc-text-muted)]">
            <span>{t('kpiAppsReviewed')}</span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--tc-text)]">
            {formatNumber(overview.total_applications)}
          </div>
          <p className="mt-2 text-xs text-[var(--tc-text-muted)]">
            {t('kpiAppsBreakdown', {
              approve: formatNumber(overview.approve_count),
              review: formatNumber(overview.human_review_count),
              reject: formatNumber(overview.reject_count),
            })}
          </p>
        </div>

        <div className="tc-card-interactive rounded-xl border border-[var(--tc-border)] border-t-2 border-t-[var(--tc-warn-text)] bg-[var(--tc-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--tc-text-muted)]">
            <span className="inline-flex items-center gap-1">
              {t('kpiReviewNeeded')}
              <InfoTip text={t('kpiReviewNeededTip')} />
            </span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--tc-warn-text)]">
            {formatNumber(overview.human_review_count)}
          </div>
          <p className="mt-2 text-xs text-[var(--tc-text-muted)]">{t('kpiReviewNeededSub')}</p>
        </div>

        <div className="tc-card-interactive rounded-xl border border-[var(--tc-border)] border-t-2 border-t-[var(--tc-err-text)] bg-[var(--tc-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--tc-text-muted)]">
            <span className="inline-flex items-center gap-1">
              {t('kpiMismatch')}
              <InfoTip text={t('kpiMismatchTip')} />
            </span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--tc-err-text)]">
            {formatNumber(overview.open_conflicts_count)}
          </div>
          <p className="mt-2 text-xs text-[var(--tc-text-muted)]">{t('kpiMismatchSub')}</p>
        </div>

        <div className="tc-card-interactive rounded-xl border border-[var(--tc-border)] border-t-2 border-t-[var(--tc-ok-text)] bg-[var(--tc-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--tc-text-muted)]">
            <span className="inline-flex items-center gap-1">
              {t('kpiActivity')}
              <InfoTip text={t('activityTooltip')} />
            </span>
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                overview.audit_integrity.valid
                  ? 'bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]'
                  : 'bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]'
              }`}
            >
              {overview.audit_integrity.valid ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <ShieldAlert className="h-4 w-4" />
              )}
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span
              className={`text-lg font-bold ${
                overview.audit_integrity.valid
                  ? 'text-[var(--tc-ok-text)]'
                  : 'text-[var(--tc-err-text)]'
              }`}
            >
              {overview.audit_integrity.valid ? t('kpiActivityOk') : t('kpiActivityCheck')}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--tc-text-muted)]">
            <span>{t('kpiSavedSteps', { count: formatNumber(overview.audit_integrity.checked_events) })}</span>
            <button
              type="button"
              onClick={onVerifyAudit}
              disabled={verifyingAudit}
              className="rounded border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-2.5 py-1 text-xs font-medium text-[var(--tc-text-muted)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)] disabled:opacity-50"
            >
              {verifyingAudit ? t('checkingBtn') : t('checkNowBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Results Breakdown (Scaled vertical bar chart + proportion bars) & Default Rule Set */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="tc-surface flex flex-col justify-between rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--tc-border)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--tc-text)]">
              {t('resultsBreakdownTitle')}
            </h2>
            <span className="font-mono text-xs text-[var(--tc-text-faint)]">
              {t('totalCountLabel', { count: formatNumber(overview.total_applications) })}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-center">
            {/* Scaled Vertical Column Bar Chart */}
            <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4 sm:col-span-6">
              <div className="relative flex h-44 gap-3">
                {/* Y-axis ticks aligned pixel-for-pixel with pt-6 plot area */}
                <div className="flex flex-col justify-between pt-6 pb-6 text-right font-mono text-[10px] leading-none text-[var(--tc-text-faint)] select-none">
                  <span>{formatNumber(maxBarCount)}</span>
                  <span>{formatNumber(midAxisCount)}</span>
                  <span>{formatNumber(0)}</span>
                </div>

                {/* Plot area with horizontal reference lines + bars */}
                <div className="relative flex-1 flex flex-col">
                  <div className="relative flex-1 border-b border-l border-[var(--tc-border-strong)] px-3 pt-6">
                    {/* Horizontal gridlines */}
                    <div
                      className="pointer-events-none absolute inset-x-0 top-6 border-t border-dashed border-[var(--tc-border)]"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 top-[calc(50%+12px)] border-t border-dashed border-[var(--tc-border)]"
                      aria-hidden="true"
                    />

                    {/* Three vertical columns */}
                    <div className="relative z-10 flex h-full items-end justify-around gap-3">
                      {breakdownRows.map((seg) => {
                        const heightPct =
                          seg.count > 0 ? Math.max(6, Math.round((seg.count / maxBarCount) * 100)) : 0;
                        const isActive = activeResultKey === seg.key;
                        const isDimmed = activeResultKey !== null && !isActive;

                        return (
                          <button
                            key={seg.key}
                            type="button"
                            onMouseEnter={() => setActiveResultKey(seg.key)}
                            onMouseLeave={() => setActiveResultKey(null)}
                            onFocus={() => setActiveResultKey(seg.key)}
                            onBlur={() => setActiveResultKey(null)}
                            aria-label={`${seg.label}: ${formatNumber(seg.count)} (${formatNumber(seg.pct)}%)`}
                            className={`group flex h-full flex-1 flex-col items-center justify-end focus:outline-none transition-opacity duration-150 ${
                              isDimmed ? 'opacity-45' : 'opacity-100'
                            }`}
                          >
                            <div
                              className="relative flex w-full max-w-[44px] items-end justify-center transition-all duration-200"
                              style={{ height: `${heightPct}%` }}
                            >
                              <span className="absolute -top-5 font-mono text-xs font-bold leading-none tabular-nums text-[var(--tc-text)]">
                                {formatNumber(seg.count)}
                              </span>
                              <div
                                className={`h-full w-full rounded-t-md ${
                                  isActive
                                    ? 'ring-2 ring-[var(--tc-accent)] ring-offset-1 ring-offset-[var(--tc-subcard)]'
                                    : ''
                                }`}
                                style={{ backgroundColor: seg.color }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* X-axis category labels */}
                  <div className="mt-2 flex items-start justify-around gap-2 px-2 text-center">
                    {breakdownRows.map((seg) => (
                      <span
                        key={`lbl-${seg.key}`}
                        className="flex-1 truncate text-[11px] font-medium text-[var(--tc-text-muted)]"
                        title={seg.label}
                      >
                        {seg.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Synchronized Horizontal Proportion Breakdown */}
            <div className="space-y-2.5 sm:col-span-6">
              {breakdownRows.map((seg) => {
                const isActive = activeResultKey === seg.key;
                return (
                  <div
                    key={seg.key}
                    tabIndex={0}
                    onMouseEnter={() => setActiveResultKey(seg.key)}
                    onMouseLeave={() => setActiveResultKey(null)}
                    onFocus={() => setActiveResultKey(seg.key)}
                    onBlur={() => setActiveResultKey(null)}
                    className={`rounded-lg border px-3.5 py-2.5 transition cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tc-accent)] ${
                      isActive
                        ? 'border-[var(--tc-border-strong)] bg-[var(--tc-hover)]'
                        : 'border-[var(--tc-border)] bg-[var(--tc-subcard)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-[var(--tc-text)]">
                        {seg.icon}
                        <span>{seg.label}</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[var(--tc-text)]">
                        {formatNumber(seg.count)}{' '}
                        <span className="font-normal text-[var(--tc-text-faint)]">
                          ({formatNumber(seg.pct)}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[var(--tc-border)] bg-[var(--tc-card)]">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${seg.pct}%`,
                          backgroundColor: seg.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tc-text)]">
              {t('defaultRuleSetTitle')}
              <InfoTip text={t('defaultRuleSetTip')} />
            </h2>
            <span className="rounded border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] px-2 py-0.5 font-mono text-xs text-[var(--tc-accent)]">
              {overview.active_policy_version}
            </span>
          </div>
          {activePolicy && (
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-[var(--tc-border)] pb-2">
                <dt className="text-[var(--tc-text-muted)]">{t('minMonthlyIncomeLabel')}</dt>
                <dd className="font-mono font-medium text-[var(--tc-text)]">
                  {formatINR(activePolicy.min_monthly_income, t('perMonthUnit'))}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--tc-border)] pb-2">
                <dt className="text-[var(--tc-text-muted)]">{t('minCreditScoreLabel')}</dt>
                <dd className="font-mono font-medium text-[var(--tc-text)]">
                  {formatNumber(activePolicy.min_credit_score)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--tc-border)] pb-2">
                <dt className="text-[var(--tc-text-muted)]">{t('maxPaymentShareLabel')}</dt>
                <dd className="font-mono font-medium text-[var(--tc-text)]">
                  {formatNumber(Math.round(activePolicy.max_emi_to_income_ratio * 100))}%
                </dd>
              </div>
              <div className="flex justify-between border-b border-[var(--tc-border)] pb-2">
                <dt className="text-[var(--tc-text-muted)]">{t('allowedIncomeDiffLabel')}</dt>
                <dd className="font-mono font-medium text-[var(--tc-text)]">
                  ±{formatNumber(Math.round(activePolicy.income_conflict_tolerance_pct * 100))}%
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--tc-text-muted)]">{t('minInfoQualityLabel')}</dt>
                <dd className="font-mono font-medium text-[var(--tc-text)]">
                  {formatNumber(Math.round(activePolicy.min_evidence_sufficiency * 100))}%
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      {/* Compact Needs-Review Queue + Outcome Summary */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--tc-border)] bg-[var(--tc-subcard)] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--tc-text)]">
                {t('ovNeedsReviewListTitle')}
              </h2>
              <p className="text-xs text-[var(--tc-text-muted)]">{t('ovNeedsReviewListSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--tc-accent)] hover:underline shrink-0"
            >
              {t('viewAllLink')} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {reviewCases.length === 0 ? (
            <p className="p-5 text-xs text-[var(--tc-text-muted)]">{t('ovNoReviewCases')}</p>
          ) : (
            <div className="divide-y divide-[var(--tc-border)]">
              {reviewCases.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onSelectApplication(app.id, 'detail')}
                  className="flex w-full items-start justify-between gap-3 px-5 py-3 text-left transition hover:bg-[var(--tc-hover)]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[var(--tc-accent)]">
                        {app.id}
                      </span>
                      <span className="truncate text-xs font-semibold text-[var(--tc-text)]">
                        {formatApplicantDisplayName(app.applicant_name)}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs text-[var(--tc-text-muted)]">
                      {translateSummaryReviewFlag(app, t)}
                    </p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <RecommendationBadge recommendation={app.recommendation} size="sm" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {overview.outcome_summary && (
          <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden xl:col-span-7">
            <div className="flex flex-col gap-2 border-b border-[var(--tc-border)] bg-[var(--tc-subcard)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tc-text)]">
                  <CalendarClock className="h-4 w-4 text-[var(--tc-accent)]" />
                  {t('ovOutcomeTitle')}
                  <InfoTip text={t('ovOutcomeTip')} />
                </h2>
                <p className="text-xs text-[var(--tc-text-muted)]">{t('ovOutcomeSub')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                <span className="rounded-md border border-[var(--tc-border)] bg-[var(--tc-card)] px-2.5 py-1 text-[var(--tc-text-muted)]">
                  {t('ovDisbursedLoans')}:{' '}
                  <strong className="font-mono text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.disbursed_count)}
                  </strong>
                </span>
                <span className="rounded-md border border-[var(--tc-border)] bg-[var(--tc-card)] px-2.5 py-1 text-[var(--tc-text-muted)]">
                  {t('ovEligibleWithOutcome')}:{' '}
                  <strong className="font-mono text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.disbursed_with_outcome_count)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="tc-stagger grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-[var(--tc-border)] border-l-2 border-l-[var(--tc-ok-text)] bg-[var(--tc-subcard)] p-3">
                  <div className="flex items-start gap-1.5 font-semibold leading-snug text-[var(--tc-ok-text)]">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('outcomeTypeOnTime')}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-bold text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.on_time_payment_count)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--tc-border)] border-l-2 border-l-[var(--tc-warn-text)] bg-[var(--tc-subcard)] p-3">
                  <div className="flex items-start gap-1.5 font-semibold leading-snug text-[var(--tc-warn-text)]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('outcomeTypeMissed')}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-bold text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.missed_payment_count)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--tc-border)] border-l-2 border-l-[var(--tc-ok-text)] bg-[var(--tc-subcard)] p-3">
                  <div className="flex items-start gap-1.5 font-semibold leading-snug text-[var(--tc-ok-text)]">
                    <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('outcomeTypeRepaid')}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-bold text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.loan_repaid_count)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--tc-border)] border-l-2 border-l-[var(--tc-err-text)] bg-[var(--tc-subcard)] p-3">
                  <div className="flex items-start gap-1.5 font-semibold leading-snug text-[var(--tc-err-text)]">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('outcomeTypeDefault')}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-bold text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.default_recorded_count)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-3.5 py-2">
                  <span className="text-[var(--tc-text-muted)]">{t('ovNoOutcomeCount')}</span>
                  <span className="shrink-0 font-mono font-bold text-[var(--tc-text)]">
                    {formatNumber(overview.outcome_summary.no_outcome_recorded_count)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-[var(--tc-border)] bg-[var(--tc-subcard)] px-3.5 py-2">
                  <span className="text-[var(--tc-text-faint)]">{t('ovNotDisbursedCount')}</span>
                  <span className="shrink-0 font-mono font-bold text-[var(--tc-text-muted)]">
                    {formatNumber(overview.outcome_summary.not_disbursed_count)}
                  </span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--tc-text-faint)]">
                {t('ovDistinctLoansNote')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Recent Applications table */}
      <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--tc-border)] bg-[var(--tc-subcard)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--tc-text)]">{t('recentAppsTitle')}</h2>
            <p className="text-xs text-[var(--tc-text-muted)]">{t('recentAppsSub')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--tc-accent)] hover:underline"
          >
            {t('viewAllLink')} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--tc-subcard)] text-[11px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)]">
              <tr>
                <th className="px-5 py-3">{t('colApplicant')}</th>
                <th className="px-4 py-3">{t('colLoanRequested')}</th>
                <th className="px-4 py-3">{t('colCurrentStatus')}</th>
                <th className="px-4 py-3">
                  <span className="inline-flex items-center gap-1">
                    {t('colInfoQuality')}
                    <InfoTip text={t('infoQualityTip')} />
                  </span>
                </th>
                <th className="px-4 py-3">{t('colMainNote')}</th>
                <th className="px-5 py-3 text-right">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tc-border)]">
              {overview.recent_decisions.map((app) => (
                <tr
                  key={app.id}
                  className="transition hover:bg-[var(--tc-hover)] cursor-pointer align-top"
                  onClick={() => onSelectApplication(app.id, 'detail')}
                >
                  <td className="px-5 py-3.5">
                    <div className="font-mono text-xs text-[var(--tc-accent)]">{app.id}</div>
                    <div className="font-medium text-[var(--tc-text)]">
                      {formatApplicantDisplayName(app.applicant_name)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[var(--tc-text)] whitespace-nowrap">
                    {formatINR(app.requested_amount)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RecommendationBadge recommendation={app.recommendation} size="sm" />
                        {(app.disbursement_status === 'DISBURSED' || app.recommendation === 'APPROVE') && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              app.disbursement_status === 'DISBURSED'
                                ? 'border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]'
                                : 'border-[var(--tc-border)] bg-[var(--tc-subcard)] text-[var(--tc-text-muted)]'
                            }`}
                          >
                            {app.disbursement_status === 'DISBURSED'
                              ? t('disbStatusDisbursed')
                              : t('disbStatusNotDisbursed')}
                          </span>
                        )}
                      </div>
                      {app.has_replay ? (
                        <div className="text-[10px] text-[var(--tc-text-muted)]">
                          {t('latestRecheckTag', { version: app.policy_version })}
                          {app.original_recommendation && (
                            <span className="block text-[var(--tc-text-faint)]">
                              {t('originalDecisionSummaryTag', {
                                rec: formatRecommendationLabel(app.original_recommendation, t),
                                version: app.original_policy_version ?? '',
                              })}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-[10px] text-[var(--tc-text-faint)]">
                          {t('originalDecisionTag', { version: app.policy_version })}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--tc-subcard)] border border-[var(--tc-border)]">
                        <div
                          className="h-full"
                          style={{
                            width: `${app.sufficiency_score_pct}%`,
                            backgroundColor:
                              app.sufficiency_score_pct >= 70
                                ? 'var(--tc-ok-text)'
                                : app.sufficiency_score_pct >= 50
                                ? 'var(--tc-warn-text)'
                                : 'var(--tc-err-text)',
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs text-[var(--tc-text-muted)]">
                        {formatNumber(app.sufficiency_score_pct)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs leading-relaxed text-[var(--tc-text-muted)] min-w-[200px] max-w-sm">
                    {translateSummaryReviewFlag(app, t)}
                  </td>
                  <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectApplication(app.id, 'graph')}
                        className="rounded border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-2.5 py-1 text-xs text-[var(--tc-text-muted)] hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
                      >
                        {t('actionSources')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectApplication(app.id, 'replay')}
                        title={t('btnRecheckRules')}
                        className="rounded border border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] px-2.5 py-1 text-xs text-[var(--tc-text-muted)] hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
                      >
                        {t('actionRecheck')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
