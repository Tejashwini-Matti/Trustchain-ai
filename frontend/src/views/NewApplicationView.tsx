import React, { useState } from 'react';
import { FileUp, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import type {
  ApplicationDetailResponse,
  CreateApplicationPayload,
  PdfExtractionResponse,
  PolicyVersionInfo,
} from '../types';
import { useI18n } from '../contexts/LanguageContext';
import { translatePolicyName } from '../i18n/domainFormatters';
import type { TranslationKey } from '../i18n/en';

interface NewApplicationViewProps {
  policies: PolicyVersionInfo[];
  onCreated: (detail: ApplicationDetailResponse) => void;
}

type FieldErrorKey =
  | 'applicantName'
  | 'monthlyIncome'
  | 'existingEmi'
  | 'creditScore'
  | 'requestedAmount'
  | 'interestRateAnnual'
  | 'loanTermMonths'
  | 'salarySlipIncome'
  | 'bankStatementIncome'
  | 'itrIncome';

export const NewApplicationView: React.FC<NewApplicationViewProps> = ({
  policies,
  onCreated,
}) => {
  const { t, formatINR, formatNumber } = useI18n();

  const [applicantId, setApplicantId] = useState('');
  const [applicantName, setApplicantName] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('85000');
  const [existingEmi, setExistingEmi] = useState('14000');
  const [creditScore, setCreditScore] = useState('745');
  const [requestedAmount, setRequestedAmount] = useState('400000');
  const [interestRateAnnual, setInterestRateAnnual] = useState('');
  const [loanTermMonths, setLoanTermMonths] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('Salaried (Private Sector)');
  const [incomeSourceNote, setIncomeSourceNote] = useState('');
  const [policyVersion, setPolicyVersion] = useState('v1.0-baseline');

  // Supporting information from other sources
  const [salarySlipIncome, setSalarySlipIncome] = useState('85000');
  const [salarySlipVerified, setSalarySlipVerified] = useState(true);
  const [bankStatementIncome, setBankStatementIncome] = useState('');
  const [itrIncome, setItrIncome] = useState('');
  const [bureauCreditVerified, setBureauCreditVerified] = useState(true);

  // Optional text PDF extraction state
  const [pdfMeta, setPdfMeta] = useState<PdfExtractionResponse | null>(null);
  const [pdfUploading, setPdfUploading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldErrorKey, TranslationKey>>>({});
  const [rawError, setRawError] = useState<string | null>(null);

  const clearFieldError = (field: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const applyPreset = (preset: 'clean' | 'conflict' | 'reject') => {
    setFieldErrors({});
    setRawError(null);
    setPdfMeta(null);
    setPdfError(null);
    setApplicantId('');
    if (preset === 'clean') {
      setApplicantName('Vikramaditya Rao (Sample application)');
      setMonthlyIncome('90000');
      setExistingEmi('12000');
      setCreditScore('755');
      setRequestedAmount('400000');
      setInterestRateAnnual('11.5');
      setLoanTermMonths('36');
      setEmploymentStatus('Salaried (Private Sector)');
      setIncomeSourceNote('Demo Bengaluru salary + Form 16 sample');
      setSalarySlipIncome('90000');
      setSalarySlipVerified(true);
      setBankStatementIncome('89500');
      setItrIncome('89000');
      setBureauCreditVerified(true);
    } else if (preset === 'conflict') {
      setApplicantName('Neha Sharma (Sample application)');
      setMonthlyIncome('85000');
      setExistingEmi('11000');
      setCreditScore('722');
      setRequestedAmount('500000');
      setInterestRateAnnual('');
      setLoanTermMonths('');
      setEmploymentStatus('Salaried (Private Sector)');
      setIncomeSourceNote('Application includes projected bonus (mismatch demo)');
      setSalarySlipIncome('60000');
      setSalarySlipVerified(true);
      setBankStatementIncome('61000');
      setItrIncome('');
      setBureauCreditVerified(true);
    } else {
      setApplicantName('Suresh Patil (Sample application)');
      setMonthlyIncome('32000');
      setExistingEmi('18000');
      setCreditScore('590');
      setRequestedAmount('200000');
      setInterestRateAnnual('');
      setLoanTermMonths('');
      setEmploymentStatus('Salaried (Retail Operations)');
      setIncomeSourceNote('Sub-threshold monthly income & high existing EMI share');
      setSalarySlipIncome('32000');
      setSalarySlipVerified(true);
      setBankStatementIncome('');
      setItrIncome('');
      setBureauCreditVerified(true);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfError(null);
    setPdfMeta(null);
    setPdfUploading(true);
    try {
      const res = await api.extractPdf(file);
      setPdfMeta(res);
      if (res.detected_monthly_income !== null) {
        setSalarySlipIncome(String(res.detected_monthly_income));
        setSalarySlipVerified(true);
        clearFieldError('salarySlipIncome');
      }
      if (res.detected_emi !== null) {
        setExistingEmi(String(res.detected_emi));
        clearFieldError('existingEmi');
      }
      if (res.detected_credit_score !== null) {
        setCreditScore(String(res.detected_credit_score));
        clearFieldError('creditScore');
      }
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setPdfUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRawError(null);
    const nextErrors: Partial<Record<FieldErrorKey, TranslationKey>> = {};

    if (!applicantName.trim() || applicantName.trim().length < 2) {
      nextErrors.applicantName = 'errNameShort';
    }

    const reqAmt = Number(requestedAmount);
    if (!requestedAmount.trim() || !Number.isFinite(reqAmt) || reqAmt <= 0) {
      nextErrors.requestedAmount = 'errRequestedInvalid';
    }

    const parsedIncome = monthlyIncome.trim() === '' ? null : Number(monthlyIncome);
    if (parsedIncome !== null && (!Number.isFinite(parsedIncome) || parsedIncome < 0)) {
      nextErrors.monthlyIncome = 'errIncomeInvalid';
    }

    const parsedEmi = existingEmi.trim() === '' ? null : Number(existingEmi);
    if (parsedEmi !== null && (!Number.isFinite(parsedEmi) || parsedEmi < 0)) {
      nextErrors.existingEmi = 'errEmiInvalid';
    }

    const parsedCredit = creditScore.trim() === '' ? null : Number(creditScore);
    if (
      parsedCredit !== null &&
      (!Number.isInteger(parsedCredit) || parsedCredit < 300 || parsedCredit > 900)
    ) {
      nextErrors.creditScore = 'errCreditInvalid';
    }

    const parsedRate = interestRateAnnual.trim() === '' ? null : Number(interestRateAnnual);
    if (parsedRate !== null && (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 60)) {
      nextErrors.interestRateAnnual = 'errRateInvalid';
    }

    const parsedTerm = loanTermMonths.trim() === '' ? null : Number(loanTermMonths);
    if (
      parsedTerm !== null &&
      (!Number.isInteger(parsedTerm) || parsedTerm < 1 || parsedTerm > 480)
    ) {
      nextErrors.loanTermMonths = 'errTermInvalid';
    }

    const parsedSlip = salarySlipIncome.trim() === '' ? null : Number(salarySlipIncome);
    if (parsedSlip !== null && (!Number.isFinite(parsedSlip) || parsedSlip < 0)) {
      nextErrors.salarySlipIncome = 'errSlipInvalid';
    }

    const parsedBank = bankStatementIncome.trim() === '' ? null : Number(bankStatementIncome);
    if (parsedBank !== null && (!Number.isFinite(parsedBank) || parsedBank < 0)) {
      nextErrors.bankStatementIncome = 'errBankInvalid';
    }

    const parsedItr = itrIncome.trim() === '' ? null : Number(itrIncome);
    if (parsedItr !== null && (!Number.isFinite(parsedItr) || parsedItr < 0)) {
      nextErrors.itrIncome = 'errItrInvalid';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    const payload: CreateApplicationPayload = {
      id: applicantId.trim() ? applicantId.trim() : undefined,
      applicant_name: applicantName.trim(),
      monthly_income: parsedIncome,
      existing_monthly_emi: parsedEmi,
      credit_score: parsedCredit,
      requested_amount: reqAmt,
      interest_rate_annual: parsedRate,
      loan_term_months: parsedTerm,
      employment_status: employmentStatus,
      income_source_note: incomeSourceNote.trim(),
      policy_version: policyVersion,
      salary_slip_income: parsedSlip,
      salary_slip_verified: salarySlipVerified,
      bureau_credit_verified: bureauCreditVerified,
      bank_statement_income: parsedBank,
      itr_income: parsedItr,
      pdf_filename: pdfMeta?.filename,
      pdf_extracted_income: pdfMeta?.detected_monthly_income ?? undefined,
      pdf_extracted_text_preview: pdfMeta?.text_preview,
    };

    setSubmitting(true);
    try {
      const created = await api.createApplication(payload);
      onCreated(created);
    } catch (err) {
      setRawError(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setSubmitting(false);
    }
  };

  const inrPreview = (raw: string, perMonth = false): string | null => {
    if (!raw.trim()) return null;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return null;
    return formatINR(num, perMonth ? t('perMonthUnit') : '');
  };

  const fieldClass = (hasError: boolean, mono = false) =>
    `w-full rounded-lg border bg-[var(--tc-subcard)] px-3 py-2 text-sm text-[var(--tc-text)] placeholder-[var(--tc-text-faint)] transition focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--tc-err-border)] focus:border-[var(--tc-err-text)] focus:ring-[var(--tc-err-text)]/20'
        : 'border-[var(--tc-border)] focus:border-[var(--tc-accent)] focus:ring-[var(--tc-accent)]/20'
    } ${mono ? 'font-mono' : ''}`;

  const firstErrorKey = Object.values(fieldErrors)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--tc-text)]">{t('newTitle')}</h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--tc-text-muted)]">
            {t('newSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--tc-text-faint)]">
            {t('quickExamplesLabel')}
          </span>
          <button
            type="button"
            onClick={() => applyPreset('clean')}
            className="rounded-lg border border-[var(--tc-ok-border)] bg-[var(--tc-ok-bg)] px-3 py-1.5 text-xs font-medium text-[var(--tc-ok-text)] hover:opacity-85"
          >
            {t('presetClean')}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('conflict')}
            className="rounded-lg border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-3 py-1.5 text-xs font-medium text-[var(--tc-warn-text)] hover:opacity-85"
          >
            {t('presetConflict')}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('reject')}
            className="rounded-lg border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] px-3 py-1.5 text-xs font-medium text-[var(--tc-err-text)] hover:opacity-85"
          >
            {t('presetReject')}
          </button>
        </div>
      </div>

      {(rawError || firstErrorKey) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] p-4 text-sm text-[var(--tc-err-text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{rawError ?? (firstErrorKey ? t(firstErrorKey) : '')}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: 3 clear applicant & loan sections */}
        <div className="space-y-5 lg:col-span-7">
          {/* Section 1: Applicant & Employment */}
          <section className="tc-surface space-y-4 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6">
            <div className="-mx-6 -mt-6 mb-2 rounded-t-xl border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/60 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex rounded-md border border-[var(--tc-path-border)] bg-[var(--tc-path-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tc-path)]">
                  01
                </span>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                  {t('newSecApplicant')}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--tc-text-muted)]">{t('newSelfDeclaredHint')}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldRefId')}
                </label>
                <input
                  type="text"
                  value={applicantId}
                  onChange={(e) => setApplicantId(e.target.value)}
                  placeholder={t('phRefId')}
                  className={fieldClass(false, true)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldApplicantName')}
                </label>
                <input
                  type="text"
                  value={applicantName}
                  aria-invalid={Boolean(fieldErrors.applicantName)}
                  onChange={(e) => {
                    setApplicantName(e.target.value);
                    clearFieldError('applicantName');
                  }}
                  placeholder={t('phApplicantName')}
                  className={fieldClass(Boolean(fieldErrors.applicantName))}
                />
                {fieldErrors.applicantName && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.applicantName)}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldOccupation')}
                </label>
                <select
                  value={employmentStatus}
                  onChange={(e) => setEmploymentStatus(e.target.value)}
                  className={fieldClass(false)}
                >
                  <option value="Salaried (Private Sector)">{t('occPrivate')}</option>
                  <option value="Salaried (Public Sector)">{t('occPublic')}</option>
                  <option value="Salaried (Retail Operations)">{t('occRetail')}</option>
                  <option value="Self-Employed (Consulting)">{t('occConsultant')}</option>
                  <option value="Self-Employed (Business)">{t('occBusiness')}</option>
                </select>
              </div>
            </div>
          </section>

          {/* Section 2: Income & Existing Payments */}
          <section className="tc-surface space-y-4 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6">
            <div className="-mx-6 -mt-6 mb-2 flex items-center gap-2.5 rounded-t-xl border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/60 px-6 py-4">
              <span className="inline-flex rounded-md border border-[var(--tc-path-border)] bg-[var(--tc-path-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tc-path)]">
                02
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                {t('newSecIncome')}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldMonthlyIncome')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={monthlyIncome}
                  aria-invalid={Boolean(fieldErrors.monthlyIncome)}
                  onChange={(e) => {
                    setMonthlyIncome(e.target.value);
                    clearFieldError('monthlyIncome');
                  }}
                  placeholder={t('phMonthlyIncome')}
                  className={fieldClass(Boolean(fieldErrors.monthlyIncome), true)}
                />
                {inrPreview(monthlyIncome, true) && !fieldErrors.monthlyIncome && (
                  <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                    {inrPreview(monthlyIncome, true)}
                  </p>
                )}
                {fieldErrors.monthlyIncome && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.monthlyIncome)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldExistingEmi')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={existingEmi}
                  aria-invalid={Boolean(fieldErrors.existingEmi)}
                  onChange={(e) => {
                    setExistingEmi(e.target.value);
                    clearFieldError('existingEmi');
                  }}
                  placeholder={t('phExistingEmi')}
                  className={fieldClass(Boolean(fieldErrors.existingEmi), true)}
                />
                {inrPreview(existingEmi, true) && !fieldErrors.existingEmi && (
                  <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                    {inrPreview(existingEmi, true)}
                  </p>
                )}
                {fieldErrors.existingEmi && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.existingEmi)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldCreditScore')}
                </label>
                <input
                  type="number"
                  value={creditScore}
                  aria-invalid={Boolean(fieldErrors.creditScore)}
                  onChange={(e) => {
                    setCreditScore(e.target.value);
                    clearFieldError('creditScore');
                  }}
                  placeholder={t('phCreditScore')}
                  className={fieldClass(Boolean(fieldErrors.creditScore), true)}
                />
                {fieldErrors.creditScore && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.creditScore)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldIncomeNote')}
                </label>
                <input
                  type="text"
                  value={incomeSourceNote}
                  onChange={(e) => setIncomeSourceNote(e.target.value)}
                  placeholder={t('phIncomeNote')}
                  className={fieldClass(false)}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Requested Loan & Rule Set */}
          <section className="tc-surface space-y-4 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6">
            <div className="-mx-6 -mt-6 mb-2 flex items-center gap-2.5 rounded-t-xl border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/60 px-6 py-4">
              <span className="inline-flex rounded-md border border-[var(--tc-path-border)] bg-[var(--tc-path-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tc-path)]">
                03
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                {t('newSecLoan')}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldRequestedAmount')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={requestedAmount}
                  aria-invalid={Boolean(fieldErrors.requestedAmount)}
                  onChange={(e) => {
                    setRequestedAmount(e.target.value);
                    clearFieldError('requestedAmount');
                  }}
                  className={fieldClass(Boolean(fieldErrors.requestedAmount), true)}
                />
                {inrPreview(requestedAmount) && !fieldErrors.requestedAmount && (
                  <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                    {inrPreview(requestedAmount)}
                  </p>
                )}
                {fieldErrors.requestedAmount && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.requestedAmount)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldRuleSet')}
                </label>
                <select
                  value={policyVersion}
                  onChange={(e) => setPolicyVersion(e.target.value)}
                  className={fieldClass(false, true)}
                >
                  {policies.map((p) => (
                    <option key={p.version} value={p.version}>
                      {translatePolicyName(p.version, p.name, t)} ({p.version})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldInterestRate')}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={interestRateAnnual}
                  aria-invalid={Boolean(fieldErrors.interestRateAnnual)}
                  onChange={(e) => {
                    setInterestRateAnnual(e.target.value);
                    clearFieldError('interestRateAnnual');
                  }}
                  placeholder={t('phInterestRate')}
                  className={fieldClass(Boolean(fieldErrors.interestRateAnnual), true)}
                />
                {fieldErrors.interestRateAnnual && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.interestRateAnnual)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                  {t('fldLoanTerm')}
                </label>
                <input
                  type="number"
                  value={loanTermMonths}
                  aria-invalid={Boolean(fieldErrors.loanTermMonths)}
                  onChange={(e) => {
                    setLoanTermMonths(e.target.value);
                    clearFieldError('loanTermMonths');
                  }}
                  placeholder={t('phLoanTerm')}
                  className={fieldClass(Boolean(fieldErrors.loanTermMonths), true)}
                />
                {fieldErrors.loanTermMonths && (
                  <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                    {t(fieldErrors.loanTermMonths)}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right column: Section 4 Supporting Information & Submit */}
        <div className="lg:col-span-5">
          <section className="tc-surface space-y-4 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6">
            <div className="-mx-6 -mt-6 mb-2 rounded-t-xl border-b border-[var(--tc-border)] bg-[var(--tc-subcard)]/60 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex rounded-md border border-[var(--tc-path-border)] bg-[var(--tc-path-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tc-path)]">
                  04
                </span>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--tc-text)]">
                  {t('newSecSupporting')}
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--tc-text-muted)]">
                {t('formSection2Sub')}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                {t('fldSalarySlip')}
              </label>
              <input
                type="number"
                step="any"
                value={salarySlipIncome}
                aria-invalid={Boolean(fieldErrors.salarySlipIncome)}
                onChange={(e) => {
                  setSalarySlipIncome(e.target.value);
                  clearFieldError('salarySlipIncome');
                }}
                placeholder={t('phSalarySlip')}
                className={fieldClass(Boolean(fieldErrors.salarySlipIncome), true)}
              />
              {inrPreview(salarySlipIncome, true) && !fieldErrors.salarySlipIncome && (
                <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                  {inrPreview(salarySlipIncome, true)}
                </p>
              )}
              {fieldErrors.salarySlipIncome && (
                <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                  {t(fieldErrors.salarySlipIncome)}
                </p>
              )}
              <label className="mt-2.5 flex items-start gap-2.5 text-xs leading-relaxed text-[var(--tc-text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={salarySlipVerified}
                  onChange={(e) => setSalarySlipVerified(e.target.checked)}
                  className="mt-0.5 shrink-0 rounded border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] accent-[var(--tc-accent-btn)]"
                />
                <span>{t('chkSalarySlipChecked')}</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                {t('fldBankStatement')}
              </label>
              <input
                type="number"
                step="any"
                value={bankStatementIncome}
                aria-invalid={Boolean(fieldErrors.bankStatementIncome)}
                onChange={(e) => {
                  setBankStatementIncome(e.target.value);
                  clearFieldError('bankStatementIncome');
                }}
                placeholder={t('phBankStatement')}
                className={fieldClass(Boolean(fieldErrors.bankStatementIncome), true)}
              />
              {inrPreview(bankStatementIncome, true) && !fieldErrors.bankStatementIncome && (
                <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                  {inrPreview(bankStatementIncome, true)}
                </p>
              )}
              {fieldErrors.bankStatementIncome && (
                <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                  {t(fieldErrors.bankStatementIncome)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--tc-text-muted)] mb-1.5">
                {t('fldForm16Itr')}
              </label>
              <input
                type="number"
                step="any"
                value={itrIncome}
                aria-invalid={Boolean(fieldErrors.itrIncome)}
                onChange={(e) => {
                  setItrIncome(e.target.value);
                  clearFieldError('itrIncome');
                }}
                placeholder={t('phForm16Itr')}
                className={fieldClass(Boolean(fieldErrors.itrIncome), true)}
              />
              {inrPreview(itrIncome, true) && !fieldErrors.itrIncome && (
                <p className="mt-1 font-mono text-[11px] text-[var(--tc-text-faint)]">
                  {inrPreview(itrIncome, true)}
                </p>
              )}
              {fieldErrors.itrIncome && (
                <p className="mt-1 text-xs text-[var(--tc-err-text)]">
                  {t(fieldErrors.itrIncome)}
                </p>
              )}
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--tc-text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={bureauCreditVerified}
                  onChange={(e) => setBureauCreditVerified(e.target.checked)}
                  className="mt-0.5 shrink-0 rounded border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] accent-[var(--tc-accent-btn)]"
                />
                <span>{t('chkBureauChecked')}</span>
              </label>
            </div>

            {/* Optional text-based PDF extraction */}
            <div className="rounded-lg border border-dashed border-[var(--tc-border-strong)] bg-[var(--tc-subcard)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--tc-text)]">{t('pdfTitle')}</span>
                <span className="text-[10px] font-mono text-[var(--tc-text-faint)] shrink-0">
                  {t('pdfBadge')}
                </span>
              </div>
              <label className="mt-2.5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--tc-border)] bg-[var(--tc-card)] px-3 py-2 text-xs font-medium text-[var(--tc-text-muted)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]">
                <FileUp className="h-3.5 w-3.5" />
                {pdfUploading ? t('pdfReadingBtn') : t('pdfUploadBtn')}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>
              {pdfError && <p className="mt-2 text-xs text-[var(--tc-err-text)]">{pdfError}</p>}
              {pdfMeta && (
                <div className="mt-2.5 space-y-1 text-xs text-[var(--tc-info-text)]">
                  <div className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t('pdfReadSuccess', {
                        filename: pdfMeta.filename,
                        pages: formatNumber(pdfMeta.page_count),
                      })}
                    </span>
                  </div>
                  {pdfMeta.detected_monthly_income !== null && (
                    <p className="font-mono text-[11px] text-[var(--tc-text-muted)]">
                      {t('pdfDetectedAmount', {
                        amount: formatINR(pdfMeta.detected_monthly_income),
                      })}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--tc-border)] pt-4 space-y-3">
              <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                {t('newSubmitOutcomeNote')}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[var(--tc-accent-btn)] px-4 py-3 text-sm font-semibold text-[var(--tc-accent-btn-text)] shadow-sm transition hover:bg-[var(--tc-accent-btn-hover)] disabled:opacity-50"
              >
                {submitting ? t('submittingAppBtn') : t('submitAppBtn')}
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};
