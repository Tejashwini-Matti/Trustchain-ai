import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Link2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { AuditEvent, AuditVerificationResult } from '../types';
import { InfoTip } from '../components/InfoTip';
import { useI18n } from '../contexts/LanguageContext';
import { translateAuditEvent } from '../i18n/domainFormatters';

interface AuditTrailViewProps {
  applicationId: string;
  events: AuditEvent[];
  onGlobalVerified?: (res: AuditVerificationResult) => void;
}

export const AuditTrailView: React.FC<AuditTrailViewProps> = ({
  applicationId,
  events,
}) => {
  const { t, formatINR, formatDate, formatNumber } = useI18n();
  const [verification, setVerification] = useState<AuditVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await api.verifyApplicationAudit(applicationId);
      setVerification(res);
    } finally {
      setVerifying(false);
    }
  };

  const toggleDetails = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* Integrity Verification Header */}
      <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-semibold text-[var(--tc-text)]">
              {t('activityTitle')}
              <InfoTip text={t('activityHeaderTip')} />
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--tc-text-muted)]">
              {t('activitySubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2 text-xs font-semibold text-[var(--tc-accent-btn-text)] transition hover:bg-[var(--tc-accent-btn-hover)] disabled:opacity-50 shrink-0"
          >
            <ShieldCheck className="h-4 w-4" />
            {verifying ? t('verifyingActivityBtn') : t('verifyActivityBtn')}
          </button>
        </div>

        {verification && (
          <div
            className={`tc-view-enter flex items-start gap-3 rounded-lg border p-3.5 text-xs ${
              verification.valid
                ? 'border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-text)]'
                : 'border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]'
            }`}
          >
            {verification.valid ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tc-ok-text)]" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tc-err-text)]" />
            )}
            <div className="space-y-1">
              <div className="font-semibold">
                {verification.valid ? t('activityIntactTitle') : t('activityFailedTitle')}
              </div>
              <p className="text-[var(--tc-text-soft)]">
                {t('activityVerifyDetail', {
                  count: formatNumber(verification.checked_events),
                  time: formatDate(verification.verified_at, true),
                })}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Connected Timeline */}
      <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6">
        <div className="tc-stagger relative space-y-5 pl-7 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--tc-path-border)]">
          {events.map((ev) => {
            const isExpanded = !!expandedIds[ev.id];
            const localized = translateAuditEvent(ev, t, formatINR, formatNumber, formatDate);
            return (
              <div key={ev.id} className="relative">
                <span className="absolute -left-[23px] top-2 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[var(--tc-path)] bg-[var(--tc-canvas)]" />

                <div className="tc-card-interactive rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[var(--tc-card)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tc-accent)] border border-[var(--tc-border)]">
                        {t('stepLabel', { seq: formatNumber(ev.sequence_index) })}
                      </span>
                      <span className="text-xs font-semibold text-[var(--tc-text)]">
                        {localized.title}
                      </span>
                      <span className="rounded bg-[var(--tc-hover)] px-2 py-0.5 text-[10px] text-[var(--tc-text-muted)]">
                        {localized.actor}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--tc-text-faint)]">
                      {formatDate(ev.timestamp, true)}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[var(--tc-text-soft)]">
                    {localized.summary}
                  </p>

                  {/* Collapsed Technical Details (hashes + payload) */}
                  <button
                    type="button"
                    onClick={() => toggleDetails(ev.id)}
                    aria-expanded={isExpanded}
                    className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tc-text-muted)] hover:text-[var(--tc-accent)]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                    {isExpanded ? t('hideDetails') : t('technicalDetailsShort')}
                  </button>

                  {isExpanded && (
                    <div className="tc-view-enter mt-2.5 space-y-2 border-t border-[var(--tc-border)] pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--tc-text-faint)]">
                        <span>
                          {ev.event_type} ({ev.id})
                        </span>
                        <span>{ev.actor}</span>
                      </div>
                      <div className="flex flex-col gap-1.5 rounded border border-[var(--tc-border)] bg-[var(--tc-canvas)] p-2.5 font-mono text-[11px] sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-1.5 text-[var(--tc-text-faint)] truncate">
                          <Link2 className="h-3 w-3 shrink-0 text-[var(--tc-accent)]" />
                          <span>prev:</span>
                          <span className="text-[var(--tc-text-muted)]">
                            {ev.prev_hash === '0'.repeat(64)
                              ? 'GENESIS (0000…0000)'
                              : `${ev.prev_hash.slice(0, 14)}…${ev.prev_hash.slice(-8)}`}
                          </span>
                        </div>
                        <div className="text-[var(--tc-accent)] truncate">
                          hash: {ev.event_hash.slice(0, 16)}…{ev.event_hash.slice(-8)}
                        </div>
                      </div>
                      <pre className="overflow-x-auto rounded border border-[var(--tc-border)] bg-[var(--tc-canvas)] p-3 font-mono text-[11px] text-[var(--tc-text-muted)]">
                        {JSON.stringify(ev.payload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
