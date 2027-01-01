export interface LoanDocumentCategory {
  id: 'kyc' | 'salaried' | 'self_employed' | 'property';
  title: string;
  subtitle: string;
  appliesTo: string;
  items: {
    id: string;
    label: string;
    detail: string;
    mandatory: boolean;
  }[];
}

export const HDFC_OFFICIAL_REFERENCE = {
  portalUrl: 'https://homeloans.hdfc.bank.in/ps/home-loans-in-india',
  title: 'HDFC Bank Home Loans in India — Fees, Charges & Document Checklist',
  verifiedDate: '2026-12-30',
  summaryPoints: [
    {
      label: 'Processing Fee (Salaried & SEP)',
      value: 'Up to 0.50% of loan amount or ₹3,000–₹3,300 min + 18% GST (non-refundable)',
    },
    {
      label: 'Processing Fee (Self-Employed Non-Prof. / NRI)',
      value: 'Up to 1.50% of loan amount or ₹4,500–₹5,000 min + 18% GST',
    },
    {
      label: 'CERSAI Statutory Charge',
      value: '₹50 (loans up to ₹5L) / ₹100 (loans above ₹5L) + 18% GST',
    },
    {
      label: 'Legal Title & Technical Valuation',
      value: 'Billed at actuals (panel advocate title search & engineer site inspection)',
    },
    {
      label: 'MODT / Equitable Mortgage Stamp Duty',
      value: 'At actuals per State Stamp Act (typically 0.1% – 0.5% of sanctioned loan)',
    },
    {
      label: 'Prepayment / Foreclosure (Floating)',
      value: 'Zero (Nil) penalty on floating-rate individual home loans; ~2% + GST on fixed plans',
    },
  ],
};

export const LOAN_DOCUMENT_CATEGORIES: LoanDocumentCategory[] = [
  {
    id: 'kyc',
    title: 'KYC & Basic Identity',
    subtitle: 'Required for primary applicant & all co-applicants',
    appliesTo: 'All Applicants',
    items: [
      {
        id: 'kyc-pan',
        label: 'PAN Card (Mandatory)',
        detail: 'Self-attested PAN copy linked with Aadhaar for CIBIL & ITR verification.',
        mandatory: true,
      },
      {
        id: 'kyc-id',
        label: 'Photo Identity & Age Proof',
        detail: 'Aadhaar Card, Passport, Voter ID, or Driving License.',
        mandatory: true,
      },
      {
        id: 'kyc-addr',
        label: 'Current & Permanent Address Proof',
        detail: 'Utility bill (Electricity/Gas/Water), Passport, Aadhaar, or registered Rent Agreement.',
        mandatory: true,
      },
      {
        id: 'kyc-form',
        label: 'Signed Loan Application + Photographs + Fee Cheque',
        detail: 'Completed lender form with passport-size photos and processing fee instrument.',
        mandatory: true,
      },
    ],
  },
  {
    id: 'salaried',
    title: 'Salaried Income Proof',
    subtitle: 'For private, PSU, MNC & government employees',
    appliesTo: 'Salaried Individuals',
    items: [
      {
        id: 'sal-slips',
        label: 'Last 3 to 6 Months Salary Slips',
        detail: 'Showing gross pay, basic, HRA, PF, and net take-home.',
        mandatory: true,
      },
      {
        id: 'sal-bank',
        label: '6 Months Salary Account Bank Statements',
        detail: 'Reflecting regular salary credits & existing EMI obligations.',
        mandatory: true,
      },
      {
        id: 'sal-form16',
        label: 'Form 16 (Part A & B) & Last 2 Years ITR',
        detail: '26AS / AIS & Form 16 verifying declared annual income.',
        mandatory: true,
      },
      {
        id: 'sal-emp',
        label: 'Appointment / Increment Letter (if tenure < 1 yr)',
        detail: 'Required if borrower switched employers recently.',
        mandatory: false,
      },
    ],
  },
  {
    id: 'self_employed',
    title: 'Self-Employed / Business & NRI',
    subtitle: 'For SEP (Doctors/CA/Architects), SENP & NRI borrowers',
    appliesTo: 'Self-Employed / NRI',
    items: [
      {
        id: 'se-itr',
        label: 'Last 2–3 Years ITR with Income Computation',
        detail: 'Filed acknowledgment & CA-certified computation sheets.',
        mandatory: true,
      },
      {
        id: 'se-bs',
        label: 'CA-Audited Balance Sheet & P&L (2–3 Years)',
        detail: 'Audited financial statements if turnover exceeds statutory audit limit.',
        mandatory: true,
      },
      {
        id: 'se-reg',
        label: 'Business Existence & Qualification Proof',
        detail: 'GST certificate, Shop & Establishment license, Partnership Deed, COI, or Medical/CA degree.',
        mandatory: true,
      },
      {
        id: 'se-bank',
        label: '6–12 Months Business Current & Personal Savings Statements',
        detail: 'NRI applicants also provide Passport, Visa/Work Permit, Overseas Employment Contract & NRE/NRO statements.',
        mandatory: true,
      },
    ],
  },
  {
    id: 'property',
    title: 'Property, Legal & Title Chain',
    subtitle: 'Evaluated by bank legal advocate & technical valuer',
    appliesTo: 'Under-Construction & Resale Flats',
    items: [
      {
        id: 'prop-ats',
        label: 'Agreement to Sale / Allotment Letter / Cost Sheet',
        detail: 'Signed builder cost sheet & registered Agreement to Sale or Builder-Buyer Agreement.',
        mandatory: true,
      },
      {
        id: 'prop-chain',
        label: 'Complete Title Deed Chain (13–30 Years) & EC',
        detail: 'Prior registered sale deeds, Mother Deed, and latest Encumbrance Certificate (EC).',
        mandatory: true,
      },
      {
        id: 'prop-plan',
        label: 'Approved Building Plan, RERA Registration & OC/CC',
        detail: 'GHMC/HMDA/Municipal sanctioned layout, Commencement Certificate, or Occupancy Certificate.',
        mandatory: true,
      },
      {
        id: 'prop-receipts',
        label: 'Own Contribution Payment Receipts & NOC',
        detail: 'Developer receipts for token/down-payment paid + Builder/Society NOC + updated property tax receipts.',
        mandatory: true,
      },
    ],
  },
];
