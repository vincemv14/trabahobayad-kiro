// =============================================================================
// TrabahoBayad Frontend — Types
// =============================================================================

// --- Device & Status Enums ---

export type DeviceType = 'basic_android' | 'smartphone' | 'laptop';
export type DebtorStatus = 'onboarding' | 'active' | 'holiday' | 'completed' | 'inactive';
export type DisbursementStatus = 'completed' | 'pending' | 'accumulated';
export type WalletTransactionType = 'earning' | 'withdrawal' | 'split';

// --- Core Display Types ---

export interface Debtor {
  id: string;
  phoneNumber: string;
  skills: string[];
  hoursPerDay: number;
  deviceType: DeviceType;
  province: string;
  debtAmount: number;
  currentBalance: number;
  creditorName?: string;
  splitRatio: number;
  withdrawableBalance: number;
  status: DebtorStatus;
  gcashLinked: boolean;
  onboardingStep: number;
  lastLoginAt?: string;
  createdAt: string;
}

export interface Agency {
  id: string;
  name: string;
  createdAt: string;
}

export interface Gig {
  id: string;
  title: string;
  description: string;
  requiredSkills: string[];
  requiredDevice?: DeviceType;
  province?: string;
  payAmount: number;
  status: string;
  createdAt: string;
}

export interface GigMatchResult {
  gigId: string;
  score: number;         // 0-100
  reasoning: string;     // Filipino, max 150 chars
  factors: {
    skillsMatch: number;
    deviceCompatibility: number;
    provinceProximity: number;
    tierLevel: number;
  };
  gig: Gig;
}

export interface SplitTransaction {
  id: string;
  debtorId: string;
  agencyId: string;
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  splitRatio: number;
  debtBalanceBefore: number;
  debtBalanceAfter: number;
  disbursementStatus: DisbursementStatus;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  debtorId: string;
  type: WalletTransactionType;
  amount: number;
  debtPortion?: number;
  debtorPortion?: number;
  reference?: string;
  status: string;
  createdAt: string;
}

// --- API Response Shapes ---

export interface DashboardResponse {
  debtor: Debtor;
  metrics: {
    totalEarned: number;
    totalPaidToDebt: number;
    totalWithdrawn: number;
  };
  payoffEstimate: {
    available: boolean;
    months?: number;
    days?: number;
  };
  collectionHoliday: {
    isActive: boolean;
    remainingDays?: number;
    expiresAt?: string;
    hasBeenActivated: boolean;
  };
}

export interface WalletResponse {
  withdrawableBalance: number;
  transactions: WalletTransaction[];
  hasMore: boolean;
  totalCount: number;
}

export interface GigFeedResponse {
  gigs: GigMatchResult[];
  profileComplete: boolean;
  missingFields?: string[];
}

export interface AgencyPortfolioResponse {
  totalAccounts: number;
  totalRecovered: number;
  averageRecoveryRate: number;
}

export interface AgencyTriggersResponse {
  triggers: {
    id: string;
    phoneNumber: string;
    message: string;
    confidence: number;    // 0.00-1.00 for display
    isTriggered: boolean;
    status: string;
    createdAt: string;
  }[];
}

export interface AgencyAccountsResponse {
  accounts: Debtor[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface AgencyEarningsResponse {
  earnings: SplitTransaction[];
  totalCount: number;
  page: number;
  pageSize: number;
}

// --- Socket.io Event Payload Types ---

export interface BalanceUpdatePayload {
  previousBalance: number;
  newBalance: number;
  paymentAmount: number;
  timestamp: string;
}

export interface PaymentReceivedPayload {
  debtorId: string;
  debtorName: string;
  paymentAmount: number;
  newDebtBalance: number;
  timestamp: string;
}

export interface HolidayUpdatePayload {
  debtorId: string;
  isActive: boolean;
  remainingDays: number;
  expiresAt: string;
}

// --- Socket Event Names ---

export const SOCKET_EVENTS = {
  BALANCE_UPDATE: 'balance_update',
  PAYMENT_RECEIVED: 'payment_received',
  HOLIDAY_UPDATE: 'holiday_update',
  CONNECTION_ERROR: 'connect_error',
  RECONNECT: 'reconnect',
  RECONNECT_FAILED: 'reconnect_failed',
} as const;

// --- Onboarding Types ---

export interface OnboardingStep1Data {
  skills: string[];
}

export interface OnboardingStep2Data {
  hoursPerDay: number;
  deviceType: DeviceType;
  province: string;
}

export interface OnboardingStep3Data {
  debtAmount: number;
  creditorName?: string;
  splitRatio: number;     // 0.70 or 0.80
}

// --- Withdrawal Types ---

export interface WithdrawalRequest {
  amount: number;
}

export interface WithdrawalResponse {
  success: boolean;
  newBalance?: number;
  error?: string;
}

// --- Demo Panel Types ---

export interface DemoProfile {
  id: string;
  name: string;
  skills: string[];
  debtAmount: number;
  status: DebtorStatus;
}

export interface SimulateSmsResponse {
  confidence: number;
  isHardship: boolean;
  detectedPhrases: string[];
  triggered: boolean;
}

export interface SimulateTaskResponse {
  transactionId: string;
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  newDebtBalance: number;
  debtFullyPaid: boolean;
}

export interface FullDemoStep {
  step: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: unknown;
  error?: string;
}

export interface FullDemoSummary {
  debtBalanceBefore: number;
  debtBalanceAfter: number;
  splitAmounts: { debtShare: number; debtorShare: number };
  walletEntries: WalletTransaction[];
  statusTransitions: { from: DebtorStatus; to: DebtorStatus }[];
}

// --- Generic API Response Wrapper ---

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
