import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  GitBranch,
  GitCompare,
  Globe,
  History,
  Layers,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { ApplicationSummary } from '../types';
import { RecommendationBadge } from '../components/StatusBadge';
import { TrustChainLogo } from '../components/TrustChainLogo';
import { useI18n } from '../contexts/LanguageContext';
import { formatApplicantDisplayName } from '../i18n/domainFormatters';
import { useTheme } from '../contexts/ThemeContext';
import { SUPPORTED_LANGUAGES, type LocaleCode } from '../i18n/types';
import type { TranslationKey } from '../i18n/en';

export type LandingTarget =
  | { kind: 'overview' }
  | { kind: 'applications' }
  | { kind: 'new' }
  | { kind: 'app'; id: string; tab: 'detail' | 'graph' | 'replay' | 'audit' };

interface LandingViewProps {
  applications: ApplicationSummary[];
  totalApplications: number;
  onNavigate: (target: LandingTarget) => void;
}

interface FlowStage {
  id: 'application' | 'sources' | 'compare' | 'rules' | 'result' | 'audit';
  titleKey: TranslationKey;
  tagKey: TranslationKey;
  descKey: TranslationKey;
  previewKey: TranslationKey;
  icon: React.ReactNode;
  target: LandingTarget;
  depthOffset: string;
}

export const LandingView: React.FC<LandingViewProps> = ({
  applications,
  totalApplications,
  onNavigate,
}) => {
  const { locale, setLocale, t, formatINR, formatNumber } = useI18n();
  const { theme, setTheme } = useTheme();

  const stages: FlowStage[] = [
    {
      id: 'application',
      titleKey: 'landStage1Title',
      tagKey: 'landStage1Tag',
      descKey: 'landStage1Desc',
      previewKey: 'landStage1Preview',
      icon: <FileText className="h-4 w-4" />,
      target: { kind: 'new' },
      depthOffset: 'lg:translate-y-0',
    },
    {
      id: 'sources',
      titleKey: 'landStage2Title',
      tagKey: 'landStage2Tag',
      descKey: 'landStage2Desc',
      previewKey: 'landStage2Preview',
      icon: <Database className="h-4 w-4" />,
      target: { kind: 'app', id: 'APP-2026-101', tab: 'graph' },
      depthOffset: 'lg:translate-y-3',
    },
    {
      id: 'compare',
      titleKey: 'landStage3Title',
      tagKey: 'landStage3Tag',
      descKey: 'landStage3Desc',
      previewKey: 'landStage3Preview',
      icon: <Scale className="h-4 w-4" />,
      target: { kind: 'app', id: 'APP-2026-103', tab: 'detail' },
      depthOffset: 'lg:-translate-y-1',
    },
    {
      id: 'rules',
      titleKey: 'landStage4Title',
      tagKey: 'landStage4Tag',
      descKey: 'landStage4Desc',
      previewKey: 'landStage4Preview',
      icon: <GitCompare className="h-4 w-4" />,
      target: { kind: 'app', id: 'APP-2026-105', tab: 'replay' },
      depthOffset: 'lg:translate-y-3',
    },
    {
      id: 'result',
      titleKey: 'landStage5Title',
      tagKey: 'landStage5Tag',
      descKey: 'landStage5Desc',
      previewKey: 'landStage5Preview',
      icon: <CheckCircle2 className="h-4 w-4" />,
      target: { kind: 'app', id: 'APP-2026-101', tab: 'detail' },
      depthOffset: 'lg:translate-y-0',
    },
    {
      id: 'audit',
      titleKey: 'landStage6Title',
      tagKey: 'landStage6Tag',
      descKey: 'landStage6Desc',
      previewKey: 'landStage6Preview',
      icon: <History className="h-4 w-4" />,
      target: { kind: 'app', id: 'APP-2026-101', tab: 'audit' },
      depthOffset: 'lg:translate-y-2',
    },
  ];

  const [selectedStageId, setSelectedStageId] = useState<FlowStage['id']>('compare');
  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[2];

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedStageId(stages[(idx + 1) % stages.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedStageId(stages[(idx - 1 + stages.length) % stages.length].id);
    }
  };

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const appById = new Map(applications.map((a) => [a.id, a]));
  const guidedCases: {
    id: string;
    fallbackName: string;
    fallbackAmount: number;
    fallbackRec: 'APPROVE' | 'HUMAN REVIEW' | 'REJECT';
    labelKey: TranslationKey;
    descKey: TranslationKey;
    btnKey: TranslationKey;
    tab: 'detail' | 'replay';
  }[] = [
    {
      id: 'APP-2026-101',
      fallbackName: 'Ananya Iyer',
      fallbackAmount: 500000,
      fallbackRec: 'APPROVE',
      labelKey: 'landCaseMatchLabel',
      descKey: 'landCaseMatchDesc',
      btnKey: 'landCaseOpenBtn',
      tab: 'detail',
    },
    {
      id: 'APP-2026-103',
      fallbackName: 'Meera Krishnan',
      fallbackAmount: 450000,
      fallbackRec: 'HUMAN REVIEW',
      labelKey: 'landCaseMismatchLabel',
      descKey: 'landCaseMismatchDesc',
      btnKey: 'landCaseOpenBtn',
      tab: 'detail',
    },
    {
      id: 'APP-2026-105',
      fallbackName: 'Kavita Nair',
      fallbackAmount: 300000,
      fallbackRec: 'APPROVE',
      labelKey: 'landCaseReplayLabel',
      descKey: 'landCaseReplayDesc',
      btnKey: 'landCaseReplayBtn',
      tab: 'replay',
    },
  ];

  const howSteps: { num: string; titleKey: TranslationKey; bodyKey: TranslationKey }[] = [
    { num: '01', titleKey: 'landStep1Title', bodyKey: 'landStep1Body' },
    { num: '02', titleKey: 'landStep2Title', bodyKey: 'landStep2Body' },
    { num: '03', titleKey: 'landStep3Title', bodyKey: 'landStep3Body' },
    { num: '04', titleKey: 'landStep4Title', bodyKey: 'landStep4Body' },
  ];

  const capabilities: {
    titleKey: TranslationKey;
    bodyKey: TranslationKey;
    icon: React.ReactNode;
    target: LandingTarget;
  }[] = [
    {
      titleKey: 'landCap1Title',
      bodyKey: 'landCap1Body',
      icon: <Database className="h-4 w-4 text-[var(--tc-accent)]" />,
      target: { kind: 'app', id: 'APP-2026-104', tab: 'detail' },
    },
    {
      titleKey: 'landCap2Title',
      bodyKey: 'landCap2Body',
      icon: <Scale className="h-4 w-4 text-[var(--tc-accent)]" />,
      target: { kind: 'app', id: 'APP-2026-103', tab: 'detail' },
    },
    {
      titleKey: 'landCap3Title',
      bodyKey: 'landCap3Body',
      icon: <CheckCircle2 className="h-4 w-4 text-[var(--tc-accent)]" />,
      target: { kind: 'app', id: 'APP-2026-101', tab: 'detail' },
    },
    {
      titleKey: 'landCap4Title',
      bodyKey: 'landCap4Body',
      icon: <GitCompare className="h-4 w-4 text-[var(--tc-accent)]" />,
      target: { kind: 'app', id: 'APP-2026-105', tab: 'replay' },
    },
    {
      titleKey: 'landCap5Title',
      bodyKey: 'landCap5Body',
      icon: <ShieldCheck className="h-4 w-4 text-[var(--tc-accent)]" />,
      target: { kind: 'app', id: 'APP-2026-101', tab: 'audit' },
    },
  ];

  const appCountDisplay = formatNumber(totalApplications || applications.length || 24);

  return (
    <div className="min-h-screen bg-[var(--tc-canvas)] text-[var(--tc-text)] transition-colors">
      {/* Clean Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--tc-border)] bg-[var(--tc-panel)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <TrustChainLogo />
            <div>
              <div className="text-sm font-bold tracking-tight text-[var(--tc-text)]">
                {t('appName')}
              </div>
              <div className="text-[11px] text-[var(--tc-text-faint)]">{t('appSubtitle')}</div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-3" aria-label={t('workspaceSection')}>
            <button
              type="button"
              onClick={() => onNavigate({ kind: 'overview' })}
              className="inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tc-text-muted)] transition hover:bg-[var(--tc-hover)] hover:text-[var(--tc-text)]"
            >
              {t('navOverview')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ kind: 'applications' })}
              className="inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tc-text-muted)] transition hover:bg-[var(--tc-hover)] hover:text-[var(--tc-text)]"
            >
              {t('navApplications')}
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-2.5 py-1 text-xs text-[var(--tc-text-muted)]">
              <Globe className="h-3.5 w-3.5 text-[var(--tc-accent)] shrink-0" />
              <span className="sr-only">{t('languageLabel')}</span>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as LocaleCode)}
                aria-label={t('languageLabel')}
                className="bg-transparent text-xs font-medium text-[var(--tc-text)] focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-[var(--tc-panel)] text-[var(--tc-text)]"
                  >
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <div
              role="group"
              aria-label={t('themeLabel')}
              className="inline-flex items-center rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                  theme === 'light'
                    ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] border border-[var(--tc-accent-border)]'
                    : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)] border border-transparent'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('themeLight')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                  theme === 'dark'
                    ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] border border-[var(--tc-accent-border)]'
                    : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)] border border-transparent'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('themeDark')}</span>
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main className="tc-view-enter mx-auto max-w-[1380px] px-4 py-10 space-y-14 sm:px-6 lg:px-8 lg:py-12">
        {/* 1. Hero Section + Interactive Decision Flow */}
        <section className="space-y-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-5 lg:col-span-7">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-accent)]">
                {t('landHeroEyebrow')}
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-[var(--tc-text)] sm:text-4xl lg:leading-[1.15]">
                {t('landHeroHeadline')}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[var(--tc-text-muted)]">
                {t('landHeroBody')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ kind: 'overview' })}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--tc-accent-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--tc-accent-btn-text)] shadow-sm transition hover:bg-[var(--tc-accent-btn-hover)]"
                >
                  {t('landCtaPrimary')}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToHowItWorks}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-card)] px-5 py-2.5 text-sm font-medium text-[var(--tc-text)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
                >
                  {t('landCtaSecondary')}
                </button>
              </div>

              <div className="rounded-lg border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--tc-warn-text)] max-w-2xl">
                {t('landSyntheticNote')}
              </div>
            </div>

            {/* Layered Dark Navy Floating Summary Preview Card */}
            {(() => {
              const heroCase = appById.get('APP-2026-103');
              const heroName = formatApplicantDisplayName(heroCase?.applicant_name ?? 'Meera Krishnan');
              const heroIncome = heroCase?.monthly_income ?? 95000;
              const heroRec = heroCase?.recommendation ?? 'HUMAN REVIEW';
              return (
                <div className="relative lg:col-span-5">
                  <div
                    className="hidden sm:block absolute -inset-x-2.5 -bottom-2.5 top-3 rounded-2xl border border-[#4a5263]/60 bg-[#2d323d]/55"
                    aria-hidden="true"
                  />
                  <div className="tc-charcoal-surface relative rounded-2xl border border-[#4a5263] p-5 text-[#f3f4f6] space-y-4">
                    <div className="flex items-center justify-between border-b border-[#464e5e] pb-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#ec7442]">
                          {t('landCaseBadge')} · APP-2026-103
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-white">
                          {heroName}
                        </div>
                      </div>
                      <RecommendationBadge recommendation={heroRec} size="sm" />
                    </div>

                    {/* Staggered layered metric cards */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg border border-[#4d5566] bg-[#414857] p-3">
                        <div className="text-[11px] text-[#d0d5df]">{t('srcSelfDeclared')}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-white">
                          {formatINR(heroIncome, t('perMonthUnit'))}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#7c4945] bg-[#452e31] p-3 sm:translate-y-1.5">
                        <div className="text-[11px] text-[#f0b4af]">{t('srcSalarySlip')}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-[#fca5a5]">
                          {formatINR(68000, t('perMonthUnit'))}
                        </div>
                      </div>
                    </div>

                    {/* Restrained orange connector strip */}
                    <div className="flex items-center gap-2 text-[11px] text-[#f08355]">
                      <span className="h-[2px] flex-1 bg-[#ec7442]/60" aria-hidden="true" />
                      <span className="font-medium">{t('kpiMismatch')}</span>
                      <span className="h-[2px] flex-1 bg-[#ec7442]/60" aria-hidden="true" />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#464e5e] bg-[#2a2f39] px-3.5 py-2.5 text-xs">
                      <span className="text-[#d1d5db]">{t('ruleSetLabel')}: v1.0-baseline</span>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ kind: 'app', id: 'APP-2026-103', tab: 'detail' })
                        }
                        className="inline-flex items-center gap-1 font-semibold text-[#ec7442] hover:underline"
                      >
                        {t('landCaseOpenBtn')} <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 2. Interactive Decision-Flow Visual */}
          <div className="tc-surface rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-panel)] p-6 space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-accent)]">
                  {t('landFlowEyebrow')}
                </div>
                <h2 className="text-xl font-bold text-[var(--tc-text)]">{t('landFlowTitle')}</h2>
                <p className="text-sm text-[var(--tc-text-muted)]">{t('landFlowSubtitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'app', id: 'APP-2026-101', tab: 'graph' })}
                className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-card)] px-3.5 py-2 text-xs font-semibold text-[var(--tc-text)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)] shrink-0"
              >
                <GitBranch className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
                {t('landFlowGraphLink')}
              </button>
            </div>

            {/* Layered floating workflow blocks with restrained orange connecting pathways */}
            <div className="relative py-2">
              {/* Restrained curved orange SVG pathway with brief single pulse on stage selection */}
              <svg
                key={activeStage.id}
                className="pointer-events-none absolute inset-x-6 top-1/2 hidden h-10 -translate-y-1/2 lg:block"
                viewBox="0 0 1000 40"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="tcFlowArrow"
                    viewBox="0 0 8 8"
                    refX="6"
                    refY="4"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 7 4 L 0 7 z" fill="#ec7442" fillOpacity="0.8" />
                  </marker>
                </defs>
                <path
                  d="M 20 20 Q 105 8, 190 22 T 375 18 T 565 22 T 755 18 T 978 20"
                  fill="none"
                  stroke="#ec7442"
                  strokeOpacity="0.28"
                  strokeWidth="2"
                />
                <path
                  d="M 20 20 Q 105 8, 190 22 T 375 18 T 565 22 T 755 18 T 978 20"
                  fill="none"
                  stroke="#ec7442"
                  strokeWidth="2"
                  className="tc-path-pulse-once"
                  markerEnd="url(#tcFlowArrow)"
                />
              </svg>

              <div className="tc-stagger relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {stages.map((stage, idx) => {
                  const isSelected = stage.id === activeStage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedStageId(stage.id)}
                      onKeyDown={(e) => handleStageKeyDown(e, idx)}
                      className={`group relative flex flex-col justify-between rounded-xl border p-4 text-left transition shadow-sm ${
                        stage.depthOffset
                      } ${
                        isSelected
                          ? 'border-[#ec7442] bg-[#363c48] text-[#f3f4f6] shadow-md ring-1 ring-[#ec7442]/45'
                          : 'border-[var(--tc-border)] bg-[var(--tc-card)] text-[var(--tc-text)] hover:border-[#ec7442]/60 hover:shadow'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${
                            isSelected
                              ? 'border-[#ec7442]/50 bg-[#ec7442]/15 text-[#ec7442]'
                              : 'border-[var(--tc-border)] bg-[var(--tc-subcard)] text-[var(--tc-accent)]'
                          }`}
                        >
                          {stage.icon}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider ${
                            isSelected ? 'text-[#ec7442]' : 'text-[var(--tc-text-faint)]'
                          }`}
                        >
                          {t(stage.tagKey)}
                        </span>
                      </div>
                      <div className="mt-3 text-xs font-semibold leading-snug">
                        {t(stage.titleKey)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage Detail Inspector connected to live screens */}
            <div className="tc-charcoal-surface rounded-xl border border-[#4a5263] p-5 text-[#f3f4f6]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[#f08355]">
                      {t('landFlowInspectorLabel')}:
                    </span>
                    <span className="font-semibold text-white">
                      {t(activeStage.titleKey)}
                    </span>
                    <span className="rounded border border-[#ec7442]/45 bg-[#ec7442]/18 px-2 py-0.5 text-[11px] font-medium text-[#f6ac8b]">
                      {t(activeStage.tagKey)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#e1e4ea]">{t(activeStage.descKey)}</p>
                  <div className="inline-block rounded-md border border-[#464e5e] bg-[#2a2f39] px-3 py-1.5 font-mono text-xs text-[#d0d5df]">
                    {t(activeStage.previewKey)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(activeStage.target)}
                  className="inline-flex items-center gap-2 self-start rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--tc-accent-btn-hover)] shrink-0 lg:self-center"
                >
                  {t('landFlowOpenScreen')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-4 border-t border-[#464e5e] pt-3 text-[11px] leading-relaxed text-[#c2c8d4]">
                {t('landFlowIllustrativeNote')}
              </p>
            </div>
          </div>
        </section>

        {/* 3. How It Works */}
        <section id="how-it-works" className="scroll-mt-20 space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--tc-text)]">
              {t('landHowTitle')}
            </h2>
            <p className="text-sm text-[var(--tc-text-muted)]">{t('landHowSub')}</p>
          </div>

          <div className="tc-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howSteps.map((step, idx) => (
              <div
                key={step.num}
                className="tc-card-interactive relative rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center rounded-md border border-[#c96a1b]/35 bg-[#c96a1b]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#c96a1b]">
                    {step.num}
                  </span>
                  {idx < howSteps.length - 1 && (
                    <ArrowRight
                      className="hidden h-4 w-4 text-[#c96a1b]/60 lg:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="text-sm font-semibold text-[var(--tc-text)]">{t(step.titleKey)}</h3>
                <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                  {t(step.bodyKey)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Key Capabilities */}
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--tc-text)]">
              {t('landCapTitle')}
            </h2>
            <p className="text-sm text-[var(--tc-text-muted)]">{t('landCapSub')}</p>
          </div>

          <div className="tc-stagger grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((cap) => (
              <div
                key={cap.titleKey}
                className="tc-card-interactive flex flex-col justify-between rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 shadow-sm space-y-4"
              >
                <div className="space-y-2">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)]">
                    {cap.icon}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--tc-text)]">{t(cap.titleKey)}</h3>
                  <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                    {t(cap.bodyKey)}
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate(cap.target)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tc-accent)] hover:underline"
                  >
                    {t('landCapOpenLink')}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Guided Demo Entry */}
        <section className="tc-surface rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-panel)] p-6 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight text-[var(--tc-text)]">
                {t('landDemoTitle')}
              </h2>
              <p className="text-sm text-[var(--tc-text-muted)]">
                {t('landDemoSub', { count: appCountDisplay })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ kind: 'applications' })}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-card)] px-3.5 py-2 text-xs font-semibold text-[var(--tc-text)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)] shrink-0"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
              {t('landDemoAllLink')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {guidedCases.map((item) => {
              const live = appById.get(item.id);
              const applicantName = formatApplicantDisplayName(
                live?.applicant_name ?? item.fallbackName
              );
              const requestedAmt = live?.requested_amount ?? item.fallbackAmount;
              const rec = live?.recommendation ?? item.fallbackRec;

              return (
                <div
                  key={item.id}
                  className="tc-card-interactive flex flex-col justify-between rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 shadow-sm space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--tc-accent)]">
                        {t(item.labelKey)}
                      </span>
                      <span className="rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tc-warn-text)]">
                        {t('landCaseBadge')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs text-[var(--tc-text-faint)]">
                          {item.id}
                        </div>
                        <div className="text-sm font-semibold text-[var(--tc-text)]">
                          {applicantName}
                        </div>
                      </div>
                      <RecommendationBadge recommendation={rec} size="sm" />
                    </div>

                    <div className="font-mono text-xs text-[var(--tc-text-soft)]">
                      {t('lblRequested')}: {formatINR(requestedAmt)}
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--tc-text-muted)]">
                      {t(item.descKey)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate({ kind: 'app', id: item.id, tab: item.tab })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--tc-accent)] transition hover:opacity-90"
                  >
                    {t(item.btnKey)}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
