const API_BASE = '/api';

export interface Keyword {
  id: string;
  text: string;
  category: string | null;
  industryType: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { hotspots: number };
}

export interface Hotspot {
  id: string;
  title: string;
  content: string;
  url: string;
  source: string;
  sourceId: string | null;
  isReal: boolean;
  relevance: number;
  relevanceReason: string | null;
  keywordMentioned: boolean | null;
  importance: 'low' | 'medium' | 'high' | 'urgent';
  summary: string | null;
  viewCount: number | null;
  likeCount: number | null;
  retweetCount: number | null;
  replyCount: number | null;
  commentCount: number | null;
  quoteCount: number | null;
  danmakuCount: number | null;
  authorName: string | null;
  authorUsername: string | null;
  authorAvatar: string | null;
  authorFollowers: number | null;
  authorVerified: boolean | null;
  publishedAt: string | null;
  createdAt: string;
  keyword: { id: string; text: string; category: string | null; industryType: string | null } | null;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  content: string;
  isRead: boolean;
  hotspotId: string | null;
  createdAt: string;
}

export interface Stats {
  total: number;
  today: number;
  urgent: number;
  bySource: Record<string, number>;
}

export interface IndustryTemplateDataSource {
  sourceKey: string;
  enabled: boolean;
  weight: number;
  fetchInterval: number;
  priority?: number;
  maxResults?: number;
  queryTemplate?: string | null;
  customConfig?: Record<string, any> | null;
}

export interface IndustryTemplateAlertRule {
  enabled: boolean;
  threshold: number;
  notifyChannels: string[];
  silentHours: string[];
}

export interface DataSourceDefinition {
  id: string;
  key: string;
  name: string;
  provider: string;
  type: string;
  enabled: boolean;
  capabilities: string[];
  defaultConfig: Record<string, any>;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IndustryTemplate {
  id: string;
  name: string;
  industryType: string;
  templateType: 'preset' | 'custom';
  status: 'enabled' | 'disabled';
  description: string | null;
  keywords: string[];
  synonyms: string[];
  excludeWords: string[];
  dataSources: IndustryTemplateDataSource[];
  alertRule: IndustryTemplateAlertRule;
  aiPrompt: string;
  createdAt: string;
  updatedAt: string;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export const keywordsApi = {
  getAll: () => request<Keyword[]>('/keywords'),
  getById: (id: string) => request<Keyword>(`/keywords/${id}`),
  create: (data: { text: string; category?: string; industryType?: string }) => request<Keyword>('/keywords', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Keyword>) => request<Keyword>(`/keywords/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/keywords/${id}`, { method: 'DELETE' }),
  toggle: (id: string) => request<Keyword>(`/keywords/${id}/toggle`, { method: 'PATCH' })
};

export const hotspotsApi = {
  getAll: (params?: { page?: number; limit?: number; source?: string; importance?: string; keywordId?: string; industryType?: string; isReal?: string; timeRange?: string; timeFrom?: string; timeTo?: string; sortBy?: string; sortOrder?: string; }) => {
    const searchParams = new URLSearchParams();
    if (params) Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') searchParams.append(key, String(value)); });
    return request<{ data: Hotspot[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/hotspots?${searchParams}`);
  },
  getStats: () => request<Stats>('/hotspots/stats'),
  getById: (id: string) => request<Hotspot>(`/hotspots/${id}`),
  search: (query: string, sources?: string[]) => request<{ results: Hotspot[] }>('/hotspots/search', { method: 'POST', body: JSON.stringify({ query, sources }) }),
  delete: (id: string) => request<void>(`/hotspots/${id}`, { method: 'DELETE' })
};

export const notificationsApi = {
  getAll: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) => {
    const searchParams = new URLSearchParams();
    if (params) Object.entries(params).forEach(([key, value]) => { if (value !== undefined) searchParams.append(key, String(value)); });
    return request<{ data: Notification[]; unreadCount: number; pagination: any }>(`/notifications?${searchParams}`);
  },
  markAsRead: (id: string) => request<Notification>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllAsRead: () => request<void>('/notifications/read-all', { method: 'PATCH' }),
  delete: (id: string) => request<void>(`/notifications/${id}`, { method: 'DELETE' }),
  clear: () => request<void>('/notifications', { method: 'DELETE' })
};

export const settingsApi = {
  getAll: () => request<Record<string, string>>('/settings'),
  update: (settings: Record<string, string>) => request<void>('/settings', { method: 'PUT', body: JSON.stringify(settings) })
};

export const industryTemplatesApi = {
  getAll: () => request<IndustryTemplate[]>('/industry-templates'),
  getById: (id: string) => request<IndustryTemplate>(`/industry-templates/${id}`),
  create: (data: Partial<IndustryTemplate>) => request<IndustryTemplate>('/industry-templates', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<IndustryTemplate>) => request<IndustryTemplate>(`/industry-templates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/industry-templates/${id}`, { method: 'DELETE' }),
  duplicate: (id: string) => request<IndustryTemplate>(`/industry-templates/${id}/duplicate`, { method: 'POST' }),
  setStatus: (id: string, status: 'enabled' | 'disabled') => request<IndustryTemplate>(`/industry-templates/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export const dataSourcesApi = {
  getAll: () => request<DataSourceDefinition[]>('/data-sources'),
  bootstrap: () => request<DataSourceDefinition[]>('/data-sources/bootstrap', { method: 'POST' }),
  getByKey: (key: string) => request<DataSourceDefinition>(`/data-sources/${key}`),
  create: (data: Partial<DataSourceDefinition>) => request<DataSourceDefinition>('/data-sources', { method: 'POST', body: JSON.stringify(data) }),
  update: (key: string, data: Partial<DataSourceDefinition>) => request<DataSourceDefinition>(`/data-sources/${key}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (key: string) => request<void>(`/data-sources/${key}`, { method: 'DELETE' }),
};

export const triggerHotspotCheck = () => request<{ message: string }>('/check-hotspots', { method: 'POST' });
