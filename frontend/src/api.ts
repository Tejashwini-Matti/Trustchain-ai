import type {
  ApplicationDetailResponse,
  ApplicationSummary,
  AuditVerificationResult,
  CreateApplicationPayload,
  CreateOutcomePayload,
  OutcomeRecord,
  OverviewResponse,
  PdfExtractionResponse,
  PolicyVersionInfo,
  ReplayResponse,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data?.detail)) {
        message = data.detail.map((d: { msg?: string }) => d.msg ?? 'Validation error').join('; ');
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  getOverview: () => request<OverviewResponse>('/api/overview'),
  listApplications: () => request<ApplicationSummary[]>('/api/applications'),
  getApplicationDetail: (id: string) =>
    request<ApplicationDetailResponse>(`/api/applications/${encodeURIComponent(id)}`),
  createApplication: (payload: CreateApplicationPayload) =>
    request<ApplicationDetailResponse>('/api/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  replayDecision: (id: string, policyVersion: string) =>
    request<ReplayResponse>(`/api/applications/${encodeURIComponent(id)}/replay`, {
      method: 'POST',
      body: JSON.stringify({ policy_version: policyVersion }),
    }),
  recordOutcome: (id: string, payload: CreateOutcomePayload) =>
    request<OutcomeRecord>(`/api/applications/${encodeURIComponent(id)}/outcomes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  markDisbursed: (id: string, disbursedDate?: string, note?: string) =>
    request<ApplicationDetailResponse>(`/api/applications/${encodeURIComponent(id)}/disburse`, {
      method: 'POST',
      body: JSON.stringify({
        disbursed_date: disbursedDate || undefined,
        note: note || undefined,
      }),
    }),
  listPolicies: () => request<PolicyVersionInfo[]>('/api/policies'),
  verifyGlobalAudit: () => request<AuditVerificationResult>('/api/audit/verify'),
  verifyApplicationAudit: (id: string) =>
    request<AuditVerificationResult>(`/api/audit/${encodeURIComponent(id)}/verify`),
  resetDemoData: () =>
    request<{ status: string; message: string; seeded_applications: number }>('/api/demo/reset', {
      method: 'POST',
    }),
  extractPdf: async (file: File): Promise<PdfExtractionResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/applications/extract-pdf', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      let msg = `PDF upload failed (${res.status})`;
      try {
        const data = await res.json();
        if (typeof data?.detail === 'string') msg = data.detail;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return res.json() as Promise<PdfExtractionResponse>;
  },
};

