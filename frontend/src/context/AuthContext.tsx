import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const TOKEN_KEY = 'trabahobayad_token';

export interface DebtorProfile {
  id: string; fullName: string; phone: string; email: string; province: string;
  debtAmount: number; currentBalance: number; withdrawableBalance: number;
  totalGrossEarned: number; totalPaidToDebt: number; splitRatio: number;
  skills: string[]; customSkills: string[]; hoursPerDay: number; deviceType: string;
  bankName: string; gcashNumber: string; status: string;
  holidayActive: boolean; holidayDays: number;
  lastActiveAt: string; createdAt: string;
  agreedToTerms: boolean; savingsGoal: number;
}

interface AuthContextType {
  currentDebtor: DebtorProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  token: string | null;
  login: (phone: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: Record<string, unknown>) => Promise<{ success: boolean; token?: string; debtor?: DebtorProfile; error?: string }>;
  logout: () => void;
  updateDebtor: (updates: Partial<DebtorProfile>) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  currentDebtor: null, isAuthenticated: false, isLoading: true, token: null,
  login: async () => ({ success: false }), register: async () => ({ success: false }),
  logout: () => {}, updateDebtor: () => {}, refreshProfile: async () => {},
});

export function useAuth() { return useContext(AuthContext); }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentDebtor, setCurrentDebtor] = useState<DebtorProfile | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem(TOKEN_KEY));
  const [isLoading, setIsLoading] = useState(true);

  // Fetch profile from API using token
  const fetchProfile = useCallback(async (t: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${t}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentDebtor(data);
        // Also save to old localStorage key for backward compat
        localStorage.setItem('trabahobayad_profile', JSON.stringify(data));
        return true;
      }
      // Token invalid/expired
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('trabahobayad_profile');
      setToken(null);
      setCurrentDebtor(null);
      return false;
    } catch {
      return false;
    }
  }, []);

  // On mount: check for existing token and restore session
  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (savedToken) {
      fetchProfile(savedToken).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [fetchProfile]);

  const login = async (phone: string, password: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem(TOKEN_KEY, data.token);
        setToken(data.token);
        setCurrentDebtor(data.debtor);
        localStorage.setItem('trabahobayad_profile', JSON.stringify(data.debtor));
        return { success: true };
      }
      return { success: false, error: data.error || 'Login failed' };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };

  const register = async (formData: Record<string, unknown>) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem(TOKEN_KEY, data.token);
        setToken(data.token);
        setCurrentDebtor(data.debtor);
        localStorage.setItem('trabahobayad_profile', JSON.stringify(data.debtor));
        return { success: true, token: data.token, debtor: data.debtor };
      }
      return { success: false, error: data.error || 'Registration failed' };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('trabahobayad_profile');
    localStorage.removeItem('trabahobayad_wallet_txns');
    setToken(null);
    setCurrentDebtor(null);
  };

  const updateDebtor = (updates: Partial<DebtorProfile>) => {
    setCurrentDebtor(prev => prev ? { ...prev, ...updates } : null);
    // Also update localStorage
    const stored = localStorage.getItem('trabahobayad_profile');
    if (stored) {
      try { const p = JSON.parse(stored); localStorage.setItem('trabahobayad_profile', JSON.stringify({ ...p, ...updates })); } catch {}
    }
  };

  const refreshProfile = async () => {
    if (token) await fetchProfile(token);
  };

  return (
    <AuthContext.Provider value={{
      currentDebtor, isAuthenticated: !!currentDebtor, isLoading, token,
      login, register, logout, updateDebtor, refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
