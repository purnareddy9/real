import * as React from 'react';
import {
  CheckSquare,
  ExternalLink,
  FileCheck2,
  FileText,
  ReceiptIndianRupee,
  ShieldAlert,
  Square,
} from 'lucide-react';
import type { BorrowerProfileType } from '@/types/loan';
import type { CurrencyCode } from '@/types/property';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
  Select,
  Tabs,
} from '@/shared/ui';
import {
  INDIAN_BANK_HOME_LOANS,
  estimateBankLoanCharges,
} from '@/features/loan-calculator/data/indianBankRates';
import {
  HDFC_OFFICIAL_REFERENCE,
  LOAN_DOCUMENT_CATEGORIES,
  type LoanDocumentCategory,
} from '@/features/loan-calculator/data/loanDocumentsAndCharges';

interface LoanDocumentsChargesSectionProps {
  loanAmount: number;
  selectedBankId?: string;
  currency: CurrencyCode;
  fmt: (val: number) => string;
}

export function LoanDocumentsChargesSection({
  loanAmount,
  selectedBankId,
  fmt,
}: LoanDocumentsChargesSectionProps) {
  const [feeBankId, setFeeBankId] = React.useState<string>(selectedBankId || 'hdfc');
  const [borrowerProfile, setBorrowerProfile] =
    React.useState<BorrowerProfileType>('salaried_sep');
  const [legalTechnicalFee, setLegalTechnicalFee] = React.useState<number>(6000);
  const [modtPercent, setModtPercent] = React.useState<number>(0.2);
  const [docCategoryFilter, setDocCategoryFilter] = React.useState<
    'all' | LoanDocumentCategory['id']
  >('all');
  const [checkedDocs, setCheckedDocs] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (selectedBankId) {
      setFeeBankId(selectedBankId);
    }
  }, [selectedBankId]);

  const chargeEstimate = React.useMemo(
    () =>
      estimateBankLoanCharges({
        bankId: feeBankId,
        loanAmountInr: loanAmount,
        borrowerProfile,
        legalAndTechnicalInr: legalTechnicalFee,
        modtStampPercent: modtPercent,
      }),
    [feeBankId, loanAmount, borrowerProfile, legalTechnicalFee, modtPercent]
  );

  const visibleCategories = React.useMemo(
    () =>
      docCategoryFilter === 'all'
        ? LOAN_DOCUMENT_CATEGORIES
        : LOAN_DOCUMENT_CATEGORIES.filter((c) => c.id === docCategoryFilter),
    [docCategoryFilter]
  );

  const allDocItems = React.useMemo(
    () => LOAN_DOCUMENT_CATEGORIES.flatMap((c) => c.items),
    []
  );
  const completedCount = allDocItems.filter((item) => checkedDocs[item.id]).length;

  const toggleDoc = (id: string) => {
    setCheckedDocs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* 1. Estimated Loan Charges & HDFC Official Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ReceiptIndianRupee
                    className="h-4 w-4 text-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                  Estimated Home Loan Charges (Processing, Legal, CERSAI &amp; MODT)
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Synced live with your Loan Amount ({loanAmount > 0 ? fmt(loanAmount) : '₹0'}) and bank MITC fee rules.
                </CardDescription>
              </div>
              <Badge variant="neutral">MITC Schedule Estimate</Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <div className="space-y-1">
                <Label htmlFor="charges-bank-select" className="text-xs">
                  Lender Fee Schedule
                </Label>
                <Select
                  id="charges-bank-select"
                  value={feeBankId}
                  onChange={(e) => setFeeBankId(e.target.value)}
                  className="min-h-9 py-1 text-xs"
                >
                  {INDIAN_BANK_HOME_LOANS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.sector === 'psu' ? 'PSU' : 'Private'})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="charges-profile-select" className="text-xs">
                  Applicant Category
                </Label>
                <Select
                  id="charges-profile-select"
                  value={borrowerProfile}
                  onChange={(e) => setBorrowerProfile(e.target.value as BorrowerProfileType)}
                  className="min-h-9 py-1 text-xs"
                >
                  <option value="salaried_sep">
                    Salaried &amp; Self-Employed Prof. (Doctors, CA, Engg)
                  </option>
                  <option value="self_employed_non_prof">
                    Self-Employed Non-Professional (Business / Traders)
                  </option>
                  <option value="nri">NRI Home Loan Applicant</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="charges-legal-tech" className="text-xs">
                  Legal &amp; Technical Valuation Estimate (At Actuals)
                </Label>
                <NumericTextInput
                  id="charges-legal-tech"
                  value={legalTechnicalFee}
                  onValueChange={setLegalTechnicalFee}
                  placeholder="e.g. 6000"
                  className="min-h-9 py-1 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="charges-modt-pct" className="text-xs">
                  State MODT / Franking Stamp Duty (%)
                </Label>
                <NumericTextInput
                  id="charges-modt-pct"
                  max={5}
                  value={modtPercent}
                  onValueChange={setModtPercent}
                  placeholder="e.g. 0.2"
                  className="min-h-9 py-1 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  Processing Fee (Excl. GST)
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(chargeEstimate.processingFeeExGst)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  GST on Processing Fee (18%)
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(chargeEstimate.processingFeeGst)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  CERSAI Statutory Charge + 18% GST
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(chargeEstimate.cersaiExGst + chargeEstimate.cersaiGst)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  Legal Title &amp; Technical Valuation (Editable Actuals)
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(chargeEstimate.legalAndTechnicalInr)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  MODT / Equitable Mortgage Stamp Duty ({modtPercent}%)
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(chargeEstimate.modtStampDutyInr)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-3 bg-[var(--surface-elevated)] font-semibold">
                <span className="text-[var(--text-primary)]">
                  Total Estimated Loan &amp; Incidental Outlay ({chargeEstimate.bankName})
                </span>
                <span className="font-mono-num text-base font-bold text-[var(--brand-primary)]">
                  {fmt(chargeEstimate.totalEstimatedChargesInr)}
                </span>
              </div>
            </div>

            <ul className="space-y-1 text-[11px] text-[var(--text-secondary)] list-disc pl-4">
              {chargeEstimate.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* HDFC Bank Official Charges Benchmark Card */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  HDFC Bank Official Charges Guide
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Verified from HDFC Home Loans India MITC &amp; Schedule of Charges.
                </CardDescription>
              </div>
              <Badge variant="success">Verified {HDFC_OFFICIAL_REFERENCE.verifiedDate}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2.5">
              {HDFC_OFFICIAL_REFERENCE.summaryPoints.map((pt) => (
                <div
                  key={pt.label}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
                >
                  <p className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {pt.label}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                    {pt.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <a
                href={HDFC_OFFICIAL_REFERENCE.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Open HDFC Home Loans Portal
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20 p-2.5 text-[11px] text-[var(--text-secondary)]">
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Processing fees are generally non-refundable once paid. Always confirm sanction-letter concessions before payment.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Interactive Document Readiness Checklist */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileCheck2 className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Required Home Loan Document Checklist
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Standard KYC, income &amp; property title paperwork required across HDFC, SBI, ICICI &amp; major Indian housing lenders.
              </CardDescription>
            </div>
            <Badge variant={completedCount === allDocItems.length ? 'success' : 'primary'}>
              {completedCount} / {allDocItems.length} Checked Ready
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <Tabs
            variant="pills"
            ariaLabel="Document Categories"
            activeTab={docCategoryFilter}
            onChange={(val) =>
              setDocCategoryFilter(val as 'all' | LoanDocumentCategory['id'])
            }
            tabs={[
              { id: 'all', label: 'All Categories (4)' },
              ...LOAN_DOCUMENT_CATEGORIES.map((cat) => ({
                id: cat.id,
                label: cat.title,
              })),
            ]}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleCategories.map((category) => (
              <div
                key={category.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {category.title}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {category.subtitle}
                    </p>
                  </div>
                  <Badge variant="neutral">{category.appliesTo}</Badge>
                </div>

                <div className="space-y-2">
                  {category.items.map((item) => {
                    const checked = Boolean(checkedDocs[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleDoc(item.id)}
                        className="w-full text-left flex items-start gap-2.5 rounded-lg p-2 hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare
                            className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Square
                            className="h-4 w-4 text-[var(--text-muted)] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-xs font-medium ${
                                checked
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.label}
                            </span>
                            {item.mandatory && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.2 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                                Mandatory
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {item.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
