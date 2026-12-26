import { createId } from '@/data/defaults';
import type { LoanScenario, ScheduledExtraPayment } from '@/types/loan';

const LOAN_STORAGE_KEYS = {
  scenarios: 'propvalue.loanScenarios.v1',
  activeId: 'propvalue.activeLoanScenarioId.v1',
} as const;

export function getDefaultStartDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export function createDefaultLoanScenario(name = 'Standard Home Loan Plan'): LoanScenario {
  const now = new Date().toISOString();
  return {
    id: createId('loan'),
    name,
    loanAmount: 7500000,
    annualInterestRatePercent: 8.5,
    tenureYears: 30,
    manualEmiEnabled: false,
    manualEmiAmount: 0,
    startDate: getDefaultStartDate(),
    asOfMonth: 0,
    paymentFrequency: 'monthly',
    prepaymentImpactMode: 'reduce_tenure',
    extraPayments: [],
    strategyExtraMonthly: 10000,
    totalPropertyValue: 0,
    registrationAndOtherCharges: 0,
    annualAppreciationPercent: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyLoanScenario(name = 'New Loan Scenario'): LoanScenario {
  const now = new Date().toISOString();
  return {
    id: createId('loan'),
    name,
    loanAmount: 0,
    annualInterestRatePercent: 8.5,
    tenureYears: 30,
    manualEmiEnabled: false,
    manualEmiAmount: 0,
    startDate: getDefaultStartDate(),
    asOfMonth: 0,
    paymentFrequency: 'monthly',
    prepaymentImpactMode: 'reduce_tenure',
    extraPayments: [],
    strategyExtraMonthly: 0,
    totalPropertyValue: 0,
    registrationAndOtherCharges: 0,
    annualAppreciationPercent: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyExtraPayment(
  partial?: Partial<ScheduledExtraPayment>
): ScheduledExtraPayment {
  return {
    id: createId('prepay'),
    amount: 0,
    type: 'one_time',
    inputMode: 'month',
    startMonth: 12,
    paymentDate: getDefaultStartDate(),
    description: '',
    enabled: true,
    ...partial,
  };
}

export function loadLoanState(): {
  scenarios: LoanScenario[];
  activeScenarioId: string;
} {
  try {
    const raw = window.localStorage.getItem(LOAN_STORAGE_KEYS.scenarios);
    const activeId = window.localStorage.getItem(LOAN_STORAGE_KEYS.activeId);
    if (raw) {
      const parsed = JSON.parse(raw) as LoanScenario[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed.map((s) => ({
          ...createDefaultLoanScenario(s.name),
          ...s,
          extraPayments: Array.isArray(s.extraPayments) ? s.extraPayments : [],
        }));
        const validActive =
          activeId && sanitized.some((s) => s.id === activeId)
            ? activeId
            : sanitized[0].id;
        return { scenarios: sanitized, activeScenarioId: validActive };
      }
    }
  } catch {
    // Fallback cleanly to default scenario
  }

  const initial = createDefaultLoanScenario();
  return {
    scenarios: [initial],
    activeScenarioId: initial.id,
  };
}

export function saveLoanState(scenarios: LoanScenario[], activeScenarioId: string): void {
  try {
    window.localStorage.setItem(LOAN_STORAGE_KEYS.scenarios, JSON.stringify(scenarios));
    window.localStorage.setItem(LOAN_STORAGE_KEYS.activeId, activeScenarioId);
  } catch {
    // Ignore storage quota errors cleanly
  }
}
