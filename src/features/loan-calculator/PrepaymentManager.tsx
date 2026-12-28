import * as React from 'react';
import { Calendar, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import type {
  ExtraPaymentType,
  LoanScenario,
  ScheduledExtraPayment,
} from '@/types/loan';
import { resolveMonthNumberFromDate } from '@/engine/homeLoanEngine';
import { createEmptyExtraPayment } from '@/services/loanStorageService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
} from '@/shared/ui';

interface PrepaymentManagerProps {
  activeScenario: LoanScenario;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onUpdateScenario: (updater: (prev: LoanScenario) => LoanScenario) => void;
}

export function PrepaymentManager({
  activeScenario,
  currency,
  fmt,
  onUpdateScenario,
}: PrepaymentManagerProps) {
  const [prepayModalOpen, setPrepayModalOpen] = React.useState(false);
  const [editingPrepayId, setEditingPrepayId] = React.useState<string | null>(null);
  const [prepayDraft, setPrepayDraft] = React.useState<ScheduledExtraPayment>(() =>
    createEmptyExtraPayment({ amount: 600000, startMonth: 12 })
  );
  const prepayDialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = prepayDialogRef.current;
    if (!dialog) return;
    if (prepayModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!prepayModalOpen && dialog.open) {
      dialog.close();
    }
  }, [prepayModalOpen]);

  const openAddPrepayment = () => {
    setEditingPrepayId(null);
    setPrepayDraft(
      createEmptyExtraPayment({
        amount: 600000,
        startMonth: 12,
        paymentDate: activeScenario.startDate,
      })
    );
    setPrepayModalOpen(true);
  };

  const openEditPrepayment = (item: ScheduledExtraPayment) => {
    setEditingPrepayId(item.id);
    setPrepayDraft({ ...item });
    setPrepayModalOpen(true);
  };

  const handleSavePrepayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (prepayDraft.amount <= 0) return;

    const normalized: ScheduledExtraPayment = {
      ...prepayDraft,
      startMonth:
        prepayDraft.inputMode === 'date'
          ? resolveMonthNumberFromDate(activeScenario.startDate, prepayDraft.paymentDate)
          : Math.max(1, Math.round(prepayDraft.startMonth || 1)),
    };

    onUpdateScenario((prev) => {
      const exists = prev.extraPayments.some((p) => p.id === normalized.id);
      return {
        ...prev,
        extraPayments: exists
          ? prev.extraPayments.map((p) => (p.id === normalized.id ? normalized : p))
          : [...prev.extraPayments, normalized],
      };
    });
    setPrepayModalOpen(false);
  };

  const handleDeletePrepayment = (id: string) => {
    onUpdateScenario((prev) => ({
      ...prev,
      extraPayments: prev.extraPayments.filter((p) => p.id !== id),
    }));
  };

  const handleTogglePrepayment = (id: string) => {
    onUpdateScenario((prev) => ({
      ...prev,
      extraPayments: prev.extraPayments.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    }));
  };

  return (
    <>
      {/* 3. Additional Principal Payments */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                3. Additional Principal Payments
              </CardTitle>
              <CardDescription className="text-xs">
                Schedule one-time, monthly, quarterly, half-yearly, or yearly principal prepayments (ideal for bonuses &amp; variable pay).
              </CardDescription>
            </div>
            <Button type="button" size="sm" onClick={openAddPrepayment}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Principal Payment
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activeScenario.extraPayments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-5 text-center text-xs sm:text-sm text-[var(--text-muted)]">
              No extra principal payments scheduled yet. Click <strong>&ldquo;+ Add Principal Payment&rdquo;</strong> to model prepayments (e.g. ₹6,00,000 after 12 months).
            </div>
          ) : (
            <div className="space-y-2">
              {activeScenario.extraPayments.map((item) => {
                const effectiveMonth =
                  item.inputMode === 'date'
                    ? resolveMonthNumberFromDate(activeScenario.startDate, item.paymentDate)
                    : item.startMonth;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs sm:text-sm ${
                      item.enabled
                        ? 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={() => handleTogglePrepayment(item.id)}
                        aria-label={`Enable ${item.description || 'extra payment'}`}
                        className="mt-1 h-4 w-4 rounded border-[var(--border-strong)]"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular-nums text-[var(--text-primary)]">
                            {fmt(item.amount)}
                          </span>
                          <Badge variant="primary">
                            {item.type === 'one_time'
                              ? 'One-time'
                              : item.type === 'recurring_monthly'
                              ? 'Monthly Recurring'
                              : item.type === 'recurring_quarterly'
                              ? 'Quarterly (Every 3m)'
                              : item.type === 'recurring_half_yearly'
                              ? 'Half-Yearly (Every 6m)'
                              : 'Yearly Recurring'}
                          </Badge>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {item.type === 'one_time' ? 'On' : 'Starting'}{' '}
                            {item.inputMode === 'date'
                              ? `${item.paymentDate} (Month #${effectiveMonth})`
                              : `Month #${effectiveMonth}`}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditPrepayment(item)}
                        aria-label="Edit payment"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[var(--status-danger)]"
                        onClick={() => handleDeletePrepayment(item.id)}
                        aria-label="Delete payment"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Extra Principal Payment Modal */}
      <dialog
        ref={prepayDialogRef}
        onClose={() => setPrepayModalOpen(false)}
        closedby="closerequest"
      >
        <form onSubmit={handleSavePrepayment} className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                {editingPrepayId ? 'Edit Principal Payment' : 'Add Principal Payment'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Deducts directly from outstanding principal on the scheduled date/month.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setPrepayModalOpen(false)}
              aria-label="Close modal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="prepay-amount">Payment Amount ({currency})</Label>
              <NumericTextInput
                id="prepay-amount"
                blankZero
                value={prepayDraft.amount}
                onValueChange={(val) =>
                  setPrepayDraft((prev) => ({ ...prev, amount: val }))
                }
                placeholder="e.g. 600000"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prepay-type">Payment Type</Label>
              <Select
                id="prepay-type"
                value={prepayDraft.type}
                onChange={(e) =>
                  setPrepayDraft((prev) => ({
                    ...prev,
                    type: e.target.value as ExtraPaymentType,
                  }))
                }
              >
                <option value="one_time">One-time payment</option>
                <option value="recurring_monthly">Recurring monthly payment (Every 1 month)</option>
                <option value="recurring_quarterly">Recurring quarterly payment (Every 3 months)</option>
                <option value="recurring_half_yearly">Recurring half-yearly payment (Every 6 months)</option>
                <option value="recurring_yearly">Recurring yearly payment (Every 12 months)</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="prepay-timing-mode">Specify By</Label>
                <Select
                  id="prepay-timing-mode"
                  value={prepayDraft.inputMode}
                  onChange={(e) =>
                    setPrepayDraft((prev) => ({
                      ...prev,
                      inputMode: e.target.value as 'month' | 'date',
                    }))
                  }
                >
                  <option value="month">Month Number (e.g. Month 12)</option>
                  <option value="date">Specific Calendar Date</option>
                </Select>
              </div>

              {prepayDraft.inputMode === 'month' ? (
                <div className="space-y-1">
                  <Label htmlFor="prepay-month-num">
                    {prepayDraft.type === 'one_time' ? 'Payment Month #' : 'Starting Month #'}
                  </Label>
                  <NumericTextInput
                    id="prepay-month-num"
                    integer
                    min={1}
                    max={600}
                    value={prepayDraft.startMonth}
                    onValueChange={(val) =>
                      setPrepayDraft((prev) => ({ ...prev, startMonth: Math.max(1, val) }))
                    }
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="prepay-date">
                    {prepayDraft.type === 'one_time' ? 'Payment Date' : 'Starting Date'}
                  </Label>
                  <Input
                    id="prepay-date"
                    type="date"
                    value={prepayDraft.paymentDate}
                    onChange={(e) =>
                      setPrepayDraft((prev) => ({
                        ...prev,
                        paymentDate: e.target.value || prev.paymentDate,
                      }))
                    }
                  />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="prepay-desc">Description (Optional)</Label>
              <Input
                id="prepay-desc"
                value={prepayDraft.description}
                onChange={(e) =>
                  setPrepayDraft((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="e.g. Quarterly variable pay / bonus"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPrepayModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={prepayDraft.amount <= 0}>
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Payment
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
