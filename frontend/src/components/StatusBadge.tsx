import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ShieldCheck,
  FileText,
  UserCheck,
} from 'lucide-react';
import type { CheckStatus, Recommendation, VerificationStatus } from '../types';
import { useI18n } from '../contexts/LanguageContext';

export const RecommendationBadge: React.FC<{
  recommendation: Recommendation;
  size?: 'sm' | 'md' | 'lg';
}> = ({ recommendation, size = 'md' }) => {
  const { t } = useI18n();

  const sizeClass =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-sm font-semibold gap-2'
      : size === 'sm'
      ? 'px-2 py-0.5 text-[11px] font-semibold gap-1'
      : 'px-2.5 py-1 text-xs font-semibold gap-1.5';

  if (recommendation === 'APPROVE') {
    return (
      <span
        className={`inline-flex items-center rounded-md border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)] ${sizeClass}`}
      >
        <CheckCircle2 className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {t('recApprove')}
      </span>
    );
  }
  if (recommendation === 'HUMAN REVIEW') {
    return (
      <span
        title={t('recReviewTooltip')}
        className={`inline-flex items-center rounded-md border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)] ${sizeClass}`}
      >
        <AlertTriangle className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {t('recReviewNeeded')}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-md border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)] ${sizeClass}`}
    >
      <XCircle className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      {t('recReject')}
    </span>
  );
};

export const CheckStatusBadge: React.FC<{
  status: CheckStatus;
  critical?: boolean;
}> = ({ status, critical = true }) => {
  const { t } = useI18n();

  if (status === 'PASS') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]">
        <CheckCircle2 className="w-3 h-3" />
        {t('checkPass')}
      </span>
    );
  }
  if (status === 'MISSING') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]">
        <HelpCircle className="w-3 h-3" />
        {t('checkMissing')}
      </span>
    );
  }
  if (!critical) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]">
        <AlertTriangle className="w-3 h-3" />
        {t('checkReview')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]">
      <XCircle className="w-3 h-3" />
      {t('checkFail')}
    </span>
  );
};

export const VerificationBadge: React.FC<{
  status: VerificationStatus;
  sourceType?: string;
}> = ({ status, sourceType }) => {
  const { t } = useI18n();

  if (status === 'MISSING') {
    return (
      <span
        title={t('srcNotProvidedTip')}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]"
      >
        <HelpCircle className="w-3 h-3" />
        {t('srcNotProvided')}
      </span>
    );
  }
  if (status === 'CONTRADICTED') {
    return (
      <span
        title={t('srcMismatchTip')}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]"
      >
        <XCircle className="w-3 h-3" />
        {t('srcMismatch')}
      </span>
    );
  }
  if (sourceType === 'APPLICANT_DECLARATION' || sourceType === 'self_declared') {
    return (
      <span
        title={t('srcApplicantEnteredTip')}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-border-strong)] bg-[var(--tc-hover)] text-[var(--tc-text-soft)]"
      >
        <UserCheck className="w-3 h-3" />
        {t('srcApplicantEntered')}
      </span>
    );
  }
  if (sourceType === 'PDF_UPLOAD' || sourceType === 'uploaded_pdf') {
    return (
      <span
        title={t('srcReadFromDocTip')}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-info-border)] bg-[var(--tc-info-bg)] text-[var(--tc-info-text)]"
      >
        <FileText className="w-3 h-3" />
        {t('srcReadFromDoc')}
      </span>
    );
  }
  if (status === 'VERIFIED') {
    return (
      <span
        title={t('srcDocumentCheckedTip')}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]"
      >
        <ShieldCheck className="w-3 h-3" />
        {t('srcDocumentChecked')}
      </span>
    );
  }
  return (
    <span
      title={t('srcNotCheckedTip')}
      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]"
    >
      <AlertTriangle className="w-3 h-3" />
      {t('srcNotChecked')}
    </span>
  );
};
