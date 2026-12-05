import React, { useMemo, useState } from 'react';
import { ArrowRight, FilePlus2, Search, AlertTriangle } from 'lucide-react';
import type { ApplicationSummary, Recommendation } from '../types';
import { RecommendationBadge } from '../components/StatusBadge';
import { InfoTip } from '../components/InfoTip';
import { useI18n } from '../contexts/LanguageContext';
import {
  formatApplicantDisplayName,
  formatRecommendationLabel,
  translateEmploymentStatus,
  translateSummaryReviewFlag,
} from '../i18n/domainFormatters';

interface ApplicationsViewProps {
  applications: ApplicationSummary[];
  onSelectApplication: (id: string, tab?: 'detail' | 'graph' | 'replay' | 'audit') => void;
  onCreateNew: () => void;
}

type FilterMode = 'ALL' | Recommendation | 'CONFLICTS';

export const ApplicationsView: React.FC<ApplicationsViewProps> = ({
  applications,
  onSelectApplication,
  onCreateNew,
}) => {
  const { t, formatINR, formatNumber } = useI18n();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (filter === 'CONFLICTS' && app.open_conflicts_count === 0) return false;
      if (
        (filter === 'APPROVE' || filter === 'REJECT' || filter === 'HUMAN REVIEW') &&
        app.recommendation !== filter
      ) {
        return false;
      }
      if (!q) return true;
      const localizedFlag = translateSummaryReviewFlag(app, t).toLowerCase();
      const localizedOcc = translateEmploymentStatus(app.employment_status, t).toLowerCase();
      return (
        app.id.toLowerCase().includes(q) ||
        app.applicant_name.toLowerCase().includes(q) ||
        app.review_flag.toLowerCase().includes(q) ||
        localizedFlag.includes(q) ||
        app.employment_status.toLowerCase().includes(q) ||
        localizedOcc.includes(q)
      );
    });
  }, [applications, query, filter, t]);

  const filterButtons: { key: FilterMode; label: string }[] = [
    { key: 'ALL', label: t('filterAll', { count: formatNumber(applications.length) }) },
    {
      key: 'HUMAN REVIEW',
      label: t('filterReview', {
        count: formatNumber(applications.filter((a) => a.recommendation === 'HUMAN REVIEW').length),
      }),
    },
    {
      key: 'APPROVE',
      label: t('filterApprove', {
        count: formatNumber(applications.filter((a) => a.recommendation === 'APPROVE').length),
      }),
    },
    {
      key: 'REJECT',
      label: t('filterReject', {
        count: formatNumber(applications.filter((a) => a.recommendation === 'REJECT').length),
      }),
    },
    {
      key: 'CONFLICTS',
      label: t('filterMismatch', {
        count: formatNumber(applications.filter((a) => a.open_conflicts_count > 0).length),
      }),
    },
  ];

  const handleRowKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectApplication(id, 'detail');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--tc-text)]">{t('appsTitle')}</h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--tc-text-muted)]">
            {t('appsSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2 text-sm font-semibold text-[var(--tc-accent-btn-text)] shadow-sm transition hover:bg-[var(--tc-accent-btn-hover)] shrink-0"
        >
          <FilePlus2 className="h-4 w-4" />
          {t('newAppBtn')}
        </button>
      </div>

      {/* Search and filter bar */}
      <div className="tc-surface flex flex-col gap-3 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-panel)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tc-text-faint)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="w-full rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] py-2 pl-9 pr-3 text-sm text-[var(--tc-text)] placeholder-[var(--tc-text-faint)] focus:border-[var(--tc-accent)] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {filterButtons.map((btn) => {
            const active = filter === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(btn.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] font-semibold'
                    : 'border-[var(--tc-border)] bg-[var(--tc-subcard)] text-[var(--tc-text-muted)] hover:border-[var(--tc-border-strong)] hover:text-[var(--tc-text)]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--tc-border-strong)] bg-[var(--tc-panel)] p-10 text-center">
          <p className="text-sm font-medium text-[var(--tc-text)]">{t('noMatchingApps')}</p>
          <p className="mt-1 text-xs text-[var(--tc-text-muted)]">{t('noMatchingAppsSub')}</p>
        </div>
      ) : (
        <div className="tc-view-enter tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] overflow-hidden">
          {/* Desktop & laptop readable table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--tc-subcard)] text-[11px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)] border-b border-[var(--tc-border)]">
                <tr>
                  <th className="px-5 py-3">{t('colApplicant')}</th>
                  <th className="px-4 py-3">{t('colLoanRequested')}</th>
                  <th className="px-4 py-3">{t('colCurrentStatus')}</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      {t('lblInfoQualityShort')}
                      <InfoTip text={t('infoQualityTip')} />
                    </span>
                  </th>
                  <th className="px-4 py-3">{t('colMainNote')}</th>
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">{t('colActions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tc-border)]">
                {filtered.map((app) => (
                  <tr
                    key={app.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectApplication(app.id, 'detail')}
                    onKeyDown={(e) => handleRowKeyDown(e, app.id)}
                    className="group cursor-pointer align-top transition hover:bg-[var(--tc-hover)] focus-visible:outline-none focus-visible:bg-[var(--tc-hover)]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[var(--tc-accent)]">
                          {app.id}
                        </span>
                        <span className="font-semibold text-[var(--tc-text)] group-hover:text-[var(--tc-accent)] transition">
                          {formatApplicantDisplayName(app.applicant_name)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--tc-text-faint)]">
                        {translateEmploymentStatus(app.employment_status, t)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[var(--tc-text)]">
                        {formatINR(app.requested_amount)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[var(--tc-text-faint)]">
                        {app.monthly_income !== null
                          ? `${formatINR(app.monthly_income)}${t('perMonthUnit')}`
                          : '—'}{' '}
                        · {app.credit_score !== null ? formatNumber(app.credit_score) : '—'}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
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
                        <div className="mt-1 text-[11px] leading-snug text-[var(--tc-text-muted)]">
                          <span className="font-medium text-[var(--tc-accent)]">
                            {t('latestRecheckTag', { version: app.policy_version })}
                          </span>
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
                        <div className="mt-1 text-[11px] text-[var(--tc-text-faint)]">
                          {t('originalDecisionTag', { version: app.policy_version })}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--tc-subcard)] border border-[var(--tc-border)]">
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

                    <td className="px-4 py-3.5 max-w-sm">
                      <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                        {translateSummaryReviewFlag(app, t)}
                      </p>
                      {app.open_conflicts_count > 0 && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tc-err-text)]">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          {t('kpiMismatch')}
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <ArrowRight className="inline-block h-4 w-4 text-[var(--tc-text-faint)] transition group-hover:translate-x-0.5 group-hover:text-[var(--tc-accent)]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile compact list */}
          <div className="divide-y divide-[var(--tc-border)] md:hidden">
            {filtered.map((app) => (
              <div
                key={app.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectApplication(app.id, 'detail')}
                onKeyDown={(e) => handleRowKeyDown(e, app.id)}
                className="p-4 space-y-2 transition hover:bg-[var(--tc-hover)] focus-visible:outline-none focus-visible:bg-[var(--tc-hover)] cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-medium text-[var(--tc-accent)]">
                      {app.id}
                    </div>
                    <div className="text-sm font-semibold text-[var(--tc-text)]">
                      {formatApplicantDisplayName(app.applicant_name)}
                    </div>
                    <div className="text-xs text-[var(--tc-text-faint)]">
                      {translateEmploymentStatus(app.employment_status, t)} ·{' '}
                      <span className="font-mono text-[var(--tc-text-soft)]">
                        {formatINR(app.requested_amount)}
                      </span>
                    </div>
                  </div>
                  <RecommendationBadge recommendation={app.recommendation} size="sm" />
                </div>

                <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                  {translateSummaryReviewFlag(app, t)}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {app.open_conflicts_count > 0 && (
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-1.5 py-0.5 font-medium text-[var(--tc-err-text)]">
                      <AlertTriangle className="h-3 w-3" />
                      {t('kpiMismatch')}
                    </span>
                  )}
                  {app.has_replay && (
                    <span className="rounded border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] px-1.5 py-0.5 font-medium text-[var(--tc-accent)]">
                      {t('latestRecheckTag', { version: app.policy_version })}
                      {app.original_recommendation &&
                        ` · ${t('originalDecisionSummaryTag', {
                          rec: formatRecommendationLabel(app.original_recommendation, t),
                          version: app.original_policy_version ?? '',
                        })}`}
                    </span>
                  )}
                  {(app.disbursement_status === 'DISBURSED' || app.recommendation === 'APPROVE') && (
                    <span className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-1.5 py-0.5 text-[var(--tc-text-muted)]">
                      {app.disbursement_status === 'DISBURSED'
                        ? t('disbStatusDisbursed')
                        : t('disbStatusNotDisbursed')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
