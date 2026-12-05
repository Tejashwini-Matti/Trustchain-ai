import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  ChevronLeft,
  ChevronRight,
  Database,
  FileCheck2,
  Gavel,
  GitBranch,
  History,
  MousePointerClick,
  RotateCcw,
  Scale,
  ShieldCheck,
  User,
} from 'lucide-react';
import type {
  ApplicationDetailResponse,
  EvidenceGraphPayload,
  GraphEdgeData,
  GraphNodeData,
} from '../types';
import { TechnicalDetails } from '../components/InfoTip';
import { DecisionGraph3D, type Graph3DEdge, type Graph3DNode } from '../components/DecisionGraph3D';
import { useI18n } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  formatRecommendationLabel,
  getRulePlainName,
  translateAuditEvent,
  translateGraphEdgeLabel,
  translateGraphNode,
  translateRuleExplanation,
  type FormatDateFn,
  type FormatINRFn,
  type FormatNumberFn,
  type TranslateFn,
} from '../i18n/domainFormatters';

type ExtendedNodeType =
  | GraphNodeData['type']
  | 'comparison'
  | 'strength'
  | 'audit_record';

interface WorkflowInspectorItem {
  id: string;
  nodeType: ExtendedNodeType;
  col: number;
  header: string;
  label: string;
  finding: string;
  status: string;
  tone: 'positive' | 'warning' | 'critical' | 'neutral' | 'accent';
  actualInput: string;
  sourceLabel: string;
  checkLabel: string;
  resultLabel: string;
  effectLabel: string;
  techDetails: Array<{ key: string; value: string }>;
}

interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  severity: 'normal' | 'positive' | 'warning' | 'critical';
  isReverseDerived?: boolean;
}

type TrustNodePayload = WorkflowInspectorItem & {
  [key: string]: unknown;
};
type TrustFlowNode = Node<TrustNodePayload, 'trustNode'>;

const EXTENDED_ICON: Record<ExtendedNodeType, React.ReactNode> = {
  applicant: <User className="h-3.5 w-3.5 text-[var(--tc-info-text)]" />,
  source: <Database className="h-3.5 w-3.5 text-[var(--tc-text-muted)]" />,
  evidence: <FileCheck2 className="h-3.5 w-3.5 text-[var(--tc-ok-text)]" />,
  conflict: <AlertTriangle className="h-3.5 w-3.5 text-[var(--tc-err-text)]" />,
  comparison: <Scale className="h-3.5 w-3.5 text-[var(--tc-ok-text)]" />,
  policy_rule: <Scale className="h-3.5 w-3.5 text-[var(--tc-info-text)]" />,
  strength: <ShieldCheck className="h-3.5 w-3.5 text-[var(--tc-accent)]" />,
  decision: <Gavel className="h-3.5 w-3.5 text-[var(--tc-accent)]" />,
  audit_record: <History className="h-3.5 w-3.5 text-[var(--tc-accent)]" />,
};

function getToneBorderClass(tone: WorkflowInspectorItem['tone']): string {
  switch (tone) {
    case 'positive':
      return 'border-[var(--tc-ok-border)]';
    case 'warning':
      return 'border-[var(--tc-warn-border)]';
    case 'critical':
      return 'border-[var(--tc-err-border)]';
    case 'accent':
      return 'border-[var(--tc-accent-border)]';
    default:
      return 'border-[var(--tc-border-strong)]';
  }
}

function getToneBadgeClass(tone: WorkflowInspectorItem['tone']): string {
  switch (tone) {
    case 'positive':
      return 'bg-[var(--tc-ok-bg)] text-[var(--tc-ok-text)]';
    case 'warning':
      return 'bg-[var(--tc-warn-bg)] text-[var(--tc-warn-text)]';
    case 'critical':
      return 'bg-[var(--tc-err-bg)] text-[var(--tc-err-text)]';
    case 'accent':
      return 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]';
    default:
      return 'bg-[var(--tc-hover)] text-[var(--tc-text-soft)]';
  }
}

function deriveNodeTone(node: GraphNodeData): WorkflowInspectorItem['tone'] {
  if (
    node.type === 'conflict' ||
    node.status === 'FAIL' ||
    node.status === 'REJECT' ||
    node.status === 'CONTRADICTED' ||
    node.status === 'CRITICAL'
  ) {
    return 'critical';
  }
  if (
    node.status === 'HUMAN REVIEW' ||
    node.status === 'MISSING' ||
    node.status === 'UNVERIFIED' ||
    node.status === 'MODERATE'
  ) {
    return 'warning';
  }
  if (node.status === 'APPROVE' || node.status === 'PASS' || node.status === 'VERIFIED') {
    return 'positive';
  }
  if (node.type === 'decision') return 'accent';
  return 'neutral';
}

const TrustGraphNode: React.FC<NodeProps<TrustFlowNode>> = ({ data, selected }) => {
  return (
    <div
      className={`w-[242px] rounded-xl border bg-[var(--tc-card)] p-3 text-left transition ${getToneBorderClass(
        data.tone
      )} ${
        selected
          ? 'ring-2 ring-[var(--tc-accent)] bg-[var(--tc-hover)]'
          : 'hover:bg-[var(--tc-hover)]'
      }`}
    >
      <Handle
        id="in-left"
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--tc-canvas)] !bg-[var(--tc-accent)]"
      />
      <Handle
        id="out-left"
        type="source"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--tc-canvas)] !bg-[var(--tc-accent)] !opacity-0"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${getToneBadgeClass(
            data.tone
          )}`}
        >
          {EXTENDED_ICON[data.nodeType]}
          {data.header}
        </span>
        <span className="truncate font-mono text-[10px] text-[var(--tc-text-muted)]">
          {data.status}
        </span>
      </div>
      <div className="mt-2 text-xs font-semibold text-[var(--tc-text)] leading-snug line-clamp-2">
        {data.label}
      </div>
      <div className="mt-1 text-[11px] text-[var(--tc-text-muted)] truncate">{data.finding}</div>
      <Handle
        id="in-right"
        type="target"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--tc-canvas)] !bg-[var(--tc-accent)] !opacity-0"
      />
      <Handle
        id="out-right"
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--tc-canvas)] !bg-[var(--tc-accent)]"
      />
    </div>
  );
};

const nodeTypes = { trustNode: TrustGraphNode };

function buildUnifiedWorkflow(
  graph: EvidenceGraphPayload,
  detail: ApplicationDetailResponse | undefined,
  t: TranslateFn,
  formatINR: FormatINRFn,
  formatNumber: FormatNumberFn,
  formatDate: FormatDateFn
): {
  items: WorkflowInspectorItem[];
  edges: WorkflowEdge[];
} {
  const recLabel = formatRecommendationLabel(
    detail?.replays[0]?.replay_recommendation ?? detail?.decision.recommendation ?? 'HUMAN REVIEW',
    t
  );

  const items: WorkflowInspectorItem[] = [];
  const baseEdges: WorkflowEdge[] = graph.edges.map((e: GraphEdgeData) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: translateGraphEdgeLabel(e.label, t),
    severity: e.severity,
    isReverseDerived: e.label === 'DERIVED_FROM',
  }));

  const colMap: Record<GraphNodeData['type'], number> = {
    applicant: 0,
    source: 1,
    evidence: 2,
    conflict: 3,
    policy_rule: 4,
    decision: 5,
  };

  for (const n of graph.nodes) {
    const tr = translateGraphNode(n, t, formatINR, formatNumber, formatDate);
    const tone = deriveNodeTone(n);
    const d = n.details || {};

    let actualInput = tr.label;
    let sourceLabel = tr.subtitle;
    let checkLabel = tr.header;
    let resultLabel = tr.status;
    let effectLabel = `${t('nodeResult')}: ${recLabel}`;

    if (n.type === 'applicant') {
      actualInput = tr.primaryDetails
        .slice(1, 4)
        .map((p) => `${p.key}: ${p.value}`)
        .join(' · ');
      sourceLabel = t('evAppReceivedActor');
      checkLabel = t('evAppReceived');
      effectLabel = `${t('nodeResult')}: ${tr.status}`;
    } else if (n.type === 'source') {
      actualInput = tr.label;
      sourceLabel = tr.subtitle;
      checkLabel = t('colSourceStatus');
      effectLabel =
        n.status === 'MISSING'
          ? t('missingInfoStaffNote')
          : n.status === 'VERIFIED'
          ? t('assessIncImpactMatch')
          : t('srcApplicantEnteredTip');
    } else if (n.type === 'evidence') {
      const valEntry = tr.primaryDetails.find((p) => p.key === t('colValue'));
      const srcEntry = tr.primaryDetails.find((p) => p.key === t('colWhereFrom'));
      actualInput = valEntry?.value ?? tr.label;
      sourceLabel = srcEntry?.value ?? tr.subtitle;
      checkLabel = t('nodeSupportingInfo');
      effectLabel =
        n.status === 'CONTRADICTED'
          ? t('assessIncImpactMismatchReview')
          : n.status === 'MISSING'
          ? t('missingInfoStaffNote')
          : t('assessIncImpactMatch');
    } else if (n.type === 'conflict') {
      const noteEntry = tr.primaryDetails.find((p) => p.key === t('colNotes'));
      actualInput = tr.primaryDetails
        .slice(2, 4)
        .map((p) => `${p.key}: ${p.value}`)
        .join(' vs. ');
      sourceLabel = t('evConflictsCheckedActor');
      checkLabel = tr.label;
      resultLabel = tr.subtitle;
      effectLabel = noteEntry?.value ?? t('assessIncImpactMismatchReview');
    } else if (n.type === 'policy_rule') {
      const reqEntry = tr.primaryDetails.find((p) => p.key === t('colRequirement'));
      const obsEntry = tr.primaryDetails.find((p) => p.key === t('colApplicantValue'));
      const noteEntry = tr.primaryDetails.find((p) => p.key === t('colNotes'));
      actualInput = obsEntry?.value ?? tr.subtitle;
      sourceLabel = t('ruleSetLabel');
      checkLabel = `${tr.label} (${reqEntry?.value ?? '—'})`;
      resultLabel = tr.status;
      effectLabel = noteEntry?.value ?? tr.status;
    } else if (n.type === 'decision') {
      const suffCheck = detail?.decision.sufficiency;
      actualInput = suffCheck
        ? `${t('colInfoQuality')}: ${formatNumber(suffCheck.score_pct)}%`
        : tr.subtitle;
      sourceLabel = `${t('ruleSetLabel')}: ${d['Policy Version'] ?? 'v1.0'}`;
      checkLabel = t('nodeRuleCheck');
      resultLabel = tr.status;
      effectLabel = d['Review Flag'] || tr.subtitle;
    }

    items.push({
      id: n.id,
      nodeType: n.type,
      col: colMap[n.type],
      header: tr.header,
      label: tr.label,
      finding: tr.subtitle,
      status: tr.status,
      tone,
      actualInput,
      sourceLabel,
      checkLabel,
      resultLabel,
      effectLabel,
      techDetails: tr.techDetails,
    });
  }

  // Ensure "Values compared" stage is explicitly represented even when 0 conflicts exist
  const hasConflictNode = items.some((i) => i.nodeType === 'conflict');
  if (!hasConflictNode) {
    const compareId = 'CMP::VALUES_COMPARED';
    const evidenceIds = items.filter((i) => i.nodeType === 'evidence').slice(0, 3);
    const conflictCheck = detail?.decision.policy_checks.find(
      (c) => c.rule_id === 'NO_UNRESOLVED_CONFLICTS'
    );
    const hasMissing = items.some((i) => i.status === t('srcNotProvided'));

    items.push({
      id: compareId,
      nodeType: 'comparison',
      col: 3,
      header: t('nodeValuesMatch'),
      label: hasMissing ? t('checkMissing') : t('statusMatches'),
      finding: hasMissing ? t('missingInfoStaffNote') : t('ruleExplConflictPass'),
      status: hasMissing ? t('checkMissing') : t('statusMatches'),
      tone: hasMissing ? 'warning' : 'positive',
      actualInput: evidenceIds.map((e) => e.label).join(' · ') || '—',
      sourceLabel: t('evConflictsCheckedActor'),
      checkLabel: getRulePlainName('NO_UNRESOLVED_CONFLICTS', 'Source comparison', t),
      resultLabel: conflictCheck ? formatRecommendationLabel(conflictCheck.status, t) : t('statusMatches'),
      effectLabel: hasMissing ? t('missingInfoStaffNote') : t('assessIncImpactMatch'),
      techDetails: [],
    });

    for (const ev of evidenceIds) {
      baseEdges.push({
        id: `edge-cmp-${ev.id}`,
        source: ev.id,
        target: compareId,
        label: t('edgeSupports'),
        severity: hasMissing ? 'warning' : 'positive',
      });
    }
    const conflictRuleNode = items.find((i) => i.id === 'RULE::NO_UNRESOLVED_CONFLICTS');
    if (conflictRuleNode) {
      baseEdges.push({
        id: 'edge-cmp-to-rule',
        source: compareId,
        target: conflictRuleNode.id,
        label: t('edgeAffects'),
        severity: hasMissing ? 'warning' : 'positive',
      });
    }
  }

  // Dedicated Evidence Strength node feeding into Recommendation
  const decisionNode = items.find((i) => i.nodeType === 'decision');
  if (detail && decisionNode) {
    const suff = detail.decision.sufficiency;
    const suffCheck = detail.decision.policy_checks.find(
      (c) => c.rule_id === 'EVIDENCE_SUFFICIENCY'
    );
    const strengthId = 'STRENGTH::EVIDENCE';
    const strengthTone: WorkflowInspectorItem['tone'] =
      suff.score_pct >= 70 ? 'positive' : suff.score_pct >= 50 ? 'warning' : 'critical';

    items.push({
      id: strengthId,
      nodeType: 'strength',
      col: 4,
      header: t('nodeEvidenceStrength'),
      label: t('completeSupportedSuffix', { pct: formatNumber(suff.score_pct) }),
      finding: suffCheck
        ? translateRuleExplanation(suffCheck, undefined, t, formatINR, formatNumber)
        : suff.label,
      status: `${formatNumber(suff.score_pct)}%`,
      tone: strengthTone,
      actualInput: suff.factors
        .map((f) => `${f.factor}: ${Math.round(f.raw_score * 100)}%`)
        .join(' · '),
      sourceLabel: t('ruleInfoQualityTech'),
      checkLabel: t('ruleInfoQuality'),
      resultLabel: `${formatNumber(suff.score_pct)}% (${suff.label})`,
      effectLabel:
        suff.score_pct >= 70 ? t('assessQualImpactPass', { pct: formatNumber(suff.score_pct), minPct: '70' }) : t('qualityScoreNote'),
      techDetails: [
        { key: 'Score', value: `${suff.score_pct}%` },
        { key: 'Policy Version', value: detail.decision.policy_version },
      ],
    });

    baseEdges.push({
      id: 'edge-strength-decision',
      source: strengthId,
      target: decisionNode.id,
      label: t('edgeAffects'),
      severity: strengthTone === 'critical' ? 'critical' : strengthTone === 'warning' ? 'warning' : 'positive',
    });

    // Dedicated Saved Activity Record node following Recommendation
    const events = detail.audit_events || [];
    const latestEvent = events[events.length - 1];
    const latestTranslated = latestEvent
      ? translateAuditEvent(latestEvent, t, formatINR, formatNumber, formatDate)
      : null;

    const auditId = 'AUDIT::CHAIN';
    items.push({
      id: auditId,
      nodeType: 'audit_record',
      col: 6,
      header: t('nodeActivityRecord'),
      label: t('kpiSavedSteps', { count: formatNumber(events.length) }),
      finding: latestTranslated ? latestTranslated.title : t('activityIntactTitle'),
      status: 'SHA-256',
      tone: 'accent',
      actualInput: latestTranslated
        ? `${latestTranslated.title}: ${latestTranslated.summary}`
        : t('activityIntactTitle'),
      sourceLabel: t('activityTitle'),
      checkLabel: t('activityTitle'),
      resultLabel: t('kpiSavedSteps', { count: formatNumber(events.length) }),
      effectLabel: t('activitySubtitle'),
      techDetails: latestEvent
        ? [
            { key: 'Events', value: String(events.length) },
            { key: 'Latest Hash', value: `${latestEvent.event_hash.slice(0, 16)}…` },
          ]
        : [],
    });

    baseEdges.push({
      id: 'edge-decision-audit',
      source: decisionNode.id,
      target: auditId,
      label: t('edgeAffects'),
      severity: 'normal',
    });
  }

  return { items, edges: baseEdges };
}

interface EvidenceGraphViewProps {
  graph: EvidenceGraphPayload;
  applicationId: string;
  detail?: ApplicationDetailResponse;
  onBack?: () => void;
}

export const EvidenceGraphView: React.FC<EvidenceGraphViewProps> = ({
  graph,
  applicationId,
  detail,
  onBack,
}) => {
  const { t, formatINR, formatNumber, formatDate } = useI18n();
  const { theme } = useTheme();
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const workflow = useMemo(
    () => buildUnifiedWorkflow(graph, detail, t, formatINR, formatNumber, formatDate),
    [graph, detail, t, formatINR, formatNumber, formatDate]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const conflict = workflow.items.find((n) => n.nodeType === 'conflict');
    const decision = workflow.items.find((n) => n.nodeType === 'decision');
    setSelectedId(conflict?.id ?? decision?.id ?? workflow.items[0]?.id ?? null);
  }, [workflow.items, applicationId]);

  const handleWebglError = useCallback(() => {
    setWebglUnavailable(true);
    setViewMode('2d');
  }, []);

  const selectedItem = workflow.items.find((n) => n.id === selectedId) ?? null;

  // Ordered index list for keyboard prev/next navigation across stages
  const orderedIds = useMemo(() => {
    return [...workflow.items]
      .sort((a, b) => (a.col !== b.col ? a.col - b.col : a.id.localeCompare(b.id)))
      .map((i) => i.id);
  }, [workflow.items]);

  const stepSelection = (dir: -1 | 1) => {
    if (orderedIds.length === 0) return;
    const idx = selectedId ? orderedIds.indexOf(selectedId) : -1;
    const nextIdx =
      idx === -1 ? 0 : (idx + dir + orderedIds.length) % orderedIds.length;
    setSelectedId(orderedIds[nextIdx]);
  };

  // 3D layout stays stable across node selections so WebGL does not rebuild on click
  const { nodes3d, edges3d } = useMemo(() => {
    const buckets = new Map<number, WorkflowInspectorItem[]>();
    for (const item of workflow.items) {
      const list = buckets.get(item.col) ?? [];
      list.push(item);
      buckets.set(item.col, list);
    }

    const nodes3dArr: Graph3DNode[] = [];
    for (const [colIdx, group] of buckets.entries()) {
      group.forEach((item, idx) => {
        nodes3dArr.push({
          id: item.id,
          col: colIdx,
          row: idx,
          totalInCol: group.length,
          header: item.header,
          label: item.label,
          finding: item.finding,
          tone: item.tone,
        });
      });
    }

    const edges3dArr: Graph3DEdge[] = workflow.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      severity: e.severity,
    }));

    return { nodes3d: nodes3dArr, edges3d: edges3dArr };
  }, [workflow]);

  // 2D ReactFlow layout updates selection styles and single-shot orange pulse edges
  const { nodes2d, edges2d } = useMemo(() => {
    const buckets = new Map<number, WorkflowInspectorItem[]>();
    for (const item of workflow.items) {
      const list = buckets.get(item.col) ?? [];
      list.push(item);
      buckets.set(item.col, list);
    }

    const colSpacing = 292;
    const rowSpacing = 128;
    const nodes2dArr: TrustFlowNode[] = [];

    for (const [colIdx, group] of buckets.entries()) {
      const totalHeight = (group.length - 1) * rowSpacing;
      const startY = -totalHeight / 2;

      group.forEach((item, idx) => {
        nodes2dArr.push({
          id: item.id,
          type: 'trustNode',
          selected: item.id === selectedId,
          position: { x: colIdx * colSpacing, y: startY + idx * rowSpacing },
          data: { ...item },
        });
      });
    }

    const accentHex = theme === 'dark' ? '#ec7442' : '#c44b1d';
    const edges2dArr: Edge[] = workflow.edges.map((e) => {
      const isSelectedPath =
        Boolean(selectedId) && (e.source === selectedId || e.target === selectedId);
      const stroke = isSelectedPath
        ? accentHex
        : e.severity === 'critical'
        ? '#df6962'
        : e.severity === 'warning'
        ? '#dfa13b'
        : e.severity === 'positive'
        ? '#46b586'
        : '#64748b';

      return {
        id: `${e.id}-${isSelectedPath ? selectedId : 'base'}`,
        source: e.source,
        target: e.target,
        sourceHandle: e.isReverseDerived ? 'out-left' : 'out-right',
        targetHandle: e.isReverseDerived ? 'in-right' : 'in-left',
        label: e.label,
        animated: false,
        className: isSelectedPath ? 'tc-path-pulse-once' : undefined,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: 15,
          height: 15,
        },
        style: {
          stroke,
          strokeWidth: isSelectedPath ? 2.4 : e.severity === 'critical' ? 2 : 1.5,
          opacity: selectedId && !isSelectedPath ? 0.45 : 0.9,
        },
        labelStyle: {
          fill: isSelectedPath ? accentHex : e.severity === 'critical' ? '#df6962' : '#7a8290',
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          fontWeight: 600,
        },
        labelBgStyle: {
          fill: 'var(--tc-subcard)',
          fillOpacity: 0.94,
        },
        labelBgPadding: [5, 3] as [number, number],
        labelBgBorderRadius: 4,
      };
    });

    return { nodes2d: nodes2dArr, edges2d: edges2dArr };
  }, [workflow, selectedId, theme]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--tc-text)]">{t('graphTitle')}</h2>
          <p className="text-xs text-[var(--tc-text-muted)]">{t('graphSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--tc-text-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--tc-ok-text)]" /> {t('legendMeets')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--tc-warn-text)]" /> {t('legendReview')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--tc-err-text)]" /> {t('legendMismatch')}
            </span>
          </div>

          {/* 3D / 2D Mode Toggle */}
          <div
            role="group"
            aria-label="Graph view mode"
            className="inline-flex items-center rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-0.5"
          >
            <button
              type="button"
              disabled={webglUnavailable}
              aria-pressed={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition disabled:opacity-40 ${
                viewMode === '3d'
                  ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] border border-[var(--tc-accent-border)]'
                  : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)] border border-transparent'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              {t('graphMode3d')}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === '2d'
                  ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] border border-[var(--tc-accent-border)]'
                  : 'text-[var(--tc-text-muted)] hover:text-[var(--tc-text)] border border-transparent'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              {t('graphMode2d')}
            </button>
          </div>

          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => setResetSignal((s) => s + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--tc-border)] bg-[var(--tc-panel)] px-2.5 py-1 text-xs font-medium text-[var(--tc-text-muted)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('graphResetCamera')}
            </button>
          )}

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-panel)] px-3 py-1.5 text-xs font-medium text-[var(--tc-text-soft)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('backBtn')}
            </button>
          )}
        </div>
      </div>

      {webglUnavailable && (
        <div className="rounded-lg border border-[var(--tc-warn-border)] bg-[var(--tc-warn-bg)] px-3.5 py-2 text-xs text-[var(--tc-warn-text)]">
          {t('graphWebglFallback')}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="relative tc-surface h-[calc(100vh-11rem)] min-h-[540px] rounded-xl border border-[var(--tc-border)] bg-[var(--tc-graph-bg)] overflow-hidden lg:col-span-8">
          {viewMode === '3d' && !webglUnavailable ? (
            <>
              <DecisionGraph3D
                nodes={nodes3d}
                edges={edges3d}
                selectedNodeId={selectedId}
                theme={theme}
                resetSignal={resetSignal}
                onSelectNode={(id) => setSelectedId(id)}
                onWebglError={handleWebglError}
              />
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-[var(--tc-border)] bg-[var(--tc-panel)]/90 px-3 py-1.5 text-[11px] text-[var(--tc-text-muted)] backdrop-blur-xs">
                {t('graphDragHint')}
              </div>
            </>
          ) : (
            <ReactFlow
              key={`${applicationId}-${theme}`}
              nodes={nodes2d}
              edges={edges2d}
              nodeTypes={nodeTypes}
              onNodeClick={(_event, node) => setSelectedId(node.id)}
              fitView
              fitViewOptions={{ padding: 0.18 }}
              minZoom={0.35}
              maxZoom={1.6}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="var(--tc-graph-grid)" gap={22} size={1} />
              <Controls showInteractive={false} />
              <MiniMap
                nodeColor={(node) => {
                  const d = node.data as unknown as WorkflowInspectorItem | undefined;
                  if (!d) return '#64748b';
                  if (d.tone === 'critical') return '#df6962';
                  if (d.tone === 'warning') return '#dfa13b';
                  if (d.tone === 'positive') return '#46b586';
                  if (d.tone === 'accent') return '#ec7442';
                  return '#64748b';
                }}
                maskColor="var(--tc-graph-mask)"
              />
            </ReactFlow>
          )}
        </div>

        {/* Side Inspector with Input / Source / Comparison or Rule / Result / Effect */}
        <div className="tc-surface rounded-xl border border-[var(--tc-border)] bg-[var(--tc-card)] p-5 lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--tc-border)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--tc-text)]">
                {t('selectedItemTitle')}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepSelection(-1)}
                  aria-label={t('graphPrevStep')}
                  title={t('graphPrevStep')}
                  className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-1 text-[var(--tc-text-muted)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepSelection(1)}
                  aria-label={t('graphNextStep')}
                  title={t('graphNextStep')}
                  className="rounded border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-1 text-[var(--tc-text-muted)] transition hover:border-[var(--tc-accent-border)] hover:text-[var(--tc-accent)]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {selectedItem ? (
              <div className="mt-4 space-y-4 overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider border ${getToneBorderClass(
                        selectedItem.tone
                      )} ${getToneBadgeClass(selectedItem.tone)}`}
                    >
                      {EXTENDED_ICON[selectedItem.nodeType]}
                      {selectedItem.header}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--tc-text-faint)]">
                      <MousePointerClick className="h-3 w-3" />
                      {t('clickAnyBox')}
                    </span>
                  </div>
                  <h4 className="mt-2.5 text-base font-semibold text-[var(--tc-text)]">
                    {selectedItem.label}
                  </h4>
                  <p className="text-xs text-[var(--tc-text-muted)]">{selectedItem.finding}</p>
                </div>

                <dl className="space-y-2.5 border-t border-[var(--tc-border)] pt-4 text-xs">
                  <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)]">
                      {t('inspInputLabel')}
                    </dt>
                    <dd className="mt-1 text-xs text-[var(--tc-text)] break-words leading-relaxed">
                      {selectedItem.actualInput}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)]">
                      {t('inspSourceLabel')}
                    </dt>
                    <dd className="mt-1 text-xs text-[var(--tc-text)] break-words leading-relaxed">
                      {selectedItem.sourceLabel}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)]">
                      {t('inspCheckLabel')}
                    </dt>
                    <dd className="mt-1 text-xs text-[var(--tc-text)] break-words leading-relaxed">
                      {selectedItem.checkLabel}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-[var(--tc-border)] bg-[var(--tc-subcard)] p-2.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-text-faint)]">
                      {t('inspResultLabel')}
                    </dt>
                    <dd className="mt-1 font-medium text-xs text-[var(--tc-text)] break-words leading-relaxed">
                      {selectedItem.resultLabel}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-[var(--tc-accent-border)] bg-[var(--tc-accent-soft)] p-2.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--tc-accent)]">
                      {t('inspEffectLabel')}
                    </dt>
                    <dd className="mt-1 text-xs text-[var(--tc-text)] break-words leading-relaxed">
                      {selectedItem.effectLabel}
                    </dd>
                  </div>
                </dl>

                {selectedItem.techDetails.length > 0 && (
                  <TechnicalDetails title={t('technicalDetailsShort')}>
                    <dl className="space-y-2 font-mono text-[11px]">
                      {selectedItem.techDetails.map((item) => (
                        <div key={item.key} className="flex justify-between gap-2">
                          <dt className="text-[var(--tc-text-faint)]">{item.key}:</dt>
                          <dd className="text-[var(--tc-text-soft)] text-right break-all">
                            {item.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </TechnicalDetails>
                )}
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center py-12 text-xs text-[var(--tc-text-faint)]">
                {t('clickAnyBoxHint')}
              </div>
            )}
          </div>

          <p className="mt-4 border-t border-[var(--tc-border)] pt-3 text-[11px] leading-relaxed text-[var(--tc-text-faint)]">
            {t('graphObservableNote')}
          </p>
        </div>
      </div>
    </div>
  );
};
