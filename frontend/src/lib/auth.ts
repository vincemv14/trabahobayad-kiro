// =============================================================================
// TrabahoBayad — Auth/Session helper (localStorage-based for MVP)
// =============================================================================

export interface DebtorSession {
  id: string;
  fullName: string;
  phone: string;
  debtAmount: number;
  splitRatio: number;
}

const STORAGE_KEY = 'trabahobayad_profile';

export function getSession(): DebtorSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.id) return null;
    return data as DebtorSession;
  } catch {
    return null;
  }
}

export function getDebtorId(): string {
  const session = getSession();
  return session?.id || '';
}

export function getDebtorName(): string {
  const session = getSession();
  return session?.fullName || '';
}

export function getOriginalDebt(): number {
  const session = getSession();
  return session?.debtAmount || 0;
}

export function isLoggedIn(): boolean {
  return !!getSession();
}

export function logout(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('trabahobayad_wallet_txns');
}
