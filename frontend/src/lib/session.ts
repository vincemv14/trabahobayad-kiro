// =============================================================================
// Session helper — single source of truth for current debtor identity
// =============================================================================

const STORAGE_KEY = 'trabahobayad_profile';

export function getDebtorId(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.id) return parsed.id;
    }
  } catch { /* */ }
  return '';
}

export function getDebtorName(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored).fullName || '';
  } catch { /* */ }
  return '';
}

export function getOriginalDebt(): number {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return Number(JSON.parse(stored).debtAmount) || 0;
  } catch { /* */ }
  return 0;
}

export function isLoggedIn(): boolean {
  return getDebtorId() !== '';
}
