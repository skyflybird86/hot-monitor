const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export type IndustryTemplateType = 'preset' | 'custom';
export type IndustryTemplateStatus = 'enabled' | 'disabled';

export interface DataSourceConfig {
  sourceKey: string;
  enabled: boolean;
  weight: number;
  fetchInterval: number;
}

export interface AlertRuleConfig {
  enabled: boolean;
  threshold: number;
  notifyChannels: string[];
  silentHours: string[];
}

export interface IndustryTemplate {
  id: string;
  name: string;
  industryType: string;
  templateType: IndustryTemplateType;
  status: IndustryTemplateStatus;
  description?: string | null;
  keywords: string[];
  synonyms: string[];
  excludeWords: string[];
  dataSources: DataSourceConfig[];
  alertRule: AlertRuleConfig;
  aiPrompt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IndustryTemplatePayload {
  name: string;
  industryType: string;
  templateType?: IndustryTemplateType;
  status?: IndustryTemplateStatus;
  description?: string;
  keywords: string[];
  synonyms: string[];
  excludeWords: string[];
  dataSources: DataSourceConfig[];
  alertRule: AlertRuleConfig;
  aiPrompt?: string;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/industry-templates${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Request failed');
  }

  if (response.status === 204) return undefined as T;
  return response.json();
}

export const industryTemplatesApi = {
  list: () => request<IndustryTemplate[]>('/'),
  getById: (id: string) => request<IndustryTemplate>(`/${id}`),
  create: (payload: IndustryTemplatePayload) => request<IndustryTemplate>('/', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: string, payload: Partial<IndustryTemplatePayload>) => request<IndustryTemplate>(`/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id: string) => request<void>(`/${id}`, { method: 'DELETE' }),
  duplicate: (id: string) => request<IndustryTemplate>(`/${id}/duplicate`, { method: 'POST' }),
  updateStatus: (id: string, status: IndustryTemplateStatus) => request<IndustryTemplate>(`/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
