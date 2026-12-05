import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  GitBranch,
  GitCompare,
  Globe,
  History,
  Home,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { api } from './api';
import type {
  ApplicationDetailResponse,
  ApplicationSummary,
  OverviewResponse,
  PolicyVersionInfo,
} from './types';
import { LandingView, type LandingTarget } from './views/LandingView';
import { OverviewView } from './views/OverviewView';
import { ApplicationsView } from './views/ApplicationsView';
import { NewApplicationView } from './views/NewApplicationView';
import { DecisionDetailView } from './views/DecisionDetailView';
import { EvidenceGraphView } from './views/EvidenceGraphView';
import { DecisionReplayView } from './views/DecisionReplayView';
import { AuditTrailView } from './views/AuditTrailView';
import { RecommendationBadge } from './components/StatusBadge';
import { TrustChainLogo } from './components/TrustChainLogo';
import { useTheme } from './contexts/ThemeContext';
import { useI18n } from './contexts/LanguageContext';
import { formatApplicantDisplayName } from './i18n/domainFormatters';
import { SUPPORTED_LANGUAGES, type LocaleCode } from './i18n/types';

type PrimaryNav = 'landing' | 'overview' | 'applications' | 'new' | 'workspace';
type WorkspaceTab = 'detail' | 'graph' | 'replay' | 'audit';

function parseLocationRoute(): {
  nav: PrimaryNav;
  tab: WorkspaceTab;
  appId: string | null;
} {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const tabMatch = path.match(/^\/applications\/([^/]+)\/(graph|replay|audit)$/);
  if (tabMatch) {
    return {
      nav: 'workspace',
      tab: tabMatch[2] as WorkspaceTab,
      appId: decodeURIComponent(tabMatch[1]),
    };
  }
  const appMatch = path.match(/^\/applications\/([^/]+)$/);
  if (appMatch) {
    return { nav: 'workspace', tab: 'detail', appId: decodeURIComponent(appMatch[1]) };
  }
  if (path === '/overview') {
    return { nav: 'overview', tab: 'detail', appId: null };
  }
  if (path === '/applications') {
    return { nav: 'applications', tab: 'detail', appId: null };
  }
  if (path === '/new') {
    return { nav: 'new', tab: 'detail', appId: null };
  }
  return { nav: 'landing', tab: 'detail', appId: null };
}

function buildRoutePath(nav: PrimaryNav, tab: WorkspaceTab, appId: string | null): string {
  if (nav === 'workspace' && appId) {
    if (tab === 'graph' || tab === 'replay' || tab === 'audit') {
      return `/applications/${encodeURIComponent(appId)}/${tab}`;
    }
    return `/applications/${encodeURIComponent(appId)}`;
  }
  if (nav === 'overview') return '/overview';
  if (nav === 'applications') return '/applications';
  if (nav === 'new') return '/new';
  return '/';
}

const SIDEBAR_STORAGE_KEY = 'trustchain_sidebar_collapsed';

function readStoredSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function App() {
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();

  const initialRoute = parseLocationRoute();
  const [nav, setNav] = useState<PrimaryNav>(initialRoute.nav);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>(initialRoute.tab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readStoredSidebarCollapsed);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [policies, setPolicies] = useState<PolicyVersionInfo[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<ApplicationDetailResponse | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(Boolean(initialRoute.appId));
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [hasInAppHistory, setHasInAppHistory] = useState(false);

  const pushRoute = useCallback(
    (nextNav: PrimaryNav, nextTab: WorkspaceTab = 'detail', appId: string | null = null) => {
      const targetPath = buildRoutePath(nextNav, nextTab, appId);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ inApp: true }, '', targetPath);
        setHasInAppHistory(true);
      }
    },
    []
  );

  const loadCoreData = useCallback(async () => {
    try {
      setErrorBanner(null);
      const [ov, apps, pols] = await Promise.all([
        api.getOverview(),
        api.listApplications(),
        api.listPolicies(),
      ]);
      setOverview(ov);
      setApplications(apps);
      setPolicies(pols);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : null);
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
    if (initialRoute.appId) {
      api
        .getApplicationDetail(initialRoute.appId)
        .then((detail) => setSelectedDetail(detail))
        .catch((err) =>
          setErrorBanner(err instanceof Error ? err.message : t('backendConnectError'))
        )
        .finally(() => setLoadingDetail(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCoreData]);

  useEffect(() => {
    const handlePopState = async () => {
      const parsed = parseLocationRoute();
      setNav(parsed.nav);
      setWorkspaceTab(parsed.tab);
      setMobileMenuOpen(false);
      if (parsed.nav === 'workspace' && parsed.appId) {
        if (!selectedDetail || selectedDetail.application.id !== parsed.appId) {
          setLoadingDetail(true);
          try {
            const detail = await api.getApplicationDetail(parsed.appId);
            setSelectedDetail(detail);
          } catch (err) {
            setErrorBanner(err instanceof Error ? err.message : t('backendConnectError'));
          } finally {
            setLoadingDetail(false);
          }
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedDetail, t]);

  const navigatePrimary = (target: PrimaryNav) => {
    setNav(target);
    setMobileMenuOpen(false);
    pushRoute(target, workspaceTab, selectedDetail?.application.id ?? null);
  };

  const switchWorkspaceTab = (tab: WorkspaceTab) => {
    setNav('workspace');
    setWorkspaceTab(tab);
    setMobileMenuOpen(false);
    pushRoute('workspace', tab, selectedDetail?.application.id ?? null);
  };

  const openApplication = async (id: string, tab: WorkspaceTab = 'detail') => {
    setLoadingDetail(true);
    setErrorBanner(null);
    setWorkspaceTab(tab);
    setNav('workspace');
    setMobileMenuOpen(false);
    pushRoute('workspace', tab, id);
    try {
      const detail = await api.getApplicationDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const refreshSelectedAndOverview = async () => {
    if (!selectedDetail) return;
    const [detail, ov, apps] = await Promise.all([
      api.getApplicationDetail(selectedDetail.application.id),
      api.getOverview(),
      api.listApplications(),
    ]);
    setSelectedDetail(detail);
    setOverview(ov);
    setApplications(apps);
  };

  const handleCreatedApplication = async (created: ApplicationDetailResponse) => {
    setSelectedDetail(created);
    setWorkspaceTab('detail');
    setNav('workspace');
    pushRoute('workspace', 'detail', created.application.id);
    await loadCoreData();
  };

  const handleVerifyGlobalAudit = async () => {
    setVerifyingAudit(true);
    try {
      const res = await api.verifyGlobalAudit();
      setOverview((prev) => (prev ? { ...prev, audit_integrity: res } : prev));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setVerifyingAudit(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemoData();
      setConfirmResetOpen(false);
      setSelectedDetail(null);
      setNav('overview');
      pushRoute('overview');
      await loadCoreData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : t('backendConnectError'));
    } finally {
      setResetting(false);
    }
  };

  const handleLandingNavigate = (target: LandingTarget) => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (target.kind === 'overview') {
      navigatePrimary('overview');
    } else if (target.kind === 'applications') {
      navigatePrimary('applications');
    } else if (target.kind === 'new') {
      navigatePrimary('new');
    } else {
      openApplication(target.id, target.tab);
    }
  };

  const primaryNavItems: { key: PrimaryNav; label: string; icon: React.ReactNode }[] = [
    { key: 'landing', label: t('landNavHome'), icon: <Home className="h-4 w-4" /> },
    { key: 'overview', label: t('navOverview'), icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'applications', label: t('navApplications'), icon: <Layers className="h-4 w-4" /> },
    { key: 'new', label: t('navNewApplication'), icon: <FilePlus2 className="h-4 w-4" /> },
  ];

  const workspaceTabs: { key: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    { key: 'detail', label: t('tabSummaryChecks'), icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { key: 'graph', label: t('tabWhereInfoCameFrom'), icon: <GitBranch className="h-3.5 w-3.5" /> },
    { key: 'replay', label: t('tabRecheckRules'), icon: <GitCompare className="h-3.5 w-3.5" /> },
    { key: 'audit', label: t('tabActivityRecord'), icon: <History className="h-3.5 w-3.5" /> },
  ];

  const renderSidebarContent = (collapsed: boolean, showCollapseToggle: boolean) => (
    <div className="flex h-full flex-col justify-between text-[var(--tc-sidebar-text)]">
      <div className="space-y-5">
        {/* Brand + Collapse Chevron */}
        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => navigatePrimary('landing')}
            title={collapsed ? t('appName') : undefined}
            aria-label={collapsed ? `${t('appName')} — ${t('landNavHome')}` : undefined}
            className={`group relative flex items-center gap-3 rounded-lg py-1 text-left transition hover:bg-[var(--tc-sidebar-hover)] ${
              collapsed ? 'justify-center px-2' : 'min-w-0 flex-1 px-2.5'
            }`}
          >
            <TrustChainLogo />
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-[var(--tc-sidebar-text)]">
                  {t('appName')}
                </div>
                <div className="truncate text-[11px] text-[var(--tc-sidebar-faint)]">
                  {t('appSubtitle')}
                </div>
              </div>
            )}
          </button>

          {showCollapseToggle && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? t('expandSidebarAria') : t('collapseSidebarAria')}
              title={collapsed ? t('expandSidebarAria') : t('collapseSidebarAria')}
              className="group relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-subcard)] text-[var(--tc-sidebar-muted)] transition hover:border-[var(--tc-sidebar-accent-border)] hover:text-[var(--tc-sidebar-accent)]"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Primary Nav */}
        <nav className="space-y-1" aria-label={t('workspaceSection')}>
          {!collapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-sidebar-faint)]">
              {t('workspaceSection')}
            </div>
          )}
          {primaryNavItems.map((item) => {
            const active = nav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={collapsed ? item.label : undefined}
                onClick={() => navigatePrimary(item.key)}
                className={`group relative flex w-full items-center rounded-lg py-2 text-sm transition ${
                  collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                } ${
                  active
                    ? 'border border-[var(--tc-sidebar-accent-border)] bg-[var(--tc-sidebar-accent-soft)] text-[var(--tc-sidebar-accent)] font-semibold'
                    : 'border border-transparent text-[var(--tc-sidebar-muted)] hover:bg-[var(--tc-sidebar-hover)] hover:text-[var(--tc-sidebar-text)] font-medium'
                }`}
              >
                {active && !collapsed && (
                  <span
                    className="h-4 w-0.5 rounded-full bg-[var(--tc-sidebar-accent)]"
                    aria-hidden="true"
                  />
                )}
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
                {collapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--tc-sidebar-border-strong)] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Contextual sub-nav when an application is active */}
        {selectedDetail && (
          <div className="space-y-1.5 border-t border-[var(--tc-sidebar-border)] pt-3">
            {!collapsed && (
              <>
                <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-sidebar-faint)]">
                  {t('activeCaseSection')}
                </div>
                <div className="rounded-lg border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-subcard)] p-2.5">
                  <div className="font-mono text-[11px] font-semibold text-[var(--tc-sidebar-accent)]">
                    {selectedDetail.application.id}
                  </div>
                  <div className="truncate text-xs font-medium text-[var(--tc-sidebar-text)]">
                    {formatApplicantDisplayName(selectedDetail.application.applicant_name)}
                  </div>
                </div>
              </>
            )}

            <div
              className={
                collapsed
                  ? 'space-y-1'
                  : 'relative space-y-1 pl-5 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--tc-sidebar-accent-border)]'
              }
            >
              {workspaceTabs.map((tab) => {
                const active = nav === 'workspace' && workspaceTab === tab.key;
                const tooltipText = `${selectedDetail.application.id} · ${tab.label}`;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    aria-label={tooltipText}
                    title={collapsed ? tooltipText : undefined}
                    onClick={() => switchWorkspaceTab(tab.key)}
                    className={`group relative flex w-full items-center rounded-lg text-left text-xs transition ${
                      collapsed ? 'justify-center px-2 py-2' : 'gap-2 px-2.5 py-1.5'
                    } ${
                      active
                        ? 'border border-[var(--tc-sidebar-accent-border)] bg-[var(--tc-sidebar-accent-soft)] text-[var(--tc-sidebar-accent)] font-semibold'
                        : 'border border-transparent text-[var(--tc-sidebar-muted)] hover:bg-[var(--tc-sidebar-hover)] hover:text-[var(--tc-sidebar-text)] font-medium'
                    }`}
                  >
                    {!collapsed && (
                      <span
                        className={`absolute -left-[14px] h-2 w-2 rounded-full border ${
                          active
                            ? 'border-[var(--tc-sidebar-accent)] bg-[var(--tc-sidebar-accent)]'
                            : 'border-[var(--tc-sidebar-accent-border)] bg-[var(--tc-sidebar-bg)]'
                        }`}
                      />
                    )}
                    <span className="shrink-0">{tab.icon}</span>
                    {!collapsed && <span className="truncate">{tab.label}</span>}
                    {collapsed && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--tc-sidebar-border-strong)] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        {tooltipText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* System Status & Reset */}
      <div className="space-y-3 border-t border-[var(--tc-sidebar-border)] pt-3">
        {!collapsed ? (
          <>
            <div className="rounded-lg border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-subcard)] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tc-sidebar-muted)]">{t('ruleSetLabel')}</span>
                <span className="font-mono text-[11px] font-medium text-[var(--tc-sidebar-text)]">
                  {overview?.active_policy_version ?? 'v1.0'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tc-sidebar-muted)]" title={t('activityTooltip')}>
                  {t('activityRecordLabel')}
                </span>
                {overview?.audit_integrity.valid ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176940]">
                    <ShieldCheck className="h-3 w-3 shrink-0" /> {t('kpiActivityOk')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#a92820]">
                    <ShieldAlert className="h-3 w-3 shrink-0" /> {t('kpiActivityCheck')}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-bg)] px-3 py-2 text-xs font-medium text-[var(--tc-sidebar-muted)] transition hover:border-[var(--tc-sidebar-border-strong)] hover:bg-[var(--tc-sidebar-hover)] hover:text-[var(--tc-sidebar-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('resetDemoDataBtn')}
            </button>

            <p className="text-[11px] leading-relaxed text-[var(--tc-sidebar-faint)]">
              {t('sidebarDisclaimer')}
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div
              className="group relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-subcard)]"
              tabIndex={0}
              aria-label={`${t('activityRecordLabel')}: ${
                overview?.audit_integrity.valid ? t('kpiActivityOk') : t('kpiActivityCheck')
              }`}
            >
              {overview?.audit_integrity.valid ? (
                <ShieldCheck className="h-4 w-4 text-[#176940]" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-[#a92820]" />
              )}
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--tc-sidebar-border-strong)] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                {overview?.audit_integrity.valid ? t('kpiActivityOk') : t('kpiActivityCheck')} (
                {overview?.active_policy_version ?? 'v1.0'})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              aria-label={t('resetDemoDataBtn')}
              title={t('resetDemoDataBtn')}
              className="group relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-bg)] text-[var(--tc-sidebar-muted)] transition hover:border-[var(--tc-sidebar-border-strong)] hover:bg-[var(--tc-sidebar-hover)] hover:text-[var(--tc-sidebar-text)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--tc-sidebar-border-strong)] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                {t('resetDemoDataBtn')}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const isStandaloneGraph = nav === 'workspace' && workspaceTab === 'graph';

  if (isStandaloneGraph) {
    return (
      <div className="min-h-screen bg-[var(--tc-canvas)] text-[var(--tc-text)] px-4 py-5 sm:px-8 sm:py-6 transition-colors">
        <div className="mx-auto w-full max-w-[1600px]">
          {errorBanner && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] p-4 text-sm text-[var(--tc-err-text)]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {errorBanner} — {t('backendConnectError')}
                </span>
              </div>
              <button
                type="button"
                onClick={loadCoreData}
                className="rounded border border-[var(--tc-err-border)] px-2.5 py-1 text-xs font-medium hover:opacity-80"
              >
                {t('retryBtn')}
              </button>
            </div>
          )}

          {loadingDetail || !selectedDetail ? (
            <div className="flex h-[70vh] items-center justify-center text-sm text-[var(--tc-text-muted)]">
              {t('loadingCase')}
            </div>
          ) : (
            <EvidenceGraphView
              graph={selectedDetail.graph}
              applicationId={selectedDetail.application.id}
              detail={selectedDetail}
              onBack={() => {
                if (hasInAppHistory) {
                  window.history.back();
                } else {
                  switchWorkspaceTab('detail');
                }
              }}
            />
          )}
        </div>
      </div>
    );
  }

  if (nav === 'landing') {
    return (
      <LandingView
        applications={applications}
        totalApplications={overview?.total_applications ?? applications.length}
        onNavigate={handleLandingNavigate}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--tc-canvas)] text-[var(--tc-text)] flex transition-colors">
      {/* Always-White Desktop Sidebar (expanded or collapsed icon rail) */}
      <aside
        className={`hidden shrink-0 border-r border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-bg)] text-[var(--tc-sidebar-text)] transition-[width] duration-200 ease-out lg:block ${
          sidebarCollapsed ? 'w-[72px] p-3' : 'w-64 p-4'
        }`}
      >
        <div className="sticky top-4 h-[calc(100vh-2rem)]">
          {renderSidebarContent(sidebarCollapsed, true)}
        </div>
      </aside>

      {/* Mobile Always-White Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-72 overflow-y-auto border-r border-[var(--tc-sidebar-border)] bg-[var(--tc-sidebar-bg)] p-4 text-[var(--tc-sidebar-text)]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3 rounded p-1 text-[var(--tc-sidebar-muted)] hover:text-[var(--tc-sidebar-text)]"
              aria-label={t('closeNavAria')}
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent(false, false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Prototype Disclaimer + Language & Theme Controls */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--tc-border)] bg-[var(--tc-panel)]/90 px-4 py-2.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2 text-[var(--tc-text-muted)] lg:hidden"
              aria-label={t('openNavAria')}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden md:flex items-center gap-2 text-xs text-[var(--tc-text-muted)] min-w-0">
              <span className="shrink-0 rounded border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-2 py-0.5 font-medium text-[var(--tc-warn-text)]">
                {t('topDisclaimerBadge')}
              </span>
              <span className="truncate">{t('topDisclaimerText')}</span>
            </div>
            <div className="md:hidden font-semibold text-sm text-[var(--tc-text)]">{t('appName')}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Selector */}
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

            {/* Theme Selector (Light / Dark) */}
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
                <span className="hidden sm:inline">{t('themeLight')}</span>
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
                <span className="hidden sm:inline">{t('themeDark')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={loadCoreData}
              className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-1.5 text-[var(--tc-text-muted)] hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
              title={t('refreshAria')}
              aria-label={t('refreshAria')}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {errorBanner && (
            <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[var(--tc-err-border)] bg-[var(--tc-err-bg)] p-4 text-sm text-[var(--tc-err-text)]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {errorBanner} — {t('backendConnectError')}
                </span>
              </div>
              <button
                type="button"
                onClick={loadCoreData}
                className="rounded border border-[var(--tc-err-border)] px-2.5 py-1 text-xs font-medium hover:opacity-80"
              >
                {t('retryBtn')}
              </button>
            </div>
          )}

          {loadingInitial ? (
            <div className="flex h-64 items-center justify-center text-sm text-[var(--tc-text-muted)]">
              {t('loadingRecords')}
            </div>
          ) : nav === 'overview' && overview ? (
            <div key="overview" className="tc-view-enter">
              <OverviewView
                overview={overview}
                applications={applications}
                policies={policies}
                onSelectApplication={(id, tab) => openApplication(id, tab)}
                onNavigate={(target) => navigatePrimary(target)}
                onVerifyAudit={handleVerifyGlobalAudit}
                verifyingAudit={verifyingAudit}
              />
            </div>
          ) : nav === 'applications' ? (
            <div key="applications" className="tc-view-enter">
              <ApplicationsView
                applications={applications}
                onSelectApplication={(id, tab) => openApplication(id, tab)}
                onCreateNew={() => navigatePrimary('new')}
              />
            </div>
          ) : nav === 'new' ? (
            <div key="new" className="tc-view-enter">
              <NewApplicationView policies={policies} onCreated={handleCreatedApplication} />
            </div>
          ) : nav === 'workspace' ? (
            loadingDetail || !selectedDetail ? (
              <div className="flex h-64 items-center justify-center text-sm text-[var(--tc-text-muted)]">
                {t('loadingCase')}
              </div>
            ) : (
              <div className="space-y-5">
                {/* Application Workspace Top Header & Tabs */}
                <div className="flex flex-col gap-3.5 border-b border-[var(--tc-border)] pb-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigatePrimary('applications')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--tc-text-muted)] transition hover:text-[var(--tc-accent)]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {t('navApplications')}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-medium text-[var(--tc-accent)]">
                        {selectedDetail.application.id}
                      </span>
                      <h1 className="text-xl font-bold tracking-tight text-[var(--tc-text)]">
                        {formatApplicantDisplayName(selectedDetail.application.applicant_name)}
                      </h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {selectedDetail.replays.length > 0 ? (
                        <>
                          <div className="flex items-center gap-2 rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-2.5 py-1.5">
                            <span className="text-[11px] text-[var(--tc-text-muted)]">
                              {t('originalDecisionTag', {
                                version: selectedDetail.decision.policy_version,
                              })}
                              :
                            </span>
                            <RecommendationBadge
                              recommendation={selectedDetail.decision.recommendation}
                              size="sm"
                            />
                          </div>
                          <div className="flex items-center gap-2 rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-card)] px-3 py-1.5">
                            <span className="text-[11px] font-semibold text-[var(--tc-text)]">
                              {t('latestRecheckTag', {
                                version: selectedDetail.replays[0].replay_policy_version,
                              })}
                              :
                            </span>
                            <RecommendationBadge
                              recommendation={selectedDetail.replays[0].replay_recommendation}
                              size="md"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[var(--tc-text-muted)]">
                            {t('originalDecisionTag', {
                              version: selectedDetail.decision.policy_version,
                            })}
                            :
                          </span>
                          <RecommendationBadge
                            recommendation={selectedDetail.decision.recommendation}
                            size="md"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Segmented Tab Bar */}
                  <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-1 shadow-xs">
                    {workspaceTabs.map((tab) => {
                      const active = workspaceTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => switchWorkspaceTab(tab.key)}
                          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                            active
                              ? 'bg-[var(--tc-card)] text-[var(--tc-accent)] shadow-sm ring-1 ring-[var(--tc-border)]'
                              : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)]'
                          }`}
                        >
                          {tab.icon}
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {workspaceTab === 'detail' && (
                  <div key={`detail-${selectedDetail.application.id}`} className="tc-view-enter">
                    <DecisionDetailView
                      detail={selectedDetail}
                      policies={policies}
                      outcomeSummary={overview?.outcome_summary}
                      onSwitchTab={(tab) => switchWorkspaceTab(tab)}
                      onOutcomeRecorded={refreshSelectedAndOverview}
                    />
                  </div>
                )}
                {workspaceTab === 'graph' && (
                  <EvidenceGraphView
                    graph={selectedDetail.graph}
                    applicationId={selectedDetail.application.id}
                    detail={selectedDetail}
                  />
                )}
                {workspaceTab === 'replay' && (
                  <div key={`replay-${selectedDetail.application.id}`} className="tc-view-enter">
                    <DecisionReplayView
                      applicationId={selectedDetail.application.id}
                      application={selectedDetail.application}
                      evidence={selectedDetail.evidence}
                      outcomes={selectedDetail.outcomes}
                      outcomeSummary={overview?.outcome_summary}
                      originalDecision={selectedDetail.decision}
                      replays={selectedDetail.replays}
                      policies={policies}
                      onReplayComplete={refreshSelectedAndOverview}
                    />
                  </div>
                )}
                {workspaceTab === 'audit' && (
                  <div key={`audit-${selectedDetail.application.id}`} className="tc-view-enter">
                    <AuditTrailView
                      applicationId={selectedDetail.application.id}
                      events={selectedDetail.audit_events}
                    />
                  </div>
                )}
              </div>
            )
          ) : null}
        </main>
      </div>

      {/* Confirmation Modal for Reset Demo Data */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--tc-warn-text)]">
              <RotateCcw className="h-5 w-5" />
              <h2 className="text-base font-semibold text-[var(--tc-text)]">{t('resetModalTitle')}</h2>
            </div>
            <p className="text-sm text-[var(--tc-text-muted)]">{t('resetModalBody')}</p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] px-4 py-2 text-xs font-medium text-[var(--tc-text-muted)] hover:text-[var(--tc-text)]"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetting}
                className="rounded-lg bg-[var(--tc-accent-btn)] px-4 py-2 text-xs font-semibold text-[var(--tc-accent-btn-text)] hover:bg-[var(--tc-accent-btn-hover)] disabled:opacity-50"
              >
                {resetting ? t('resettingBtn') : t('confirmResetBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
