'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';
import {
  ExpenseItem,
  PayableItem,
  LoanItem,
  PeerReceivableItem,
  BorrowerLoan,
  AssetHolding,
  NotificationItem,
  LedgerType,
  UserProfile,
  LoanAdvance,
  LoanRepayment,
  LoanDocument,
  NoteItem,
  MergeAuditEntry,
  LoanModalPrefill,
} from '@/lib/types';
import {
  INITIAL_EXPENSES,
  INITIAL_PAYABLES,
  INITIAL_BORROWERS,
  INITIAL_ASSETS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PEER_RECEIVABLES,
  INITIAL_NOTES,
  INITIAL_USER,
} from '@/lib/mock-data';
import { toLocalIsoDate, getOffsetLocalIsoDate, formatDateKeyHeading } from '@/lib/date-utils';

type DbRow = Record<string, unknown>;
const asStr = (val: unknown, fallback = ''): string => (typeof val === 'string' ? val : val == null ? fallback : String(val));
const asOptStr = (val: unknown): string | undefined => (typeof val === 'string' && val.length > 0 ? val : undefined);
const asNum = (val: unknown, fallback = 0): number => {
  const n = typeof val === 'number' ? val : parseFloat(String(val ?? ''));
  return Number.isFinite(n) ? n : fallback;
};
const makeBorrowerCode = (): string => `LN-${Math.floor(10000 + Math.random() * 90000)}`;
const makeAdvanceCode = (): string => `ADV-${Math.floor(1000 + Math.random() * 9000)}`;

export interface ModalInitialData {
  title?: string;
  amount?: string;
  category?: string;
  source?: 'quick-add' | 'header';
  loanPrefill?: LoanModalPrefill;
}

export interface DayLedgerComputation {
  dateKey: string;
  dateLabel: string;
  formattedDate: string;
  inflow: number;
  inflowDelta: number;
  inflowPercent: number;
  yesterdayInflow: number;
  inflowNote: string;
  outflow: number;
  outflowDelta: number;
  outflowPercent: number;
  yesterdayOutflow: number;
  targetCeiling: number;
  netVelocity: number;
}

interface FinanceContextType {
  // Collections
  expenses: ExpenseItem[];
  payables: PayableItem[];
  loans: LoanItem[];
  borrowers: BorrowerLoan[];
  allBorrowers: BorrowerLoan[];
  mergeAuditLogs: MergeAuditEntry[];
  assets: AssetHolding[];
  peerReceivables: PeerReceivableItem[];
  notifications: NotificationItem[];
  notes: NoteItem[];
  userProfile: UserProfile;
  unreadNotificationsCount: number;
  isDemoSession: boolean;
  isHydrating: boolean;
  signOut: () => Promise<void>;

  // Active navigation
  activeTab: string;
  setActiveTab: (tab: string) => void;

  // Interactive Product Tour
  activeTourId: string | null;
  tourLang: 'en' | 'te';
  voiceEnabled: boolean;
  completedTours: Record<string, boolean>;
  startTour: (tourId: string) => void;
  stopTour: () => void;
  setTourLang: (lang: 'en' | 'te') => void;
  toggleVoiceEnabled: () => void;
  markTourCompleted: (tourId: string) => void;

  // Privacy Mode
  privacyMode: boolean;
  setPrivacyMode: (val: boolean) => void;
  togglePrivacyMode: () => void;
  requestRevealPrivacy: () => void;
  isPrivacyModalOpen: boolean;
  openPrivacyModal: () => void;
  closePrivacyModal: () => void;
  privacyPin: string;
  setPrivacyPin: (pin: string) => void;
  verifyPrivacyPin: (pin: string) => Promise<boolean>;
  verifyAccountPassword: (password: string) => Promise<boolean>;

  // Transaction Modal
  isModalOpen: boolean;
  modalType: LedgerType;
  modalInitialData: ModalInitialData | null;
  openModal: (type?: LedgerType, initialData?: ModalInitialData) => void;
  closeModal: () => void;

  // Global Dialogs
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  isSearchModalOpen: boolean;
  openSearchModal: () => void;
  closeSearchModal: () => void;
  isNotificationsDrawerOpen: boolean;
  openNotificationsDrawer: () => void;
  closeNotificationsDrawer: () => void;

  // Layout
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;

  // CRUD Operations: Expenses
  addExpense: (expense: Omit<ExpenseItem, 'id'> & { id?: string }) => void;
  updateExpense: (id: string, updates: Partial<ExpenseItem>) => void;
  deleteExpense: (id: string) => void;
  importExpenses: (items: ExpenseItem[]) => void;

  // CRUD Operations: Payables
  addPayable: (payable: Omit<PayableItem, 'id' | 'status'> & { id?: string }) => void;
  updatePayable: (id: string, updates: Partial<PayableItem>) => void;
  settlePayable: (id: string) => void;
  recordPayout: (id: string) => void;
  deletePayable: (id: string) => void;

  // CRUD Operations: Loans & Borrowers
  addLoan: (loan: Omit<LoanItem, 'id' | 'status'> & { id?: string }) => void;
  addBorrower: (borrower: Omit<BorrowerLoan, 'id'> & { id?: string }) => void;
  recordLoanRepayment: (
    borrowerId: string,
    amount: number,
    method?: string,
    options?: { mode?: 'all' | 'oldest' | 'partial'; totalCombinedDue?: number; advanceId?: string }
  ) => void;
  addLoanAdvance: (borrowerId: string, advance: Omit<LoanAdvance, 'id'>) => void;
  addAdvanceToBorrower: (
    borrowerId: string,
    loanInput: {
      principalAmount: number;
      interestRate: number;
      interestRatePeriod: '/ month' | '/ year' | 'flat rate';
      tenureMonths: number;
      totalReceivable: number;
      nextDueAmount: number;
      nextDueDate: string;
      paymentMode: string;
      contractType?: string;
      noteText?: string;
    }
  ) => void;
  mergeBorrowers: (primaryId: string, secondaryId: string) => void;
  unmergeBorrower: (primaryId: string, secondaryId: string) => void;
  addLoanDocument: (borrowerId: string, document: Omit<LoanDocument, 'id'>) => void;
  updateBorrowerProfile: (borrowerId: string, updates: Partial<BorrowerLoan>) => void;
  toggleBorrowerPaid: (borrowerId: string) => void;

  // CRUD Operations: Assets & Holdings
  addAsset: (asset: Omit<AssetHolding, 'id'> & { id?: string }) => void;
  updateAsset: (id: string, updates: Partial<AssetHolding>) => void;
  updateAssetValuation: (id: string, newValuation: number) => void;
  deleteAsset: (id: string) => void;

  // CRUD Operations: Peer Receivables
  addPeerReceivable: (receivable: Omit<PeerReceivableItem, 'id' | 'status'>) => void;
  updatePeerReceivable: (id: string, updates: Partial<PeerReceivableItem>) => void;
  markReceivableReceived: (id: string) => void;
  settlePeerReceivables: (
    ids: string[],
    options?: { mode?: 'all' | 'oldest' | 'partial'; paidAmount?: number; method?: string }
  ) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;

  // Notes & Memos
  addNote: (input: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateNote: (id: string, updates: Partial<NoteItem>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  notesPreFilter: { category?: 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts'; entityName?: string } | null;
  setNotesPreFilter: (filter: { category?: 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts'; entityName?: string } | null) => void;
  openNotesForEntity: (entityName: string, category?: 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts') => void;

  // Dynamic Day Ledger Computation
  computeDayLedger: (dateKey: string) => DayLedgerComputation;

  // Global actions
  clearAllData: () => void;
  resetDefaultData: () => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  // Primary Entity Collections with Initial Seeding
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [payables, setPayables] = useState<PayableItem[]>([]);
  const [allBorrowers, setBorrowers] = useState<BorrowerLoan[]>([]);
  const borrowers = useMemo(() => allBorrowers.filter((b) => !b.mergedIntoBorrowerId), [allBorrowers]);
  const [mergeAuditLogs, setMergeAuditLogs] = useState<MergeAuditEntry[]>([]);
  const [assets, setAssets] = useState<AssetHolding[]>([]);
  const [peerReceivables, setPeerReceivables] = useState<PeerReceivableItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [notesPreFilter, setNotesPreFilter] = useState<{
    category?: 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts';
    entityName?: string;
  } | null>(null);
  const openNotesForEntity = (
    entityName: string,
    category: 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts' = 'all'
  ) => {
    setNotesPreFilter({ entityName, category });
    setActiveTab('notes');
  };
  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: 'Executive Client',
    email: '',
    tier: 'Private Tier',
    code: '#0001',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&h=256&q=80',
  });

  // Backward-compatible `loans` state derived from borrowers
  const loans: LoanItem[] = useMemo(() => {
    return borrowers.map((b) => ({
      id: b.id,
      borrowerName: b.name,
      initials: b.initials,
      note: `${b.contractType || 'Promissory Note'} • ${b.interestRate}%`,
      principalAmount: b.principalAmount,
      interestRateAnnual: b.interestRate,
      monthlyInterest: Math.round((b.principalAmount * (b.interestRate / 100)) / (b.tenureMonths || 12)),
      status: b.status === 'paid' ? 'repaid' : 'active',
    }));
  }, [borrowers]);

  // User-scoped persistent storage prefix ref (ensures data is never overwritten or lost on refresh)
  const storagePrefixRef = useRef<string>('wt_guest_');
  const authUserIdRef = useRef<string | null>(null);
  const notifChannelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const settledPayableIdsRef = useRef<Set<string>>(new Set());

  // Security & Privacy State (locked by default; tab-scoped sessionStorage preserves unlock across F5 refresh)
  const [privacyMode, setPrivacyModeState] = useState<boolean>(true);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [privacyPin, setPrivacyPinState] = useState<string>('');

  const setPrivacyMode = useCallback((locked: boolean) => {
    setPrivacyModeState(locked);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const key = `${storagePrefixRef.current}privacy_unlocked`;
        if (!locked) {
          window.sessionStorage.setItem(key, 'true');
        } else {
          window.sessionStorage.removeItem(key);
        }
      }
    } catch {}
  }, [setPrivacyModeState]);

  const newUuid = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  // Modals & Drawers
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalType, setModalType] = useState<LedgerType>('expense');
  const [modalInitialData, setModalInitialData] = useState<ModalInitialData | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);
  const [isNotificationsDrawerOpen, setIsNotificationsDrawerOpen] = useState<boolean>(false);
  const [isDemoSessionState, setIsDemoSessionState] = useState<boolean>(false);

  // Layout & Navigation State
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [activeTab, setActiveTabState] = useState<string>('overview');
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const [tourLang, setTourLang] = useState<'en' | 'te'>('en');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [completedTours, setCompletedTours] = useState<Record<string, boolean>>({});

  const startTour = (tourId: string) => {
    setActiveTourId(tourId);
  };

  const stopTour = () => {
    setActiveTourId(null);
  };

  const toggleVoiceEnabled = () => {
    setVoiceEnabled((prev) => !prev);
  };

  const markTourCompleted = (tourId: string) => {
    setCompletedTours((prev) => ({ ...prev, [tourId]: true }));
  };

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auto-collapse sidebar on smaller screens & persist user toggle
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1100) {
        setIsCollapsed(true);
      } else {
        const saved = localStorage.getItem('wt_sidebar_collapsed');
        if (saved !== null) {
          setIsCollapsed(saved === 'true');
        } else {
          setIsCollapsed(false);
        }
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('wt_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Rehydrate collections & check authenticated user on client mount
  useEffect(() => {
    const isDemoSession = typeof document !== 'undefined' && document.cookie.includes('sovereign_demo_session=true');

    // If password recovery token is detected in URL hash, bypass dashboard initialization
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      const id = setTimeout(() => setIsHydrating(false), 0);
      return () => clearTimeout(id);
    }

    const initUserData = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        const user = data?.user;

        if (user) {
          // Real Authenticated User -> Set their real identity
          const userKeyPrefix = `wt_${user.id}_`;
          storagePrefixRef.current = userKeyPrefix;

          const fullName =
            user.user_metadata?.full_name ||
            user.email?.split('@')[0] ||
            'Executive Client';
          setUserProfile({
            name: fullName,
            email: user.email || '',
            tier: user.user_metadata?.tier_label || 'Private Tier',
            code: `#${user.id.slice(0, 4).toUpperCase()}`,
            avatarUrl:
              user.user_metadata?.avatar_url ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&h=256&q=80',
          });

          // Rehydrate custom user privacy PIN & tab-scoped unlock state
          const userSavedPin = localStorage.getItem(`${userKeyPrefix}privacy_pin`);
          if (userSavedPin) {
            setPrivacyPinState(userSavedPin);
          } else {
            setPrivacyPinState('');
          }
          try {
            if (window.sessionStorage?.getItem(`${userKeyPrefix}privacy_unlocked`) === 'true') {
              setPrivacyModeState(false);
            }
          } catch {}

          // Check user-scoped storage key with seamless fallback
          const loadUserScoped = <T,>(keySuffix: string, setter: (val: T) => void, fallback: T) => {
            try {
              const raw = localStorage.getItem(userKeyPrefix + keySuffix);
              if (raw !== null) {
                setter(JSON.parse(raw));
                return;
              }
            } catch {}
            // Never import legacy unscoped wt_* keys into an authenticated user's state.
            setter(fallback);
          };

          loadUserScoped<ExpenseItem[]>('expenses', setExpenses, []);
          loadUserScoped<PayableItem[]>('payables', setPayables, []);
          loadUserScoped<BorrowerLoan[]>('borrowers', setBorrowers, []);
          loadUserScoped<AssetHolding[]>('assets', setAssets, []);
          loadUserScoped<PeerReceivableItem[]>('peer_receivables', setPeerReceivables, []);
          loadUserScoped<NotificationItem[]>('notifications', setNotifications, []);
          loadUserScoped<NoteItem[]>('notes', setNotes, []);

          // Full Supabase DB sync across all SaaS tables for authenticated user
          authUserIdRef.current = user.id;
          try {
            const [expRes, payRes, borRes, assetRes, prRes, profRes, notesRes] = await Promise.all([
              supabase.from('expenses').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
              supabase.from('payables').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
              supabase.from('borrowers').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
              supabase.from('assets').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
              supabase.from('peer_receivables').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
              supabase.from('profiles').select('privacy_pin').eq('id', user.id).maybeSingle(),
              supabase.from('notes').select('*').eq('user_id', user.id).order('is_pinned', { ascending: false }).order('updated_at', { ascending: false }),
            ]);

            if (!profRes.error && profRes.data?.privacy_pin) {
              setPrivacyPinState(profRes.data.privacy_pin);
              localStorage.setItem(`${userKeyPrefix}privacy_pin`, profRes.data.privacy_pin);
            }

            if (!expRes.error && expRes.data && expRes.data.length > 0) {
              const mapped: ExpenseItem[] = expRes.data.map((d: DbRow) => ({
                id: asStr(d.id),
                title: asStr(d.title),
                subtitle: asOptStr(d.subtitle),
                category: asStr(d.category),
                categoryColor: asStr(d.category_color, '#d4af37'),
                paidWith: asStr(d.paid_with),
                amount: asNum(d.amount),
                receiptUrl: asOptStr(d.receipt_url),
                tag: asOptStr(d.tag),
                statusBadge: asStr(d.status_badge, 'Verified Receipt'),
                icon: asStr(d.icon, 'receipt_long'),
                dateTime: asStr(d.date_time, 'Today'),
                dateKey: asOptStr(d.date_key),
              }));
              setExpenses(mapped);
              localStorage.setItem(`${userKeyPrefix}expenses`, JSON.stringify(mapped));
            }

            if (!payRes.error && payRes.data && payRes.data.length > 0) {
              const mappedPayables: PayableItem[] = payRes.data.map((d: DbRow) => ({
                id: asStr(d.id),
                creditorName: asStr(d.creditor_name),
                invoiceNote: asStr(d.invoice_note),
                amount: asNum(d.amount),
                dueDate: asStr(d.due_date),
                urgencyBadge: asOptStr(d.urgency_badge),
                category: asOptStr(d.category),
                beneficiarySub: asOptStr(d.beneficiary_sub),
                fullDueDate: asOptStr(d.full_due_date),
                dueDateUrgency: asOptStr(d.due_date_urgency),
                disbursementRoute: asOptStr(d.disbursement_route),
                statusLabel: asOptStr(d.status_label),
                actionLabel: asOptStr(d.action_label),
                status: d.status === 'paid' ? 'paid' : 'pending',
                settledAt: asOptStr(d.settled_at),
              }));
              setPayables(mappedPayables);
              localStorage.setItem(`${userKeyPrefix}payables`, JSON.stringify(mappedPayables));
            }

            if (!borRes.error && borRes.data && borRes.data.length > 0) {
              const borrowerIds = borRes.data.map((b: DbRow) => asStr(b.id));
              const [advRes, repRes, docRes, auditRes] = await Promise.all([
                supabase.from('loan_advances').select('*').in('borrower_id', borrowerIds).order('created_at', { ascending: false }),
                supabase.from('loan_repayments').select('*').in('borrower_id', borrowerIds).order('created_at', { ascending: false }),
                supabase.from('loan_documents').select('*').in('borrower_id', borrowerIds).order('created_at', { ascending: false }),
                supabase.from('borrower_merge_audit').select('*').order('created_at', { ascending: false }),
              ]);
              const advMap = new Map<string, LoanAdvance[]>();
              (advRes.data || []).forEach((a: DbRow) => {
                const bid = asStr(a.borrower_id);
                const list = advMap.get(bid) || [];
                list.push({
                  id: asStr(a.id),
                  advanceId: asStr(a.advance_code),
                  agent: asStr(a.agent),
                  issueDate: asStr(a.issue_date),
                  issueAmount: asNum(a.issue_amount),
                  outstandingTotal: asNum(a.outstanding_total),
                  total: asNum(a.total),
                  originBorrowerId: asOptStr(a.origin_borrower_id),
                });
                advMap.set(bid, list);
              });
              if (!auditRes.error && auditRes.data) {
                const mappedAudit: MergeAuditEntry[] = auditRes.data.map((au: DbRow) => ({
                  id: asStr(au.id),
                  action: (asStr(au.action) as MergeAuditEntry['action']) || 'MERGE',
                  primaryBorrowerId: asStr(au.primary_borrower_id),
                  primaryName: asStr(au.primary_name),
                  secondaryBorrowerId: asStr(au.secondary_borrower_id),
                  secondaryName: asStr(au.secondary_name),
                  advanceCodes: Array.isArray(au.advance_codes) ? (au.advance_codes as string[]) : [],
                  amountMoved: asNum(au.amount_moved),
                  beforeBalance: asNum(au.before_balance),
                  afterBalance: asNum(au.after_balance),
                  isActiveMerge: Boolean(au.is_active_merge),
                  createdAt: asStr(au.created_at),
                }));
                setMergeAuditLogs(mappedAudit);
                localStorage.setItem(`${userKeyPrefix}merge_audit`, JSON.stringify(mappedAudit));
              }
              const repMap = new Map<string, LoanRepayment[]>();
              (repRes.data || []).forEach((r: DbRow) => {
                const bid = asStr(r.borrower_id);
                const list = repMap.get(bid) || [];
                list.push({
                  id: asStr(r.id),
                  borrowerId: bid,
                  installmentNum: asNum(r.installment_num, 1),
                  dueDate: asStr(r.due_date),
                  amount: asNum(r.amount),
                  paymentDate: asOptStr(r.payment_date),
                  method: asStr(r.method, 'UPI'),
                  referenceId: asOptStr(r.reference_id),
                  status: (asStr(r.status, 'Upcoming') as LoanRepayment['status']),
                });
                repMap.set(bid, list);
              });
              const docMap = new Map<string, LoanDocument[]>();
              (docRes.data || []).forEach((doc: DbRow) => {
                const bid = asStr(doc.borrower_id);
                const list = docMap.get(bid) || [];
                list.push({
                  id: asStr(doc.id),
                  title: asStr(doc.title),
                  type: asStr(doc.type, 'PDF Document'),
                  size: asStr(doc.size, '1.2 MB'),
                  uploadedBy: asStr(doc.uploaded_by, 'User'),
                  uploadDate: asStr(doc.upload_date, 'Today'),
                  iconType: (asStr(doc.icon_type, 'pdf') as LoanDocument['iconType']),
                  fileUrl: asOptStr(doc.file_url),
                });
                docMap.set(bid, list);
              });

              const mappedBorrowers: BorrowerLoan[] = borRes.data.map((d: DbRow) => {
                const bid = asStr(d.id);
                return {
                  id: bid,
                  name: asStr(d.name),
                  initials: asStr(d.initials),
                  avatarBg: asStr(d.avatar_bg, 'bg-[#0f172a]'),
                  avatarText: asStr(d.avatar_text, 'text-[#d4af37]'),
                  badgeNumber: d.badge_number != null ? asNum(d.badge_number) : undefined,
                  contactOrNote: asStr(d.contact_or_note),
                  phone: asOptStr(d.phone),
                  address: asOptStr(d.address),
                  borrowerId: asOptStr(d.borrower_id),
                  principalAmount: asNum(d.principal_amount),
                  paymentMode: asStr(d.payment_mode, 'Bank Transfer'),
                  paymentModeIcon: asStr(d.payment_mode_icon, 'account_balance'),
                  dateGiven: asStr(d.date_given),
                  interestRate: asNum(d.interest_rate),
                  interestRatePeriod: (asStr(d.interest_rate_period, 'flat rate') as BorrowerLoan['interestRatePeriod']),
                  payoutFrequency: asStr(d.payout_frequency, 'Monthly Interest Payout'),
                  tenureMonths: d.tenure_months != null ? asNum(d.tenure_months, 12) : 12,
                  termLabel: asStr(d.term_label, '12-Month Term'),
                  nextDueDate: asStr(d.next_due_date),
                  nextDueAmount: asNum(d.next_due_amount),
                  dueCountdownText: asStr(d.due_countdown_text),
                  dueCountdownType: (asStr(d.due_countdown_type, 'normal') as BorrowerLoan['dueCountdownType']),
                  receivedAmount: asNum(d.received_amount),
                  totalReceivable: asNum(d.total_receivable),
                  progressPercent: d.progress_percent != null ? asNum(d.progress_percent) : 0,
                  status: (asStr(d.status, 'active') as BorrowerLoan['status']),
                  statusLabel: asStr(d.status_label, 'Active'),
                  contractType: asOptStr(d.contract_type),
                  priorityTag: asOptStr(d.priority_tag),
                  settlementChannel: asOptStr(d.settlement_channel),
                  noteTitle: asOptStr(d.note_title),
                  noteText: asOptStr(d.note_text),
                  attachmentName: asOptStr(d.attachment_name),
                  totalSanctioned: asNum(d.total_sanctioned),
                  outstandingBalance: asNum(d.outstanding_balance),
                  repaymentPacing: asStr(d.repayment_pacing, '0%'),
                  lifetimeCollected: asNum(d.lifetime_collected),
                  advances: advMap.get(bid) || [],
                  repayments: repMap.get(bid) || [],
                  documents: docMap.get(bid) || [],
                  mergedIntoBorrowerId: asOptStr(d.merged_into_borrower_id),
                  mergedAt: asOptStr(d.merged_at),
                };
              });
              setBorrowers(mappedBorrowers);
              localStorage.setItem(`${userKeyPrefix}borrowers`, JSON.stringify(mappedBorrowers));
            }

            if (!assetRes.error && assetRes.data && assetRes.data.length > 0) {
              const mappedAssets: AssetHolding[] = assetRes.data.map((d: DbRow) => ({
                id: asStr(d.id),
                name: asStr(d.name),
                category: asStr(d.category) as AssetHolding['category'],
                institution: asStr(d.institution),
                valuation: asNum(d.valuation),
                annualYieldRate: asNum(d.annual_yield_rate),
                monthlyYield: asNum(d.monthly_yield),
                liquidityTier: (asStr(d.liquidity_tier, 'Instant') as AssetHolding['liquidityTier']),
                accountRef: asStr(d.account_ref),
                lastValuationDate: asStr(d.last_valuation_date),
                notes: asOptStr(d.notes),
              }));
              setAssets(mappedAssets);
              localStorage.setItem(`${userKeyPrefix}assets`, JSON.stringify(mappedAssets));
            }

            if (!prRes.error && prRes.data && prRes.data.length > 0) {
              const mappedPr: PeerReceivableItem[] = prRes.data.map((d: DbRow) => ({
                id: asStr(d.id),
                friendName: asStr(d.friend_name),
                amount: asNum(d.amount),
                dateGiven: asStr(d.date_given),
                dateKey: asOptStr(d.date_key),
                paymentMethod: asStr(d.payment_method, 'HDFC Bank UPI'),
                note: asOptStr(d.note),
                status: d.status === 'received' ? 'received' : 'pending',
                settledDate: asOptStr(d.settled_date),
              }));
              setPeerReceivables(mappedPr);
              localStorage.setItem(`${userKeyPrefix}peer_receivables`, JSON.stringify(mappedPr));
            }

            if (!notesRes.error && notesRes.data) {
              const mappedNotes: NoteItem[] = notesRes.data.map((d: DbRow) => ({
                id: asStr(d.id),
                title: asStr(d.title),
                content: asStr(d.content),
                category: (asStr(d.category, 'general') as NoteItem['category']),
                isPinned: Boolean(d.is_pinned),
                isAlertOn: Boolean(d.is_alert_on),
                isArchived: Boolean(d.is_archived),
                dueDate: asOptStr(d.due_date),
                linkedEntityType: asOptStr(d.linked_entity_type) as NoteItem['linkedEntityType'],
                linkedEntityId: asOptStr(d.linked_entity_id),
                linkedEntityLabel: asOptStr(d.linked_entity_label),
                createdAt: asStr(d.created_at),
                updatedAt: asStr(d.updated_at),
              }));
              setNotes(mappedNotes);
              localStorage.setItem(`${userKeyPrefix}notes`, JSON.stringify(mappedNotes));
            }
          } catch {}

          // Sync notifications from Supabase & subscribe to Realtime updates
          const mapDbNotif = (d: DbRow): NotificationItem => ({
            id: asStr(d.id),
            title: asStr(d.title),
            description: asStr(d.description),
            type: (asStr(d.type, 'due_alert') as NotificationItem['type']),
            severity: (asStr(d.severity, 'info') as NotificationItem['severity']),
            timestamp: d.created_at
              ? new Date(asStr(d.created_at)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : 'Just now',
            read: Boolean(d.read),
            actionTab: asOptStr(d.action_tab),
          });

          try {
            const { data: dbNotifs, error: notifErr } = await supabase
              .from('notifications')
              .select('*')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false });
            if (!notifErr && dbNotifs) {
              const mappedNotifs = dbNotifs.map(mapDbNotif);
              setNotifications((prev) => {
                const dbIds = new Set(mappedNotifs.map((n) => n.id));
                const localAuto = prev.filter((n) => n.id.startsWith('auto-') && !dbIds.has(n.id));
                const combined = [...mappedNotifs, ...localAuto];
                localStorage.setItem(`${userKeyPrefix}notifications`, JSON.stringify(combined));
                return combined;
              });
            }
          } catch {}

          try {
            if (notifChannelRef.current) {
              supabase.removeChannel(notifChannelRef.current);
            }
            notifChannelRef.current = supabase
              .channel(`notifications-realtime-${user.id}`)
              .on(
                'postgres_changes',
                {
                  event: '*',
                  schema: 'public',
                  table: 'notifications',
                  filter: `user_id=eq.${user.id}`,
                },
                (payload) => {
                  setNotifications((prev) => {
                    let next = prev;
                    if (payload.eventType === 'INSERT' && payload.new) {
                      const incoming = mapDbNotif(payload.new);
                      if (!prev.some((n) => n.id === incoming.id)) {
                        next = [incoming, ...prev];
                      }
                    } else if (payload.eventType === 'UPDATE' && payload.new) {
                      const updated = mapDbNotif(payload.new);
                      next = prev.map((n) => (n.id === updated.id ? { ...n, ...updated } : n));
                    } else if (payload.eventType === 'DELETE' && payload.old) {
                      const oldId = asStr((payload.old as DbRow).id);
                      next = prev.filter((n) => n.id !== oldId);
                    }
                    localStorage.setItem(`${userKeyPrefix}notifications`, JSON.stringify(next));
                    return next;
                  });
                }
              )
              .subscribe();
          } catch {}

          return;
        }
      } catch {}

      // If demo mode preview was chosen:
      if (isDemoSession) {
        setIsDemoSessionState(true);
        storagePrefixRef.current = 'wt_demo_';
        const savedDemoPin = localStorage.getItem('wt_demo_privacy_pin');
        if (savedDemoPin) {
          setPrivacyPinState(savedDemoPin);
        } else {
          setPrivacyPinState('');
        }
        try {
          if (window.sessionStorage?.getItem('wt_demo_privacy_unlocked') === 'true') {
            setPrivacyModeState(false);
          }
        } catch {}

        // Auto-refresh seeded demo dates when local calendar day changes (Demo Mode only)
        const todayIso = toLocalIsoDate();
        try {
          const lastSeedDate = localStorage.getItem('wt_demo_seed_date');
          if (lastSeedDate && lastSeedDate !== todayIso) {
            localStorage.removeItem('wt_demo_expenses');
            localStorage.removeItem('wt_demo_payables');
            localStorage.removeItem('wt_demo_borrowers');
            localStorage.removeItem('wt_demo_peer_receivables');
            localStorage.removeItem('wt_demo_notifications');
          }
          localStorage.setItem('wt_demo_seed_date', todayIso);
        } catch {}

        const loadDemo = <T,>(keySuffix: string, setter: (val: T) => void, fallback: T) => {
          try {
            const raw = localStorage.getItem(`wt_demo_${keySuffix}`);
            if (raw !== null) {
              setter(JSON.parse(raw));
              return;
            }
          } catch {}
          setter(fallback);
        };

        loadDemo<ExpenseItem[]>('expenses', setExpenses, INITIAL_EXPENSES);
        loadDemo<PayableItem[]>('payables', setPayables, INITIAL_PAYABLES);
        loadDemo<BorrowerLoan[]>('borrowers', setBorrowers, INITIAL_BORROWERS);
        loadDemo<AssetHolding[]>('assets', setAssets, INITIAL_ASSETS);
        loadDemo<PeerReceivableItem[]>('peer_receivables', setPeerReceivables, INITIAL_PEER_RECEIVABLES);
        loadDemo<NotificationItem[]>('notifications', setNotifications, INITIAL_NOTIFICATIONS);
        loadDemo<NoteItem[]>('notes', setNotes, INITIAL_NOTES);
        loadDemo<MergeAuditEntry[]>('merge_audit', setMergeAuditLogs, []);
        setUserProfile(INITIAL_USER);
        return;
      }

      // Default: clean empty isolated guest state (never read/write unscoped wt_* keys)
      storagePrefixRef.current = 'wt_guest_';
      const savedPin = localStorage.getItem('wt_guest_privacy_pin');
      if (savedPin) setPrivacyPinState(savedPin);

      const loadGuestLocal = <T,>(key: string, setter: (val: T) => void, fallback: T) => {
        try {
          const raw = localStorage.getItem(key);
          if (raw !== null) {
            setter(JSON.parse(raw));
            return;
          }
        } catch {}
        setter(fallback);
      };

      loadGuestLocal<ExpenseItem[]>('wt_guest_expenses', setExpenses, []);
      loadGuestLocal<PayableItem[]>('wt_guest_payables', setPayables, []);
      loadGuestLocal<BorrowerLoan[]>('wt_guest_borrowers', setBorrowers, []);
      loadGuestLocal<AssetHolding[]>('wt_guest_assets', setAssets, []);
      loadGuestLocal<PeerReceivableItem[]>('wt_guest_peer_receivables', setPeerReceivables, []);
      loadGuestLocal<NotificationItem[]>('wt_guest_notifications', setNotifications, []);
      loadGuestLocal<NoteItem[]>('wt_guest_notes', setNotes, []);
    };

    initUserData().finally(() => setIsHydrating(false));
  }, []);

  // Global Ctrl+K / Cmd+K search listener
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Save changes strictly to user- or demo-scoped localStorage (never unscoped wt_*)
  const saveLocal = (key: string, data: unknown) => {
    try {
      const cleanKey = key.startsWith('wt_') ? key.replace(/^wt_/, '') : key;
      const prefix = storagePrefixRef.current;
      if (!prefix) return;
      const scopedKey = `${prefix}${cleanKey}`;
      localStorage.setItem(scopedKey, JSON.stringify(data));
    } catch {}
  };

  // Privacy Credential Helpers: User's Account Password by default, or Custom PIN (salted SHA-256 hash in DB)
  const hashPrivacyPin = async (pin: string, salt: string): Promise<string> => {
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const data = new TextEncoder().encode(`${salt}:${pin}`);
        const buf = await crypto.subtle.digest('SHA-256', data);
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        return `sha256:${hex}`;
      }
    } catch {}
    return pin;
  };

  const setPrivacyPin = (newPin: string) => {
    const cleanPin = newPin.trim();
    const isDemo = typeof document !== 'undefined' && (document.cookie.includes('sovereign_demo_session=true') || isDemoSessionState);
    if (isDemo) {
      setPrivacyPinState(cleanPin);
      try {
        localStorage.setItem('wt_demo_privacy_pin', cleanPin);
      } catch {}
      return;
    }

    const userId = authUserIdRef.current;
    const pinKey = `${storagePrefixRef.current}privacy_pin`;
    if (!userId) {
      setPrivacyPinState(cleanPin);
      try {
        localStorage.setItem(pinKey, cleanPin);
      } catch {}
      return;
    }

    hashPrivacyPin(cleanPin, userId).then((hashed) => {
      setPrivacyPinState(hashed);
      try {
        localStorage.setItem(pinKey, hashed);
      } catch {}
      try {
        createClient()
          .from('profiles')
          .upsert({
            id: userId,
            privacy_pin: hashed,
            updated_at: new Date().toISOString(),
          })
          .then(() => {});
      } catch {}
    });
  };

  const verifyPrivacyPin = async (inputPin: string): Promise<boolean> => {
    const trimmed = inputPin.trim();
    if (!trimmed) return false;

    const isDemo = typeof document !== 'undefined' && (document.cookie.includes('sovereign_demo_session=true') || isDemoSessionState);

    // Demo Mode Session
    if (isDemo) {
      // 1. If user configured a custom PIN, verify against it
      if (privacyPin && trimmed === privacyPin) {
        return true;
      }
      // 2. Default PIN '12345' (or fallback 'demo') ALWAYS works
      if (trimmed === '12345' || trimmed.toLowerCase() === 'demo') {
        return true;
      }
      return false;
    }

    // Real Authenticated Account
    // 1. If user configured a custom PIN, verify against stored hash (or legacy plain value)
    if (privacyPin) {
      if (privacyPin.startsWith('sha256:') && authUserIdRef.current) {
        const hashedInput = await hashPrivacyPin(trimmed, authUserIdRef.current);
        if (hashedInput === privacyPin) return true;
      } else if (trimmed === privacyPin) {
        return true;
      }
    }

    // 2. Default: Verify against the user's real account password via Supabase Auth
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const userEmail = user?.email || userProfile.email;
      if (userEmail) {
        const { error } = await supabase.auth.signInWithPassword({
          email: userEmail,
          password: trimmed,
        });
        if (!error) {
          return true;
        }
      }
    } catch {}

    return false;
  };

  const verifyAccountPassword = async (accountPassword: string): Promise<boolean> => {
    const trimmed = accountPassword.trim();
    if (!trimmed) return false;

    const isDemo = typeof document !== 'undefined' && (document.cookie.includes('sovereign_demo_session=true') || isDemoSessionState);
    if (isDemo) {
      // Demo mode: authorize with default '12345' or 'demo', OR current custom PIN
      if (trimmed === '12345' || trimmed.toLowerCase() === 'demo') {
        return true;
      }
      if (privacyPin && trimmed === privacyPin) {
        return true;
      }
      return false;
    }

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const userEmail = user?.email || userProfile.email;
      if (userEmail) {
        const { error } = await supabase.auth.signInWithPassword({
          email: userEmail,
          password: trimmed,
        });
        if (!error) {
          return true;
        }
      }
    } catch {}

    return false;
  };

  const openPrivacyModal = () => setIsPrivacyModalOpen(true);
  const closePrivacyModal = () => setIsPrivacyModalOpen(false);

  const requestRevealPrivacy = () => {
    if (privacyMode) {
      setIsPrivacyModalOpen(true);
    } else {
      setPrivacyMode(true);
    }
  };

  const togglePrivacyMode = () => {
    requestRevealPrivacy();
  };

  // Modal Control
  const openModal = (type: LedgerType = 'expense', initialData?: ModalInitialData) => {
    setModalType(type);
    setModalInitialData(initialData || null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setModalInitialData(null);
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const openSearchModal = () => setIsSearchModalOpen(true);
  const closeSearchModal = () => setIsSearchModalOpen(false);

  const openNotificationsDrawer = () => setIsNotificationsDrawerOpen(true);
  const closeNotificationsDrawer = () => setIsNotificationsDrawerOpen(false);

  // ---------------------------------------------------------------------------
  // CRUD Operations: Expenses
  // ---------------------------------------------------------------------------
  const addExpense = (item: Omit<ExpenseItem, 'id'> & { id?: string }) => {
    const today = new Date();
    const dateKey = item.dateKey || toLocalIsoDate(today);
    const dateGroup = item.dateGroup || today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    const newExpense: ExpenseItem = {
      ...item,
      id: item.id || newUuid(),
      dateTime: item.dateTime || 'Today, Just now',
      dateKey,
      tag: item.tag || `#${item.category.split(' ')[0]}`,
      statusBadge: item.statusBadge || 'Verified Receipt',
      icon: item.icon || 'receipt_long',
      dateGroup,
    };
    setExpenses((prev) => {
      const updated = [newExpense, ...prev];
      saveLocal('wt_expenses', updated);
      return updated;
    });

    // Background sync to Supabase
    const userId = authUserIdRef.current;
    if (!isDemoSessionState && userId) {
      try {
        createClient()
          .from('expenses')
          .insert({
            id: newExpense.id,
            user_id: userId,
            title: newExpense.title,
            subtitle: newExpense.subtitle || null,
            category: newExpense.category,
            category_color: newExpense.categoryColor || '#d4af37',
            paid_with: newExpense.paidWith,
            amount: newExpense.amount,
            receipt_url: newExpense.receiptUrl || null,
            tag: newExpense.tag || null,
            status_badge: newExpense.statusBadge || 'Verified Receipt',
            icon: newExpense.icon || 'receipt_long',
            date_time: newExpense.dateTime,
            date_key: newExpense.dateKey,
          })
          .then(() => {});
      } catch {}
    }
  };

  const updateExpense = (id: string, updates: Partial<ExpenseItem>) => {
    setExpenses((prev) => {
      const updated = prev.map((e) => (e.id === id ? { ...e, ...updates } : e));
      saveLocal('wt_expenses', updated);
      return updated;
    });

    if (!isDemoSessionState && authUserIdRef.current && isUuid(id)) {
      try {
        const supabase = createClient();
        const payload: DbRow = {};
        if (updates.title !== undefined) payload.title = updates.title;
        if (updates.subtitle !== undefined) payload.subtitle = updates.subtitle;
        if (updates.category !== undefined) payload.category = updates.category;
        if (updates.categoryColor !== undefined) payload.category_color = updates.categoryColor;
        if (updates.paidWith !== undefined) payload.paid_with = updates.paidWith;
        if (updates.amount !== undefined) payload.amount = updates.amount;
        if (updates.receiptUrl !== undefined) payload.receipt_url = updates.receiptUrl;
        if (updates.tag !== undefined) payload.tag = updates.tag;
        if (updates.dateTime !== undefined) payload.date_time = updates.dateTime;
        if (updates.dateKey !== undefined) payload.date_key = updates.dateKey;

        if (Object.keys(payload).length > 0) {
          supabase.from('expenses').update(payload).eq('id', id).then(() => {});
        }
      } catch {}
    }
  };

  const deleteExpense = (id: string) => {
    setExpenses((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      saveLocal('wt_expenses', updated);
      return updated;
    });

    if (!isDemoSessionState && authUserIdRef.current && isUuid(id)) {
      try {
        const supabase = createClient();
        supabase.from('expenses').delete().eq('id', id).then(() => {});
      } catch {}
    }
  };

  const importExpenses = (items: ExpenseItem[]) => {
    const normalizedItems: ExpenseItem[] = items.map((item) => ({
      ...item,
      id: isUuid(item.id) ? item.id : newUuid(),
    }));

    setExpenses((prev) => {
      const updated = [...normalizedItems, ...prev];
      saveLocal('wt_expenses', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (!isDemoSessionState && userId && normalizedItems.length > 0) {
      try {
        const rows = normalizedItems.map((item) => ({
          id: item.id,
          user_id: userId,
          title: item.title,
          subtitle: item.subtitle || null,
          category: item.category,
          category_color: item.categoryColor || '#d4af37',
          paid_with: item.paidWith,
          amount: item.amount,
          receipt_url: item.receiptUrl || null,
          tag: item.tag || null,
          status_badge: item.statusBadge || 'Verified Receipt',
          icon: item.icon || 'receipt_long',
          date_time: item.dateTime,
          date_key: item.dateKey || toLocalIsoDate(),
        }));
        createClient().from('expenses').insert(rows).then(() => {});
      } catch {}
    }
  };

  // ---------------------------------------------------------------------------
  // CRUD Operations: Payables
  // ---------------------------------------------------------------------------
  const addPayable = (item: Omit<PayableItem, 'id' | 'status'> & { id?: string }) => {
    const newPayable: PayableItem = {
      ...item,
      id: item.id || newUuid(),
      status: 'pending',
      statusLabel: item.statusLabel || 'Due Soon',
      actionLabel: item.actionLabel || 'Settle Now',
    };
    setPayables((prev) => {
      const updated = [newPayable, ...prev];
      saveLocal('wt_payables', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (userId) {
      try {
        createClient()
          .from('payables')
          .insert({
            id: newPayable.id,
            user_id: userId,
            creditor_name: newPayable.creditorName,
            invoice_note: newPayable.invoiceNote || null,
            amount: newPayable.amount,
            due_date: newPayable.dueDate,
            urgency_badge: newPayable.urgencyBadge || null,
            category: newPayable.category || 'Vendor Liability',
            beneficiary_sub: newPayable.beneficiarySub || null,
            full_due_date: newPayable.fullDueDate || null,
            due_date_urgency: newPayable.dueDateUrgency || null,
            disbursement_route: newPayable.disbursementRoute || 'Direct Wire (HDFC)',
            status_label: newPayable.statusLabel || 'Due Soon',
            action_label: newPayable.actionLabel || 'Settle Now',
            status: 'pending',
          })
          .then(() => {});
      } catch {}
    }
  };

  const updatePayable = (id: string, updates: Partial<PayableItem>) => {
    setPayables((prev) => {
      const updated = prev.map((p) => (p.id === id ? { ...p, ...updates } : p));
      saveLocal('wt_payables', updated);
      return updated;
    });

    if (authUserIdRef.current && isUuid(id)) {
      try {
        const supabase = createClient();
        const payload: DbRow = {};
        if (updates.creditorName !== undefined) payload.creditor_name = updates.creditorName;
        if (updates.amount !== undefined) payload.amount = updates.amount;
        if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
        if (updates.invoiceNote !== undefined) payload.invoice_note = updates.invoiceNote;
        if (updates.category !== undefined) payload.category = updates.category;
        if (updates.status !== undefined) payload.status = updates.status;
        if (updates.statusLabel !== undefined) payload.status_label = updates.statusLabel;
        if (updates.actionLabel !== undefined) payload.action_label = updates.actionLabel;
        if (updates.settledAt !== undefined) payload.settled_at = updates.settledAt;

        if (Object.keys(payload).length > 0) {
          supabase.from('payables').update(payload).eq('id', id).then(() => {});
        }
      } catch {}
    }
  };

  const settlePayable = (id: string) => {
    const payable = payables.find((p) => p.id === id);
    if (!payable || payable.status === 'paid' || settledPayableIdsRef.current.has(id)) return;
    settledPayableIdsRef.current.add(id);
    const settledIso = new Date().toISOString();

    // 1. Mark payable as settled (functional idempotency guard)
    let didTransition = false;
    setPayables((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target || target.status === 'paid') return prev;
      didTransition = true;
      const updated = prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'paid' as const,
              statusLabel: 'Settled',
              settledAt: settledIso,
            }
          : p
      );
      saveLocal('wt_payables', updated);
      return updated;
    });
    if (!didTransition && payable.status !== 'pending') return;

    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient()
          .from('payables')
          .update({ status: 'paid', status_label: 'Settled', settled_at: settledIso })
          .eq('id', id)
          .then(() => {});
      } catch {}
    }

    // 2. Automatically log an outflow expense so the balance updates everywhere
    const today = new Date();
    addExpense({
      title: `${payable.creditorName} (Settlement)`,
      subtitle: payable.invoiceNote || 'Vendor liability settled',
      category: payable.category || 'Vendor Liability',
      paidWith: payable.disbursementRoute || 'Direct Wire (HDFC)',
      amount: payable.amount,
      dateTime: 'Today, Just now',
      dateKey: toLocalIsoDate(today),
      dateGroup: today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    });

    // 3. Add success notification
    addNotification({
      title: `Invoice Settled: ${payable.creditorName}`,
      description: `Payment of ₹${payable.amount.toLocaleString('en-IN')} successfully disbursed via ${
        payable.disbursementRoute || 'Direct Wire'
      }.`,
      type: 'due_alert',
      severity: 'info',
      actionTab: 'payables',
    });
  };

  const deletePayable = (id: string) => {
    setPayables((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      saveLocal('wt_payables', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient().from('payables').delete().eq('id', id).then(() => {});
      } catch {}
    }
  };

  // ---------------------------------------------------------------------------
  // CRUD Operations: Loans & Borrowers
  // ---------------------------------------------------------------------------
  const addLoan = (loan: Omit<LoanItem, 'id' | 'status'> & { id?: string }) => {
    addBorrower({
      name: loan.borrowerName,
      initials: loan.initials,
      contactOrNote: loan.note,
      principalAmount: loan.principalAmount,
      paymentMode: 'Bank Transfer',
      paymentModeIcon: 'account_balance',
      dateGiven: 'Today',
      interestRate: loan.interestRateAnnual || 18,
      interestRatePeriod: 'flat rate',
      payoutFrequency: 'Monthly Payout',
      tenureMonths: 12,
      termLabel: '12-Month Term',
      nextDueDate: 'Next Month',
      nextDueAmount: Math.round((loan.principalAmount * ((loan.interestRateAnnual || 18) / 100)) / 12),
      dueCountdownText: '30 Days Remaining',
      dueCountdownType: 'normal',
      receivedAmount: 0,
      totalReceivable: loan.principalAmount * (1 + (loan.interestRateAnnual || 18) / 100),
      progressPercent: 0,
      status: 'active',
      statusLabel: 'Active & Paying',
    });
  };

  const addBorrower = (item: Omit<BorrowerLoan, 'id'> & { id?: string }) => {
    const words = item.name.trim().split(' ');
    const initials =
      item.initials ||
      (words.length > 1 ? `${words[0][0]}${words[1][0]}`.toUpperCase() : words[0].slice(0, 2).toUpperCase());

    const newBorrower: BorrowerLoan = {
      ...item,
      id: item.id || newUuid(),
      initials,
      avatarBg: item.avatarBg || 'bg-[#0f172a]',
      avatarText: item.avatarText || 'text-[#d4af37]',
      status: item.status || 'active',
      statusLabel: item.statusLabel || 'Active',
      borrowerId: item.borrowerId || makeBorrowerCode(),
      receivedAmount: item.receivedAmount ?? 0,
      totalReceivable: item.totalReceivable ?? item.principalAmount * (1 + (item.interestRate ?? 0) / 100),
      progressPercent: item.progressPercent ?? 0,
      totalSanctioned: item.totalSanctioned ?? item.principalAmount,
      outstandingBalance:
        item.outstandingBalance ??
        item.totalReceivable ??
        item.principalAmount * (1 + (item.interestRate ?? 0) / 100),
      repaymentPacing: item.repaymentPacing || '0.0%',
      lifetimeCollected: item.lifetimeCollected ?? 0,
      advances: item.advances || [
        {
          id: newUuid(),
          advanceId: makeAdvanceCode(),
          agent: item.paymentMode || 'Direct Transfer',
          issueDate: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
          issueAmount: item.principalAmount,
          outstandingTotal: item.outstandingBalance ?? item.totalReceivable ?? item.principalAmount,
          total: item.totalReceivable ?? item.principalAmount,
          tenureMonths: item.tenureMonths,
          nextDueDate: item.nextDueDate,
        },
      ],
      repayments: item.repayments || [],
      documents: item.documents || [],
    };

    setBorrowers((prev) => {
      const updated = [newBorrower, ...prev];
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (userId) {
      try {
        const supabase = createClient();
        supabase
          .from('borrowers')
          .insert({
            id: newBorrower.id,
            user_id: userId,
            name: newBorrower.name,
            initials: newBorrower.initials,
            avatar_bg: newBorrower.avatarBg,
            avatar_text: newBorrower.avatarText,
            badge_number: newBorrower.badgeNumber ?? null,
            contact_or_note: newBorrower.contactOrNote || null,
            phone: newBorrower.phone || null,
            address: newBorrower.address || null,
            borrower_id: newBorrower.borrowerId || null,
            principal_amount: newBorrower.principalAmount,
            payment_mode: newBorrower.paymentMode,
            payment_mode_icon: newBorrower.paymentModeIcon,
            date_given: newBorrower.dateGiven,
            interest_rate: newBorrower.interestRate,
            interest_rate_period: newBorrower.interestRatePeriod,
            payout_frequency: newBorrower.payoutFrequency,
            tenure_months: newBorrower.tenureMonths,
            term_label: newBorrower.termLabel,
            next_due_date: newBorrower.nextDueDate || null,
            next_due_amount: newBorrower.nextDueAmount,
            due_countdown_text: newBorrower.dueCountdownText || null,
            due_countdown_type: newBorrower.dueCountdownType || 'normal',
            received_amount: newBorrower.receivedAmount,
            total_receivable: newBorrower.totalReceivable,
            progress_percent: newBorrower.progressPercent,
            status: newBorrower.status,
            status_label: newBorrower.statusLabel,
            contract_type: newBorrower.contractType || null,
            priority_tag: newBorrower.priorityTag || null,
            settlement_channel: newBorrower.settlementChannel || null,
            note_title: newBorrower.noteTitle || null,
            note_text: newBorrower.noteText || null,
            attachment_name: newBorrower.attachmentName || null,
            total_sanctioned: newBorrower.totalSanctioned ?? newBorrower.principalAmount,
            outstanding_balance: newBorrower.outstandingBalance ?? newBorrower.totalReceivable,
            repayment_pacing: newBorrower.repaymentPacing || '0%',
            lifetime_collected: newBorrower.lifetimeCollected ?? 0,
          })
          .then(({ error }) => {
            if (!error && newBorrower.advances?.length) {
              supabase
                .from('loan_advances')
                .insert(
                  newBorrower.advances.map((a) => ({
                    id: isUuid(a.id) ? a.id : newUuid(),
                    borrower_id: newBorrower.id,
                    advance_code: a.advanceId,
                    agent: a.agent,
                    issue_date: a.issueDate,
                    issue_amount: a.issueAmount,
                    outstanding_total: a.outstandingTotal,
                    total: a.total,
                  }))
                )
                .then(() => {});
            }
          });
      } catch {}
    }

    // Also record outflow expense when lending money so day cashflow reflects capital deployment
    addExpense({
      title: `${item.name} (Capital Lent)`,
      subtitle: `${item.contractType || 'Promissory Loan'} • Disbursed via ${item.paymentMode || 'Wire'}`,
      category: 'Capital Deployment',
      paidWith: item.paymentMode || 'Bank Wire',
      amount: item.principalAmount,
      dateTime: 'Today, Just now',
      dateKey: toLocalIsoDate(),
      dateGroup: 'Today',
    });
  };

  const recordLoanRepayment = (
    borrowerId: string,
    amount: number,
    method: string = 'UPI',
    options?: { mode?: 'all' | 'oldest' | 'partial'; totalCombinedDue?: number; advanceId?: string }
  ) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    let borrowerName = 'Borrower';
    let createdRep: LoanRepayment | null = null;
    let borrowerPatch: Record<string, unknown> | null = null;
    const advancePatches: Array<{ id: string; outstandingTotal: number }> = [];
    let appliedAmountActual = 0;
    const mode = options?.mode || 'all';
    const targetAdvanceKey = options?.advanceId;

    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === borrowerId) {
          borrowerName = b.name;
          const remainingOverall = Math.max(0, b.totalReceivable - b.receivedAmount);
          const safeAmount = Math.min(amount, remainingOverall > 0 ? remainingOverall : amount);
          if (safeAmount <= 0) return b;
          appliedAmountActual = safeAmount;

          const newReceived = Math.min(b.totalReceivable, b.receivedAmount + safeAmount);
          const percent = b.totalReceivable > 0 ? Math.min(100, Math.round((newReceived / b.totalReceivable) * 100)) : 100;
          const newOutstanding = Math.max(0, b.totalReceivable - newReceived);
          const nextStatus = percent >= 100 ? ('paid' as const) : b.status;
          const nextStatusLabel = percent >= 100 ? 'Fully Settled' : b.statusLabel;
          const nextLifetime = (b.lifetimeCollected || 0) + safeAmount;
          const isBullet =
            b.repaymentMode === 'interest_only_bullet' ||
            (b.contractType || '').toLowerCase().includes('interest-only') ||
            (b.payoutFrequency || '').toLowerCase().includes('interest-only');
          const monthlyInt = Math.round(b.principalAmount * (b.interestRate / 100));
          const updatedNextDueAmount =
            isBullet && newOutstanding > 0
              ? newOutstanding <= b.principalAmount + monthlyInt
                ? newOutstanding
                : monthlyInt
              : b.nextDueAmount;

          const prevOverdueAmt = b.overdueAmount || 0;
          const prevOverdueCount = b.overdueCount || 0;
          let nextOverdueAmount = 0;
          let nextOverdueCount = 0;
          let nextCarryForward = 0;

          if (mode === 'oldest') {
            nextOverdueAmount = Math.max(0, prevOverdueAmt - safeAmount);
            nextOverdueCount = Math.max(0, prevOverdueCount - 1);
            nextCarryForward = b.carryForwardAmount || 0;
          } else if (mode === 'partial') {
            const combinedBase = options?.totalCombinedDue ?? (prevOverdueAmt + b.nextDueAmount + (b.carryForwardAmount || 0));
            const remaining = combinedBase - safeAmount;
            nextOverdueAmount = 0;
            nextOverdueCount = 0;
            nextCarryForward =
              remaining >= 0
                ? Math.min(newOutstanding, remaining)
                : -Math.min(newOutstanding, Math.abs(remaining));
          }

          let resolvedAdvanceCode = targetAdvanceKey;
          if (!resolvedAdvanceCode && b.advances && b.advances.length > 0) {
            const firstOpen = b.advances.find((a) => a.outstandingTotal > 0) || b.advances[0];
            resolvedAdvanceCode = firstOpen.advanceId;
          }

          createdRep = {
            id: newUuid(),
            borrowerId,
            advanceId: resolvedAdvanceCode,
            installmentNum: (b.repayments?.length || 0) + 1,
            dueDate: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
            amount: safeAmount,
            paymentDate: 'Today',
            method,
            referenceId: `REF-${Math.floor(100000000 + Math.random() * 900000000)}`,
            status: mode === 'partial' ? ('Partial' as const) : ('Completed' as const),
            ...(mode === 'partial'
              ? {
                  paidAmount: safeAmount,
                  carryForwardAmount: Math.max(0, nextCarryForward),
                  note:
                    nextCarryForward > 0
                      ? `Paid ₹${safeAmount.toLocaleString('en-IN')} • ₹${nextCarryForward.toLocaleString('en-IN')} carried forward`
                      : `Paid ₹${safeAmount.toLocaleString('en-IN')}`,
                }
              : {}),
          };

          // Allocate payment to the targeted advance (or FIFO open advances), leaving unrelated advances untouched
          let remainingToAllocate = safeAmount;
          const updatedAdvances = b.advances
            ? b.advances.map((adv) => {
                const isExplicitTarget =
                  targetAdvanceKey &&
                  (adv.advanceId === targetAdvanceKey || adv.id === targetAdvanceKey);
                const shouldAllocate = targetAdvanceKey
                  ? isExplicitTarget
                  : remainingToAllocate > 0 && adv.outstandingTotal > 0;
                if (!shouldAllocate || remainingToAllocate <= 0 || adv.outstandingTotal <= 0) {
                  return adv;
                }
                const applied = Math.min(adv.outstandingTotal, remainingToAllocate);
                remainingToAllocate -= applied;
                const nextAdvOut = Math.max(0, adv.outstandingTotal - applied);
                advancePatches.push({ id: adv.id, outstandingTotal: nextAdvOut });
                const advRep: LoanRepayment = {
                  ...(createdRep as LoanRepayment),
                  advanceId: adv.advanceId,
                  installmentNum: (adv.repayments?.length || 0) + 1,
                  amount: applied,
                  ...(mode === 'partial' ? { paidAmount: applied } : {}),
                };
                return {
                  ...adv,
                  outstandingTotal: nextAdvOut,
                  overdueCount: nextAdvOut === 0 ? 0 : mode === 'oldest' ? Math.max(0, (adv.overdueCount || 0) - 1) : 0,
                  carryForwardAmount: mode === 'partial' ? Math.max(0, nextCarryForward) : 0,
                  repayments: [advRep, ...(adv.repayments || [])],
                };
              })
            : b.advances;

          borrowerPatch = {
            received_amount: newReceived,
            outstanding_balance: newOutstanding,
            progress_percent: percent,
            status: nextStatus,
            status_label: nextStatusLabel,
            lifetime_collected: nextLifetime,
          };

          return {
            ...b,
            receivedAmount: newReceived,
            outstandingBalance: newOutstanding,
            progressPercent: percent,
            status: nextStatus,
            statusLabel: nextStatusLabel,
            lifetimeCollected: nextLifetime,
            nextDueAmount: updatedNextDueAmount,
            overdueAmount: nextOverdueAmount,
            overdueCount: nextOverdueCount,
            carryForwardAmount: nextCarryForward,
            repayments: [createdRep, ...(b.repayments || [])],
            advances: updatedAdvances,
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    if (appliedAmountActual <= 0) return;

    if (authUserIdRef.current && isUuid(borrowerId) && createdRep && borrowerPatch) {
      try {
        const supabase = createClient();
        const rep = createdRep as LoanRepayment;
        supabase
          .from('loan_repayments')
          .insert({
            id: rep.id,
            borrower_id: borrowerId,
            installment_num: rep.installmentNum,
            due_date: rep.dueDate,
            amount: rep.amount,
            payment_date: rep.paymentDate || 'Today',
            method: rep.method || 'UPI',
            reference_id: rep.referenceId || null,
            status: rep.status,
          })
          .then(() => {});
        supabase.from('borrowers').update(borrowerPatch).eq('id', borrowerId).then(() => {});
        advancePatches.forEach((ap) => {
          if (isUuid(ap.id)) {
            supabase
              .from('loan_advances')
              .update({ outstanding_total: ap.outstandingTotal })
              .eq('id', ap.id)
              .then(() => {});
          }
        });
      } catch {}
    }

    // Notify user of cash inflow
    addNotification({
      title: `Loan Installment Collected: ${borrowerName}`,
      description: `Received ₹${appliedAmountActual.toLocaleString('en-IN')} via ${method}. Outstanding balance updated.`,
      type: 'loan_payment',
      severity: 'info',
      actionTab: 'lending',
    });
  };

  const addLoanAdvance = (borrowerId: string, advance: Omit<LoanAdvance, 'id'>) => {
    const advId = newUuid();
    let borrowerPatch: DbRow | null = null;
    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === borrowerId) {
          const newAdv: LoanAdvance = { ...advance, id: advId };
          const nextSanctioned = (b.totalSanctioned || 0) + advance.issueAmount;
          const nextPrincipal = b.principalAmount + advance.issueAmount;
          const nextReceivable = b.totalReceivable + advance.total;
          const nextOutstanding = (b.outstandingBalance || 0) + advance.outstandingTotal;
          borrowerPatch = {
            total_sanctioned: nextSanctioned,
            principal_amount: nextPrincipal,
            total_receivable: nextReceivable,
            outstanding_balance: nextOutstanding,
          };
          return {
            ...b,
            advances: [newAdv, ...(b.advances || [])],
            totalSanctioned: nextSanctioned,
            principalAmount: nextPrincipal,
            totalReceivable: nextReceivable,
            outstandingBalance: nextOutstanding,
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    if (authUserIdRef.current && isUuid(borrowerId) && borrowerPatch) {
      try {
        const supabase = createClient();
        supabase
          .from('loan_advances')
          .insert({
            id: advId,
            borrower_id: borrowerId,
            advance_code: advance.advanceId,
            agent: advance.agent,
            issue_date: advance.issueDate,
            issue_amount: advance.issueAmount,
            outstanding_total: advance.outstandingTotal,
            total: advance.total,
          })
          .then(() => {});
        supabase.from('borrowers').update(borrowerPatch).eq('id', borrowerId).then(() => {});
      } catch {}
    }
  };

  const addAdvanceToBorrower: FinanceContextType['addAdvanceToBorrower'] = (borrowerId, loanInput) => {
    const target = allBorrowers.find((b) => b.id === borrowerId);
    if (!target) return;
    const existingCount = (target.advances || []).length;
    const advCode = `ADV-${target.badgeNumber || 1}${String(existingCount + 1).padStart(2, '0')}`;
    const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    addLoanAdvance(borrowerId, {
      advanceId: advCode,
      agent: `Disbursed via ${loanInput.paymentMode}`,
      issueDate: todayStr,
      issueAmount: loanInput.principalAmount,
      outstandingTotal: loanInput.totalReceivable,
      total: loanInput.totalReceivable,
      tenureMonths: loanInput.tenureMonths,
      nextDueDate: loanInput.nextDueDate,
    });
    addExpense({
      title: `${target.name} (Additional Loan ${advCode})`,
      subtitle: `${loanInput.contractType || 'Promissory Loan'} • Disbursed via ${loanInput.paymentMode}`,
      category: 'Capital Deployment',
      paidWith: loanInput.paymentMode || 'Bank Wire',
      amount: loanInput.principalAmount,
      dateTime: 'Today, Just now',
      dateKey: toLocalIsoDate(),
      dateGroup: 'Today',
    });
  };

  const mergeBorrowers = (primaryId: string, secondaryId: string) => {
    if (primaryId === secondaryId) return;
    const primary = allBorrowers.find((b) => b.id === primaryId);
    const secondary = allBorrowers.find((b) => b.id === secondaryId && !b.mergedIntoBorrowerId);
    if (!primary || !secondary) return;

    const nowIso = new Date().toISOString();
    const beforeBal = primary.outstandingBalance ?? Math.max(0, primary.totalReceivable - primary.receivedAmount);

    const primaryExistingAdvs: LoanAdvance[] =
      primary.advances && primary.advances.length > 0
        ? primary.advances
        : [
            {
              id: newUuid(),
              advanceId: primary.borrowerId ? `ADV-${primary.borrowerId}` : `ADV-${primary.badgeNumber || 1}01`,
              agent: primary.paymentMode || 'Direct Transfer',
              issueDate: primary.dateGiven || 'Today',
              issueAmount: primary.principalAmount,
              outstandingTotal: Math.max(0, primary.totalReceivable - primary.receivedAmount),
              total: primary.totalReceivable,
              tenureMonths: primary.tenureMonths,
              nextDueDate: primary.nextDueDate,
              repayments: primary.repayments,
            },
          ];

    const secondarySourceAdvs: LoanAdvance[] =
      secondary.advances && secondary.advances.length > 0
        ? secondary.advances
        : [
            {
              id: newUuid(),
              advanceId: secondary.borrowerId ? `ADV-${secondary.borrowerId}` : `ADV-${secondary.badgeNumber || 2}01`,
              agent: secondary.paymentMode || 'Direct Transfer',
              issueDate: secondary.dateGiven || 'Today',
              issueAmount: secondary.principalAmount,
              outstandingTotal: Math.max(0, secondary.totalReceivable - secondary.receivedAmount),
              total: secondary.totalReceivable,
              tenureMonths: secondary.tenureMonths,
              nextDueDate: secondary.nextDueDate,
              repayments: secondary.repayments,
            },
          ];

    const taggedSecondaryAdvs: LoanAdvance[] = secondarySourceAdvs.map((a) => ({
      ...a,
      nextDueDate: a.nextDueDate || secondary.nextDueDate,
      originBorrowerId: secondary.id,
      originBorrowerName: secondary.name,
      mergedAt: nowIso,
    }));

    const amountMoved = taggedSecondaryAdvs.reduce((s, a) => s + a.outstandingTotal, 0);
    const nextPrincipal = primary.principalAmount + secondary.principalAmount;
    const nextReceivable = primary.totalReceivable + secondary.totalReceivable;
    const nextReceived = primary.receivedAmount + secondary.receivedAmount;
    const nextOutstanding = Math.max(0, nextReceivable - nextReceived);
    const nextSanctioned = (primary.totalSanctioned || primary.principalAmount) + (secondary.totalSanctioned || secondary.principalAmount);
    const nextProgress = nextReceivable > 0 ? Math.min(100, Math.round((nextReceived / nextReceivable) * 100)) : 0;

    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === primaryId) {
          return {
            ...b,
            advances: [...primaryExistingAdvs, ...taggedSecondaryAdvs],
            repayments: [...(b.repayments || []), ...(secondary.repayments || [])],
            documents: [...(b.documents || []), ...(secondary.documents || [])],
            principalAmount: nextPrincipal,
            totalSanctioned: nextSanctioned,
            totalReceivable: nextReceivable,
            receivedAmount: nextReceived,
            outstandingBalance: nextOutstanding,
            progressPercent: nextProgress,
            status: (nextOutstanding === 0 ? 'paid' : b.status === 'paid' ? 'active' : b.status) as BorrowerLoan['status'],
            statusLabel: nextOutstanding === 0 ? 'Paid Off' : b.statusLabel,
          };
        }
        if (b.id === secondaryId) {
          return {
            ...b,
            mergedIntoBorrowerId: primaryId,
            mergedAt: nowIso,
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    const auditEntry: MergeAuditEntry = {
      id: newUuid(),
      action: 'MERGE',
      primaryBorrowerId: primary.id,
      primaryName: primary.name,
      secondaryBorrowerId: secondary.id,
      secondaryName: secondary.name,
      advanceCodes: taggedSecondaryAdvs.map((a) => a.advanceId),
      amountMoved,
      beforeBalance: beforeBal,
      afterBalance: nextOutstanding,
      isActiveMerge: true,
      createdAt: nowIso,
    };

    setMergeAuditLogs((prev) => {
      const next = [auditEntry, ...prev];
      saveLocal('wt_merge_audit', next);
      return next;
    });

    if (authUserIdRef.current && isUuid(primaryId) && isUuid(secondaryId)) {
      try {
        const supabase = createClient();
        supabase
          .from('borrowers')
          .update({ merged_into_borrower_id: primaryId, merged_at: nowIso })
          .eq('id', secondaryId)
          .then(() => {});
        supabase
          .from('borrowers')
          .update({
            principal_amount: nextPrincipal,
            total_sanctioned: nextSanctioned,
            total_receivable: nextReceivable,
            received_amount: nextReceived,
            outstanding_balance: nextOutstanding,
            progress_percent: nextProgress,
          })
          .eq('id', primaryId)
          .then(() => {});
        supabase
          .from('borrower_merge_audit')
          .insert({
            id: auditEntry.id,
            action: 'MERGE',
            primary_borrower_id: primary.id,
            primary_name: primary.name,
            secondary_borrower_id: secondary.id,
            secondary_name: secondary.name,
            advance_codes: auditEntry.advanceCodes,
            amount_moved: auditEntry.amountMoved,
            before_balance: auditEntry.beforeBalance,
            after_balance: auditEntry.afterBalance,
            is_active_merge: true,
          })
          .then(() => {});
      } catch {}
    }
  };

  const unmergeBorrower = (primaryId: string, secondaryId: string) => {
    const primary = allBorrowers.find((b) => b.id === primaryId);
    const secondary = allBorrowers.find((b) => b.id === secondaryId);
    if (!primary || !secondary) return;

    const nowIso = new Date().toISOString();
    const beforeBal = primary.outstandingBalance ?? Math.max(0, primary.totalReceivable - primary.receivedAmount);
    const movedAdvs = (primary.advances || []).filter((a) => a.originBorrowerId === secondaryId);
    const remainingPrimaryAdvs = (primary.advances || []).filter((a) => a.originBorrowerId !== secondaryId);

    const movedPrincipal = movedAdvs.reduce((s, a) => s + a.issueAmount, 0) || secondary.principalAmount;
    const movedReceivable = movedAdvs.reduce((s, a) => s + a.total, 0) || secondary.totalReceivable;
    const movedOutstanding = movedAdvs.reduce((s, a) => s + a.outstandingTotal, 0);
    const movedReceived = Math.max(0, movedReceivable - movedOutstanding);

    const nextPrimaryPrincipal = Math.max(0, primary.principalAmount - movedPrincipal);
    const nextPrimaryReceivable = Math.max(0, primary.totalReceivable - movedReceivable);
    const nextPrimaryReceived = Math.max(0, primary.receivedAmount - movedReceived);
    const nextPrimaryOutstanding = Math.max(0, nextPrimaryReceivable - nextPrimaryReceived);
    const nextPrimaryProgress =
      nextPrimaryReceivable > 0 ? Math.min(100, Math.round((nextPrimaryReceived / nextPrimaryReceivable) * 100)) : 0;

    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === primaryId) {
          return {
            ...b,
            advances: remainingPrimaryAdvs,
            repayments: (b.repayments || []).filter((r) => r.borrowerId !== secondaryId),
            documents: (b.documents || []).filter((d) => d.borrowerId !== secondaryId),
            principalAmount: nextPrimaryPrincipal,
            totalSanctioned: Math.max(0, (b.totalSanctioned || b.principalAmount) - movedPrincipal),
            totalReceivable: nextPrimaryReceivable,
            receivedAmount: nextPrimaryReceived,
            outstandingBalance: nextPrimaryOutstanding,
            progressPercent: nextPrimaryProgress,
          };
        }
        if (b.id === secondaryId) {
          return {
            ...b,
            mergedIntoBorrowerId: undefined,
            mergedAt: undefined,
            advances: movedAdvs.map((adv) => {
              const cleaned = { ...adv };
              delete cleaned.originBorrowerId;
              delete cleaned.originBorrowerName;
              delete cleaned.mergedAt;
              return cleaned;
            }),
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    const auditEntry: MergeAuditEntry = {
      id: newUuid(),
      action: 'UNMERGE',
      primaryBorrowerId: primary.id,
      primaryName: primary.name,
      secondaryBorrowerId: secondary.id,
      secondaryName: secondary.name,
      advanceCodes: movedAdvs.map((a) => a.advanceId),
      amountMoved: movedOutstanding,
      beforeBalance: beforeBal,
      afterBalance: nextPrimaryOutstanding,
      isActiveMerge: false,
      createdAt: nowIso,
    };

    setMergeAuditLogs((prev) => {
      const next = [
        auditEntry,
        ...prev.map((log) =>
          log.action === 'MERGE' && log.primaryBorrowerId === primaryId && log.secondaryBorrowerId === secondaryId
            ? { ...log, isActiveMerge: false }
            : log
        ),
      ];
      saveLocal('wt_merge_audit', next);
      return next;
    });

    if (authUserIdRef.current && isUuid(primaryId) && isUuid(secondaryId)) {
      try {
        const supabase = createClient();
        supabase
          .from('borrowers')
          .update({ merged_into_borrower_id: null, merged_at: null })
          .eq('id', secondaryId)
          .then(() => {});
        supabase
          .from('borrowers')
          .update({
            principal_amount: nextPrimaryPrincipal,
            total_receivable: nextPrimaryReceivable,
            received_amount: nextPrimaryReceived,
            outstanding_balance: nextPrimaryOutstanding,
            progress_percent: nextPrimaryProgress,
          })
          .eq('id', primaryId)
          .then(() => {});
        supabase
          .from('borrower_merge_audit')
          .update({ is_active_merge: false })
          .eq('primary_borrower_id', primaryId)
          .eq('secondary_borrower_id', secondaryId)
          .eq('action', 'MERGE')
          .then(() => {});
        supabase
          .from('borrower_merge_audit')
          .insert({
            id: auditEntry.id,
            action: 'UNMERGE',
            primary_borrower_id: primary.id,
            primary_name: primary.name,
            secondary_borrower_id: secondary.id,
            secondary_name: secondary.name,
            advance_codes: auditEntry.advanceCodes,
            amount_moved: auditEntry.amountMoved,
            before_balance: auditEntry.beforeBalance,
            after_balance: auditEntry.afterBalance,
            is_active_merge: false,
          })
          .then(() => {});
      } catch {}
    }
  };

  const addLoanDocument = (borrowerId: string, doc: Omit<LoanDocument, 'id'>) => {
    const docId = newUuid();
    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === borrowerId) {
          const newDoc: LoanDocument = { ...doc, id: docId };
          return {
            ...b,
            documents: [newDoc, ...(b.documents || [])],
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });

    if (authUserIdRef.current && isUuid(borrowerId)) {
      try {
        createClient()
          .from('loan_documents')
          .insert({
            id: docId,
            borrower_id: borrowerId,
            title: doc.title,
            type: doc.type,
            size: doc.size,
            uploaded_by: doc.uploadedBy,
            upload_date: doc.uploadDate,
            icon_type: doc.iconType,
            file_url: doc.fileUrl || null,
          })
          .then(() => {});
      } catch {}
    }
  };

  const updateBorrowerProfile = (borrowerId: string, updates: Partial<BorrowerLoan>) => {
    setBorrowers((prev) => {
      const updated = prev.map((b) => (b.id === borrowerId ? { ...b, ...updates } : b));
      saveLocal('wt_borrowers', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(borrowerId)) {
      try {
        const payload: DbRow = {};
        if (updates.name !== undefined) payload.name = updates.name;
        if (updates.phone !== undefined) payload.phone = updates.phone;
        if (updates.address !== undefined) payload.address = updates.address;
        if (updates.principalAmount !== undefined) payload.principal_amount = updates.principalAmount;
        if (updates.interestRate !== undefined) payload.interest_rate = updates.interestRate;
        if (updates.nextDueDate !== undefined) payload.next_due_date = updates.nextDueDate;
        if (updates.contactOrNote !== undefined) payload.contact_or_note = updates.contactOrNote;
        if (updates.noteText !== undefined) payload.note_text = updates.noteText;
        if (updates.status !== undefined) payload.status = updates.status;
        if (updates.statusLabel !== undefined) payload.status_label = updates.statusLabel;
        if (updates.totalReceivable !== undefined) payload.total_receivable = updates.totalReceivable;
        if (updates.outstandingBalance !== undefined) payload.outstanding_balance = updates.outstandingBalance;
        if (Object.keys(payload).length > 0) {
          createClient().from('borrowers').update(payload).eq('id', borrowerId).then(() => {});
        }
      } catch {}
    }
  };

  const toggleBorrowerPaid = (borrowerId: string) => {
    let borrowerPatch: DbRow | null = null;
    setBorrowers((prev) => {
      const updated = prev.map((b) => {
        if (b.id === borrowerId) {
          const isCurrentlyPaid = b.status === 'paid';
          const nextStatus = isCurrentlyPaid ? ('active' as const) : ('paid' as const);
          const nextStatusLabel = isCurrentlyPaid ? 'Active' : 'Fully Settled';
          const nextPct = isCurrentlyPaid ? 50 : 100;
          const nextRec = isCurrentlyPaid ? Math.round(b.totalReceivable / 2) : b.totalReceivable;
          const nextOut = isCurrentlyPaid ? Math.round(b.totalReceivable / 2) : 0;
          borrowerPatch = {
            status: nextStatus,
            status_label: nextStatusLabel,
            progress_percent: nextPct,
            received_amount: nextRec,
            outstanding_balance: nextOut,
          };
          return {
            ...b,
            status: nextStatus,
            statusLabel: nextStatusLabel,
            progressPercent: nextPct,
            receivedAmount: nextRec,
            outstandingBalance: nextOut,
          };
        }
        return b;
      });
      saveLocal('wt_borrowers', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(borrowerId) && borrowerPatch) {
      try {
        createClient().from('borrowers').update(borrowerPatch).eq('id', borrowerId).then(() => {});
      } catch {}
    }
  };

  // ---------------------------------------------------------------------------
  // CRUD Operations: Assets & Holdings
  // ---------------------------------------------------------------------------
  const addAsset = (item: Omit<AssetHolding, 'id'> & { id?: string }) => {
    const yieldRate = item.annualYieldRate || 0;
    const monthlyYield = (item.valuation * (yieldRate / 100)) / 12;
    const newAsset: AssetHolding = {
      ...item,
      id: item.id || newUuid(),
      monthlyYield,
      lastValuationDate: item.lastValuationDate || new Date().toISOString().slice(0, 10),
    };
    setAssets((prev) => {
      const updated = [newAsset, ...prev];
      saveLocal('wt_assets', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (userId) {
      try {
        createClient()
          .from('assets')
          .insert({
            id: newAsset.id,
            user_id: userId,
            name: newAsset.name,
            category: newAsset.category,
            institution: newAsset.institution,
            valuation: newAsset.valuation,
            annual_yield_rate: newAsset.annualYieldRate,
            monthly_yield: newAsset.monthlyYield,
            liquidity_tier: newAsset.liquidityTier,
            account_ref: newAsset.accountRef || null,
            last_valuation_date: newAsset.lastValuationDate,
            notes: newAsset.notes || null,
          })
          .then(() => {});
      } catch {}
    }

    addNotification({
      title: `New Asset Registered: ${item.name}`,
      description: `Valuation of ₹${item.valuation.toLocaleString('en-IN')} added to Sovereign Net Worth.`,
      type: 'system',
      severity: 'info',
      actionTab: 'assets',
    });
  };

  const updateAsset = (id: string, updates: Partial<AssetHolding>) => {
    let syncedPayload: DbRow | null = null;
    setAssets((prev) => {
      const updated = prev.map((a) => {
        if (a.id === id) {
          const merged = { ...a, ...updates };
          const monthlyYield = (merged.valuation * (merged.annualYieldRate / 100)) / 12;
          const nextDate = updates.lastValuationDate || toLocalIsoDate();
          syncedPayload = {
            name: merged.name,
            category: merged.category,
            institution: merged.institution,
            valuation: merged.valuation,
            annual_yield_rate: merged.annualYieldRate,
            monthly_yield: monthlyYield,
            liquidity_tier: merged.liquidityTier,
            account_ref: merged.accountRef || null,
            last_valuation_date: nextDate,
            notes: merged.notes || null,
          };
          return {
            ...merged,
            monthlyYield,
            lastValuationDate: nextDate,
          };
        }
        return a;
      });
      saveLocal('wt_assets', updated);
      return updated;
    });

    if (authUserIdRef.current && isUuid(id) && syncedPayload) {
      try {
        createClient().from('assets').update(syncedPayload).eq('id', id).then(() => {});
      } catch {}
    }
  };

  const updateAssetValuation = (id: string, newValuation: number) => {
    let syncedPayload: DbRow | null = null;
    setAssets((prev) => {
      const updated = prev.map((a) => {
        if (a.id === id) {
          const monthlyYield = (newValuation * (a.annualYieldRate / 100)) / 12;
          const nextDate = toLocalIsoDate();
          syncedPayload = {
            valuation: newValuation,
            monthly_yield: monthlyYield,
            last_valuation_date: nextDate,
          };
          return {
            ...a,
            valuation: newValuation,
            monthlyYield,
            lastValuationDate: nextDate,
          };
        }
        return a;
      });
      saveLocal('wt_assets', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(id) && syncedPayload) {
      try {
        createClient().from('assets').update(syncedPayload).eq('id', id).then(() => {});
      } catch {}
    }
  };

  const deleteAsset = (id: string) => {
    const targetAsset = assets.find((a) => a.id === id);
    setAssets((prev) => {
      const updated = prev.filter((a) => a.id !== id);
      saveLocal('wt_assets', updated);
      return updated;
    });
    if (targetAsset) {
      setNotifications((prev) => {
        const filtered = prev.filter((n) => !n.title.includes(targetAsset.name));
        saveLocal('wt_notifications', filtered);
        return filtered;
      });
    }
    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient().from('assets').delete().eq('id', id).then(() => {});
      } catch {}
    }
  };

  // ---------------------------------------------------------------------------
  // CRUD Operations: Peer Receivables
  // ---------------------------------------------------------------------------
  const addPeerReceivable = (item: Omit<PeerReceivableItem, 'id' | 'status'>) => {
    const newReceivable: PeerReceivableItem = {
      ...item,
      id: newUuid(),
      status: 'pending',
    };
    setPeerReceivables((prev) => {
      const updated = [newReceivable, ...prev];
      saveLocal('wt_peer_receivables', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (userId) {
      try {
        createClient()
          .from('peer_receivables')
          .insert({
            id: newReceivable.id,
            user_id: userId,
            friend_name: newReceivable.friendName,
            amount: newReceivable.amount,
            date_given: newReceivable.dateGiven,
            date_key: newReceivable.dateKey || new Date().toISOString().slice(0, 10),
            payment_method: newReceivable.paymentMethod || 'HDFC Bank UPI',
            note: newReceivable.note || null,
            status: 'pending',
          })
          .then(() => {});
      } catch {}
    }

    // Also record outflow expense
    addExpense({
      title: `${item.friendName} (Advance)`,
      subtitle: item.note || 'Peer Advance (Awaiting Return)',
      category: 'Miscellaneous',
      paidWith: item.paymentMethod || 'UPI Transfer',
      amount: item.amount,
      dateTime: 'Today, Just now',
      dateKey: item.dateKey || new Date().toISOString().slice(0, 10),
      dateGroup: 'Today',
    });
  };

  const updatePeerReceivable = (id: string, updates: Partial<PeerReceivableItem>) => {
    setPeerReceivables((prev) => {
      const updated = prev.map((r) => (r.id === id ? { ...r, ...updates } : r));
      saveLocal('wt_peer_receivables', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(id)) {
      try {
        const payload: DbRow = {};
        if (updates.friendName !== undefined) payload.friend_name = updates.friendName;
        if (updates.amount !== undefined) payload.amount = updates.amount;
        if (updates.dateGiven !== undefined) payload.date_given = updates.dateGiven;
        if (updates.paymentMethod !== undefined) payload.payment_method = updates.paymentMethod;
        if (updates.note !== undefined) payload.note = updates.note;
        if (updates.status !== undefined) payload.status = updates.status;
        if (updates.settledDate !== undefined) payload.settled_date = updates.settledDate;
        if (Object.keys(payload).length > 0) {
          createClient().from('peer_receivables').update(payload).eq('id', id).then(() => {});
        }
      } catch {}
    }
  };

  const markReceivableReceived = (id: string) => {
    let friendName = 'Friend';
    let amt = 0;
    setPeerReceivables((prev) => {
      const updated = prev.map((r) => {
        if (r.id === id) {
          friendName = r.friendName;
          amt = r.amount;
          return { ...r, status: 'received' as const, settledDate: 'Today' };
        }
        return r;
      });
      saveLocal('wt_peer_receivables', updated);
      return updated;
    });

    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient()
          .from('peer_receivables')
          .update({ status: 'received', settled_date: 'Today' })
          .eq('id', id)
          .then(() => {});
      } catch {}
    }

    addNotification({
      title: `Peer Advance Repaid: ${friendName}`,
      description: `Collected ₹${amt.toLocaleString('en-IN')} return into cash balance.`,
      type: 'loan_payment',
      severity: 'info',
      actionTab: 'overview',
    });
  };

  const settlePeerReceivables = (
    ids: string[],
    options?: { mode?: 'all' | 'oldest' | 'partial'; paidAmount?: number; method?: string }
  ) => {
    if (!ids.length) return;
    const mode = options?.mode || 'all';
    if (mode === 'oldest') {
      markReceivableReceived(ids[0]);
      return;
    }

    let friendName = 'Friend';
    let settledAmt = 0;
    let carryForwardAmt = 0;
    const supabaseUpdates: Array<{ id: string; patch: DbRow }> = [];
    let newCarryRow: PeerReceivableItem | null = null;

    setPeerReceivables((prev) => {
      const targetItems = prev.filter((r) => ids.includes(r.id) && r.status === 'pending');
      if (targetItems.length === 0) return prev;
      friendName = targetItems[0].friendName;
      const totalDue = targetItems.reduce((s, r) => s + r.amount, 0);

      if (mode === 'all' || !options?.paidAmount || options.paidAmount >= totalDue) {
        settledAmt = totalDue;
        const updated = prev.map((r) => {
          if (ids.includes(r.id) && r.status === 'pending') {
            supabaseUpdates.push({ id: r.id, patch: { status: 'received', settled_date: 'Today' } });
            return { ...r, status: 'received' as const, settledDate: 'Today' };
          }
          return r;
        });
        saveLocal('wt_peer_receivables', updated);
        return updated;
      }

      // Partial payment with carry-forward of remaining unpaid balance to next due
      const paid = Math.max(1, Math.min(totalDue, Math.round(options.paidAmount)));
      settledAmt = paid;
      carryForwardAmt = totalDue - paid;

      let remainingToApply = paid;
      const settledIds = new Set<string>();
      let carryTargetId: string | null = null;

      for (const item of targetItems) {
        if (remainingToApply >= item.amount) {
          remainingToApply -= item.amount;
          settledIds.add(item.id);
        } else if (remainingToApply > 0) {
          // Partially covered item: settle paid portion on this item, carry remainder forward
          settledIds.add(item.id);
          remainingToApply = 0;
        } else if (!carryTargetId) {
          carryTargetId = item.id;
        }
      }

      const nowLocal = new Date();
      const todayIso = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

      let updated = prev.map((r) => {
        if (settledIds.has(r.id)) {
          supabaseUpdates.push({ id: r.id, patch: { status: 'received', settled_date: 'Today' } });
          return { ...r, status: 'received' as const, settledDate: 'Today' };
        }
        return r;
      });

      if (carryTargetId) {
        // Add remaining unpaid amount to the next pending due for this friend
        const otherUnsettledTotal = targetItems
          .filter((it) => !settledIds.has(it.id) && it.id !== carryTargetId)
          .reduce((s, it) => s + it.amount, 0);
        const nextAmount = Math.max(0, carryForwardAmt - otherUnsettledTotal);
        updated = updated.map((r) => {
          if (r.id === carryTargetId) {
            const nextNote = r.note
              ? `${r.note} (incl. carry-forward)`
              : 'Includes carry-forward balance';
            supabaseUpdates.push({ id: r.id, patch: { amount: nextAmount, note: nextNote } });
            return { ...r, amount: nextAmount, note: nextNote };
          }
          return r;
        });
      } else if (carryForwardAmt > 0) {
        newCarryRow = {
          id: newUuid(),
          friendName,
          amount: carryForwardAmt,
          dateGiven: 'Next Due',
          dateKey: todayIso,
          paymentMethod: options?.method || targetItems[0].paymentMethod || 'UPI',
          note: 'Remaining balance carried forward from partial payment',
          status: 'pending',
        };
        updated = [newCarryRow, ...updated];
      }

      saveLocal('wt_peer_receivables', updated);
      return updated;
    });

    if (authUserIdRef.current) {
      try {
        const supabase = createClient();
        for (const u of supabaseUpdates) {
          if (isUuid(u.id)) {
            supabase.from('peer_receivables').update(u.patch).eq('id', u.id).then(() => {});
          }
        }
        if (newCarryRow && authUserIdRef.current) {
          const cr = newCarryRow as PeerReceivableItem;
          supabase
            .from('peer_receivables')
            .insert({
              id: cr.id,
              user_id: authUserIdRef.current,
              friend_name: cr.friendName,
              amount: cr.amount,
              date_given: cr.dateGiven,
              date_key: cr.dateKey,
              payment_method: cr.paymentMethod,
              note: cr.note || null,
              status: 'pending',
            })
            .then(() => {});
        }
      } catch {}
    }

    addNotification({
      title: `Peer Advance ${carryForwardAmt > 0 ? 'Partially ' : ''}Collected: ${friendName}`,
      description:
        carryForwardAmt > 0
          ? `Collected ₹${settledAmt.toLocaleString('en-IN')}. Remaining ₹${carryForwardAmt.toLocaleString('en-IN')} carried forward to next due.`
          : `Collected ₹${settledAmt.toLocaleString('en-IN')} combined return into cash balance.`,
      type: 'loan_payment',
      severity: 'info',
      actionTab: 'overview',
    });
  };

  // ---------------------------------------------------------------------------
  // Notifications (local + Supabase DB sync when signed in)
  // ---------------------------------------------------------------------------
  const isUuid = (val: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

  const addNotification = (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
    const tempId = newUuid();
    const newNotif: NotificationItem = {
      ...item,
      id: tempId,
      timestamp: 'Just now',
      read: false,
    };
    setNotifications((prev) => {
      const updated = [newNotif, ...prev];
      saveLocal('wt_notifications', updated);
      return updated;
    });

    const userId = authUserIdRef.current;
    if (userId) {
      try {
        const supabase = createClient();
        supabase
          .from('notifications')
          .insert({
            user_id: userId,
            title: item.title,
            description: item.description,
            type: item.type,
            severity: item.severity || 'info',
            read: false,
            action_tab: item.actionTab || null,
          })
          .select('id')
          .single()
          .then(({ data }) => {
            if (data?.id) {
              setNotifications((prev) => {
                const swapped = prev.map((n) => (n.id === tempId ? { ...n, id: data.id } : n));
                saveLocal('wt_notifications', swapped);
                return swapped;
              });
            }
          });
      } catch {}
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      saveLocal('wt_notifications', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient().from('notifications').update({ read: true }).eq('id', id).then(() => {});
      } catch {}
    }
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      saveLocal('wt_notifications', updated);
      return updated;
    });
    const userId = authUserIdRef.current;
    if (userId) {
      try {
        createClient()
          .from('notifications')
          .update({ read: true })
          .eq('user_id', userId)
          .eq('read', false)
          .then(() => {});
      } catch {}
    }
  };

  const dismissNotification = (id: string) => {
    if (id.startsWith('auto-')) {
      try {
        const key = `${storagePrefixRef.current}dismissed_notifications`;
        const raw = localStorage.getItem(key);
        const list: string[] = raw ? JSON.parse(raw) : [];
        if (!list.includes(id)) {
          localStorage.setItem(key, JSON.stringify([...list, id]));
        }
      } catch {}
    }
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      saveLocal('wt_notifications', updated);
      return updated;
    });
    if (authUserIdRef.current && isUuid(id)) {
      try {
        createClient().from('notifications').delete().eq('id', id).then(() => {});
      } catch {}
    }
  };

  // Auto-generate & sync real notifications for pending Payables (Dues) and active Loan Installments
  useEffect(() => {
    if (isHydrating) return;

    let dismissedIds: string[] = [];
    try {
      const raw = localStorage.getItem(`${storagePrefixRef.current}dismissed_notifications`);
      dismissedIds = raw ? JSON.parse(raw) : [];
    } catch {
      dismissedIds = [];
    }

    setNotifications((prev) => {
      const existingById = new Map(prev.map((n) => [n.id, n]));
      const manualNotifs = prev.filter(
        (n) => !n.id.startsWith('auto-due-') && !n.id.startsWith('auto-inst-')
      );

      const autoDueNotifs: NotificationItem[] = payables
        .filter((p) => p.status !== 'paid')
        .filter((p) => {
          const id = `auto-due-${p.id}`;
          if (dismissedIds.includes(id)) return false;
          const nameLower = p.creditorName.toLowerCase();
          return !manualNotifs.some((m) => m.title.toLowerCase().includes(nameLower));
        })
        .map((p) => {
          const id = `auto-due-${p.id}`;
          const existing = existingById.get(id);
          const isAch =
            p.statusLabel === 'Scheduled ACH' || p.urgencyBadge?.toLowerCase().includes('ach');
          const isUrgent =
            p.statusLabel === 'Due Soon' || p.urgencyBadge?.toLowerCase().includes('due');
          return {
            id,
            title: isAch
              ? `${p.creditorName} Automated ACH Scheduled`
              : p.urgencyBadge
              ? `${p.creditorName} (${p.urgencyBadge})`
              : `${p.creditorName} Payment Due Soon`,
            description: `${isAch ? 'Pre-authorized release' : 'Pending payable'} of ₹${p.amount.toLocaleString(
              'en-IN',
              { minimumFractionDigits: 2 }
            )} is due on ${p.dueDate}${p.invoiceNote ? ` (${p.invoiceNote})` : ''}.`,
            type: 'due_alert',
            severity: isUrgent ? 'high' : 'medium',
            timestamp: existing?.timestamp || 'Just now',
            read: existing?.read ?? false,
            actionTab: 'payables',
          };
        });

      const autoInstNotifs: NotificationItem[] = borrowers
        .filter((b) => b.status !== 'paid')
        .filter((b) => {
          const id = `auto-inst-${b.id}`;
          if (dismissedIds.includes(id)) return false;
          const nameLower = b.name.toLowerCase();
          return !manualNotifs.some((m) => m.title.toLowerCase().includes(nameLower));
        })
        .map((b) => {
          const id = `auto-inst-${b.id}`;
          const existing = existingById.get(id);
          const installmentAmt =
            Math.round((b.principalAmount * (b.interestRate / 100)) / (b.tenureMonths || 12)) ||
            b.outstandingBalance ||
            b.principalAmount;
          const isUrgent =
            b.status === 'grace' ||
            b.statusLabel?.toLowerCase().includes('overdue') ||
            b.statusLabel?.toLowerCase().includes('grace');
          return {
            id,
            title: isUrgent
              ? `${b.name} Installment Due (${b.statusLabel || 'Grace Period'})`
              : `${b.name} Installment Due Soon`,
            description: `Upcoming installment of ₹${installmentAmt.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            })} is scheduled for ${b.nextDueDate || 'next cycle'}${
              b.contractType ? ` under ${b.contractType}` : ''
            }.`,
            type: isUrgent ? 'repayment_due' : 'loan_payment',
            severity: isUrgent ? 'high' : 'medium',
            timestamp: existing?.timestamp || 'Just now',
            read: existing?.read ?? false,
            actionTab: 'lending',
          };
        });

      const merged = [...autoDueNotifs, ...autoInstNotifs, ...manualNotifs];
      if (
        merged.length === prev.length &&
        merged.every(
          (m, idx) =>
            prev[idx] &&
            m.id === prev[idx].id &&
            m.title === prev[idx].title &&
            m.description === prev[idx].description &&
            m.read === prev[idx].read
        )
      ) {
        return prev;
      }
      saveLocal('wt_notifications', merged);
      return merged;
    });
  }, [payables, borrowers, isHydrating]);

  const unreadNotificationsCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  // ---------------------------------------------------------------------------
  // Dynamic Day Ledger Aggregator
  // ---------------------------------------------------------------------------
  const computeDayLedger = useCallback(
    (dateKey: string): DayLedgerComputation => {
      const todayIso = toLocalIsoDate();
      const yesterdayIso = getOffsetLocalIsoDate(-1);
      const twoDaysAgoIso = getOffsetLocalIsoDate(-2);
      const threeDaysAgoIso = getOffsetLocalIsoDate(-3);
      const fiveDaysAgoIso = getOffsetLocalIsoDate(-5);

      // 1. Calculate actual outflows for dateKey using local date fallback
      const dayExpenses = expenses.filter((e) => (e.dateKey || todayIso) === dateKey);
      const actualOutflow = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

      // Baseline inflows & settled friend returns
      const settledReturns = peerReceivables
        .filter((r) => r.status === 'received' && (r.dateKey === dateKey || (dateKey === todayIso && r.settledDate === 'Today')))
        .reduce((sum, r) => sum + r.amount, 0);

      const isZeroUser = !isDemoSessionState || expenses.length === 0;
      const baselineInflows: Record<string, number> = isZeroUser
        ? {}
        : {
            [todayIso]: 5200.0,
            [yesterdayIso]: 3800.0,
            [threeDaysAgoIso]: 4500.0,
            [fiveDaysAgoIso]: 3200.0,
          };

      const baseInflow = isZeroUser ? 0 : (baselineInflows[dateKey] ?? 0);
      const actualInflow = baseInflow + settledReturns;

      const yesterdayOutflow = isZeroUser ? 0 : dateKey === todayIso ? 1890.0 : dateKey === twoDaysAgoIso ? 2100.0 : 2850.0;
      const yesterdayInflow = isZeroUser ? 0 : dateKey === todayIso ? 3800.0 : 3000.0;

      const outflowDelta = actualOutflow - yesterdayOutflow;
      const outflowPercent = yesterdayOutflow > 0 ? Math.round((outflowDelta / yesterdayOutflow) * 100) : 0;

      const inflowDelta = actualInflow - yesterdayInflow;
      const inflowPercent = yesterdayInflow > 0 ? Math.round((inflowDelta / yesterdayInflow) * 100) : 0;

      const netVelocity = actualInflow - actualOutflow;
      const dateMeta = formatDateKeyHeading(dateKey);

      return {
        dateKey,
        dateLabel: dateMeta.label,
        formattedDate: dateMeta.formatted,
        inflow: actualInflow,
        inflowDelta,
        inflowPercent,
        yesterdayInflow,
        inflowNote: `Yesterday: ₹${yesterdayInflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })} • Consulting & Yield`,
        outflow: actualOutflow,
        outflowDelta,
        outflowPercent,
        yesterdayOutflow,
        targetCeiling: 4000.0,
        netVelocity,
      };
    },
    [expenses, peerReceivables, isDemoSessionState]
  );

  // ---------------------------------------------------------------------------
  // Global Reset & Testing
  // ---------------------------------------------------------------------------
  const addNote = async (input: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const optimistic: NoteItem = { ...input, id, createdAt: now, updatedAt: now };

    setNotes((prev) => {
      const next = [optimistic, ...prev];
      saveLocal('wt_notes', next);
      return next;
    });

    if (isDemoSessionState || !authUserIdRef.current) return;
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('notes')
        .insert({
          id,
          user_id: authUserIdRef.current,
          title: input.title,
          content: input.content,
          category: input.category,
          is_pinned: input.isPinned,
          is_alert_on: input.isAlertOn,
          is_archived: input.isArchived,
          due_date: input.dueDate ?? null,
          linked_entity_type: input.linkedEntityType ?? null,
          linked_entity_id: input.linkedEntityId ?? null,
          linked_entity_label: input.linkedEntityLabel ?? null,
        })
        .select()
        .single();
      if (!error && data) {
        setNotes((prev) => {
          const next = prev.map((n) =>
            n.id === id
              ? {
                  ...n,
                  createdAt: data.created_at,
                  updatedAt: data.updated_at,
                }
              : n
          );
          saveLocal('wt_notes', next);
          return next;
        });
      }
    } catch {}
  };

  const updateNote = async (id: string, updates: Partial<NoteItem>) => {
    const now = new Date().toISOString();
    setNotes((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, ...updates, updatedAt: now } : n));
      saveLocal('wt_notes', next);
      return next;
    });

    if (isDemoSessionState || !authUserIdRef.current) return;
    try {
      const supabase = createClient();
      await supabase
        .from('notes')
        .update({
          ...(updates.title !== undefined && { title: updates.title }),
          ...(updates.content !== undefined && { content: updates.content }),
          ...(updates.category !== undefined && { category: updates.category }),
          ...(updates.isPinned !== undefined && { is_pinned: updates.isPinned }),
          ...(updates.isAlertOn !== undefined && { is_alert_on: updates.isAlertOn }),
          ...(updates.isArchived !== undefined && { is_archived: updates.isArchived }),
          ...(updates.dueDate !== undefined && { due_date: updates.dueDate || null }),
          ...(updates.linkedEntityType !== undefined && { linked_entity_type: updates.linkedEntityType || null }),
          ...(updates.linkedEntityId !== undefined && { linked_entity_id: updates.linkedEntityId || null }),
          ...(updates.linkedEntityLabel !== undefined && { linked_entity_label: updates.linkedEntityLabel || null }),
          updated_at: now,
        })
        .eq('id', id);
    } catch {}
  };

  const deleteNote = async (id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      saveLocal('wt_notes', next);
      return next;
    });

    if (isDemoSessionState || !authUserIdRef.current) return;
    try {
      const supabase = createClient();
      await supabase.from('notes').delete().eq('id', id);
    } catch {}
  };

  const clearAllData = () => {
    setExpenses([]);
    setPayables([]);
    setBorrowers([]);
    setAssets([]);
    setPeerReceivables([]);
    setNotifications([]);
    setNotes([]);
    const p = storagePrefixRef.current;
    ['expenses', 'payables', 'borrowers', 'assets', 'peer_receivables', 'notifications', 'notes', 'merge_audit'].forEach(
      (suffix) => {
        try {
          if (p) localStorage.removeItem(`${p}${suffix}`);
          localStorage.removeItem(`wt_${suffix}`);
        } catch {}
      }
    );
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as Window & { __clearAllData?: () => void }).__clearAllData = clearAllData;
    }
  }, []);

  const resetDefaultData = () => {
    setExpenses(INITIAL_EXPENSES);
    setPayables(INITIAL_PAYABLES);
    setBorrowers(INITIAL_BORROWERS);
    setAssets(INITIAL_ASSETS);
    setPeerReceivables(INITIAL_PEER_RECEIVABLES);
    setNotifications(INITIAL_NOTIFICATIONS);
    saveLocal('wt_expenses', INITIAL_EXPENSES);
    saveLocal('wt_payables', INITIAL_PAYABLES);
    saveLocal('wt_borrowers', INITIAL_BORROWERS);
    saveLocal('wt_assets', INITIAL_ASSETS);
    saveLocal('wt_peer_receivables', INITIAL_PEER_RECEIVABLES);
    saveLocal('wt_notifications', INITIAL_NOTIFICATIONS);
  };

  const signOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    document.cookie = 'sovereign_demo_session=; path=/; max-age=0; SameSite=Lax';
    const currentUid = authUserIdRef.current;
    try {
      Object.keys(localStorage).forEach((key) => {
        // Clear demo, guest, sovereign, session privacy unlock, and legacy unscoped wt_* keys while preserving unrelated user UUID caches
        const isUidScoped = /^wt_[0-9a-f]{8}-[0-9a-f]{4}-/i.test(key);
        const isCurrentUserPrivacy = Boolean(currentUid && key.startsWith(`wt_${currentUid}_privacy_unlocked`));
        if (
          key.startsWith('sovereign_') ||
          key.startsWith('wt_demo_') ||
          key.startsWith('wt_guest_') ||
          isCurrentUserPrivacy ||
          (key.startsWith('wt_') && !isUidScoped)
        ) {
          localStorage.removeItem(key);
        }
      });
      Object.keys(window.sessionStorage).forEach((key) => {
        if (key.startsWith('wt_')) {
          window.sessionStorage.removeItem(key);
        }
      });
    } catch {}
    setIsDemoSessionState(false);
    setPrivacyModeState(true);
    authUserIdRef.current = null;
    storagePrefixRef.current = 'wt_guest_';
    // Intentional full document reload replacing history so proxy.ts re-evaluates cleared auth cookies and drops any in-memory cache
    window.location.replace('/login');
  };

  return (
    <FinanceContext.Provider
      value={{
        expenses,
        payables,
        loans,
        borrowers,
        allBorrowers,
        mergeAuditLogs,
        assets,
        peerReceivables,
        notifications,
        notes,
        userProfile,
        unreadNotificationsCount,
        isDemoSession: isDemoSessionState,
        isHydrating,
        signOut,

        activeTab,
        setActiveTab,

        activeTourId,
        tourLang,
        voiceEnabled,
        completedTours,
        startTour,
        stopTour,
        setTourLang,
        toggleVoiceEnabled,
        markTourCompleted,

        privacyMode,
        setPrivacyMode,
        togglePrivacyMode,
        requestRevealPrivacy,
        isPrivacyModalOpen,
        openPrivacyModal,
        closePrivacyModal,
        privacyPin,
        setPrivacyPin,
        verifyPrivacyPin,
        verifyAccountPassword,

        isModalOpen,
        modalType,
        modalInitialData,
        openModal,
        closeModal,

        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,

        isSearchModalOpen,
        openSearchModal,
        closeSearchModal,

        isNotificationsDrawerOpen,
        openNotificationsDrawer,
        closeNotificationsDrawer,

        isCollapsed,
        setIsCollapsed,
        toggleSidebar,

        addExpense,
        updateExpense,
        deleteExpense,
        importExpenses,

        addPayable,
        updatePayable,
        settlePayable,
        recordPayout: settlePayable,
        deletePayable,

        addLoan,
        addBorrower,
        recordLoanRepayment,
        addLoanAdvance,
        addAdvanceToBorrower,
        mergeBorrowers,
        unmergeBorrower,
        addLoanDocument,
        updateBorrowerProfile,
        toggleBorrowerPaid,

        addAsset,
        updateAsset,
        updateAssetValuation,
        deleteAsset,

        addPeerReceivable,
        updatePeerReceivable,
        markReceivableReceived,
        settlePeerReceivables,

        markNotificationRead,
        markAllNotificationsRead,
        dismissNotification,

        addNote,
        updateNote,
        deleteNote,
        notesPreFilter,
        setNotesPreFilter,
        openNotesForEntity,

        computeDayLedger,

        clearAllData,
        resetDefaultData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}
