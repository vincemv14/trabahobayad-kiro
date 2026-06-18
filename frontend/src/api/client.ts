// =============================================================================
// TrabahoBayad Frontend — Centralized API Client
// =============================================================================
// Uses native fetch. All endpoints return typed responses.
// Base URL from env var VITE_API_URL or default to 'http://localhost:3000/api'.

import type {
  DashboardResponse,
  WalletResponse,
  WithdrawalResponse,
  GigFeedResponse,
  AgencyPortfolioResponse,
  AgencyTriggersResponse,
  AgencyAccountsResponse,
  AgencyEarningsResponse,
  SimulateSmsResponse,
  SimulateTaskResponse,
  OnboardingStep1Data,
  OnboardingStep2Data,
  OnboardingStep3Data,
} from '../types';

// --- Base Configuration ---

const BASE_URL =
  (import.meta.env.VITE_API_URL || 'http://localhost:3000') + '/api';

interface ApiError {
  message: string;
  status: number;
}

// --- Core fetch helpers ---

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body.error) message = body.error;
      if (body.message) message = body.message;
    } catch {
      // Response body wasn't JSON — use default message
    }
    const error: ApiError = { message, status: response.status };
    throw error;
  }
  return response.json() as Promise<T>;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<T>(response);
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return handleResponse<T>(response);
}

async function put<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return handleResponse<T>(response);
}

// --- Retry wrapper for failed requests ---

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

// --- Debtor API ---

export const debtorApi = {
  getDashboard: (debtorId: string) =>
    get<DashboardResponse>(`/debtors/${debtorId}/dashboard`),

  getGigs: (debtorId: string) =>
    get<GigFeedResponse>(`/debtors/${debtorId}/gigs`),
};

// --- Wallet API ---

export const walletApi = {
  getWallet: (debtorId: string, page?: number) =>
    get<WalletResponse>(`/wallet/${debtorId}?page=${page || 1}`),

  withdraw: (debtorId: string, amount: number) =>
    post<WithdrawalResponse>(`/wallet/${debtorId}/withdraw`, { amount }),

  updateSplitRatio: (debtorId: string, splitRatio: number) =>
    put<{ success: boolean; splitRatio: number }>(
      `/wallet/${debtorId}/split-ratio`,
      { splitRatio }
    ),
};

// --- Agency API ---

export const agencyApi = {
  getPortfolio: () =>
    get<AgencyPortfolioResponse>('/agency/portfolio'),

  getTriggers: () =>
    get<AgencyTriggersResponse>('/agency/triggers'),

  getAccounts: (page?: number) =>
    get<AgencyAccountsResponse>(`/agency/accounts?page=${page || 1}`),

  getEarnings: (page?: number) =>
    get<AgencyEarningsResponse>(`/agency/earnings?page=${page || 1}`),

  exportEarnings: () => {
    window.open(`${BASE_URL}/agency/earnings/export`, '_blank');
  },
};

// --- Gigs API ---

export const gigsApi = {
  getMatched: (debtorId: string) =>
    get<GigFeedResponse>(`/debtors/${debtorId}/gigs`),
};

// --- Onboarding API ---

export const onboardingApi = {
  start: (phoneNumber: string) =>
    post<{ success: boolean; debtorId?: string }>('/onboarding/start', {
      phoneNumber,
    }),

  saveStep: (step: number, data: OnboardingStep1Data | OnboardingStep2Data | OnboardingStep3Data) =>
    put<{ success: boolean }>(`/onboarding/step/${step}`, data),

  complete: (phoneNumber: string) =>
    post<{ success: boolean; debtorId: string }>('/onboarding/complete', {
      phoneNumber,
    }),
};

// --- Demo API ---

export const demoApi = {
  simulateSms: (message: string) =>
    post<SimulateSmsResponse>('/demo/simulate-sms', { message }),

  simulateTask: (debtorId: string, amount: number) =>
    post<SimulateTaskResponse>('/demo/simulate-task', { debtorId, amount }),

  runFull: (debtorId: string) =>
    post<{ success: boolean; summary: unknown }>('/demo/run-full', { debtorId }),
};
