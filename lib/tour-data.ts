export type TourLang = 'en' | 'te';

export interface TourStep {
  selector: string;
  title: { en: string; te: string };
  body: { en: string; te: string };
  audio: { en: string; te: string };
}

export interface ModuleTour {
  id: string;
  name: { en: string; te: string };
  tab: string;
  completionAudio: { en: string; te: string };
  steps: TourStep[];
}

export const TOUR_UI_TEXT = {
  en: {
    docLabel: 'Documentation',
    guideTitle: 'User Guide',
    guideSubtitle: 'Click any module card below to launch its live floating interactive tour.',
    backToOverview: 'Back to Overview',
    alsoTourAssets: '+ Also tour Total Assets & Holdings →',
    startTour: 'Start Interactive Tour',
    completedBadge: '✓ Completed',
    stepOf: (i: number, total: number) => `Step ${i} of ${total}`,
    skip: 'Skip',
    prev: '← Prev',
    next: 'Next →',
    finish: 'Finish ✓',
    completionKicker: 'Module Tour Completed',
    completionTitle: (name: string) => `You've completed the ${name} tour!`,
    completionSub: 'You now know how to navigate and use this module with confidence.',
    restartBtn: '↺ Restart Tour',
    returnGuideBtn: 'Return to User Guide',
    exploreBtn: 'Explore App',
    voiceOn: 'Voice On',
    voiceOff: 'Voice Off',
    speaking: 'Speaking...',
    replayVoice: 'Replay',
    muteVoice: 'Mute',
    unmuteVoice: 'Unmute',
  },
  te: {
    docLabel: 'డాక్యుమెంటేషన్',
    guideTitle: 'యూజర్ గైడ్',
    guideSubtitle: 'లైవ్ ఫ్లోటింగ్ ఇంటరాక్టివ్ టూర్ ప్రారంభించడానికి కింద ఉన్న ఏదైనా మాడ్యూల్ కార్డ్‌పై క్లిక్ చేయండి.',
    backToOverview: 'ఓవర్‌వ్యూకు వెళ్ళండి',
    alsoTourAssets: '+ మొత్తం ఆస్తులు & హోల్డింగ్స్ టూర్ చూడండి →',
    startTour: 'ఇంటరాక్టివ్ టూర్ ప్రారంభించండి',
    completedBadge: '✓ పూర్తయింది',
    stepOf: (i: number, total: number) => `దశ ${i} / ${total}`,
    skip: 'దాటవేయి',
    prev: '← వెనుకకు',
    next: 'తదుపరి →',
    finish: 'పూర్తయింది ✓',
    completionKicker: 'మాడ్యూల్ టూర్ పూర్తయింది',
    completionTitle: (name: string) => `మీరు ${name} టూర్‌ను పూర్తి చేశారు!`,
    completionSub: 'ఇప్పుడు మీరు ఈ మాడ్యూల్‌ను సులభంగా మరియు నమ్మకంగా ఉపయోగించగలరు.',
    restartBtn: '↺ మళ్ళీ ప్రారంభించండి',
    returnGuideBtn: 'యూజర్ గైడ్‌కు వెళ్ళండి',
    exploreBtn: 'యాప్‌ను చూడండి',
    voiceOn: 'వాయిస్ ఆన్',
    voiceOff: 'వాయిస్ ఆఫ్',
    speaking: 'వివరిస్తోంది...',
    replayVoice: 'మళ్ళీ వినండి',
    muteVoice: 'మ్యూట్',
    unmuteVoice: 'అన్‌మ్యూట్',
  },
} as const;

export const MODULE_TOURS: Record<string, ModuleTour> = {
  'instant-view': {
    id: 'instant-view',
    name: { en: 'Instant View', te: 'ఇన్‌స్టంట్ వ్యూ (Instant View)' },
    tab: 'instant-view',
    completionAudio: {
      en: '/audio/tour/en_instant_complete.mp3',
      te: '/audio/tour/te_instant_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="instant-kpis"]',
        title: { en: 'Today at a Glance (Live KPIs)', te: 'ఈరోజు సారాంశం (Live KPIs)' },
        body: {
          en: 'See your To Collect Today, To Pay Today, and Instant Cash (T+0) coverage ratio in one glance. Click any card to jump to that module.',
          te: 'ఈరోజు రావలసినవి, చెల్లించాల్సినవి మరియు తక్షణ నగదు కవరేజీని ఒకే చోట చూడండి. ఏ కార్డునైనా క్లిక్ చేసి ఆ పేజీకి వెళ్ళవచ్చు.',
        },
        audio: {
          en: '/audio/tour/en_instant_0.mp3',
          te: '/audio/tour/te_instant_0.mp3',
        },
      },
      {
        selector: '[data-tour="instant-payables"]',
        title: { en: 'Bills & Payables Due Soon', te: 'త్వరలో చెల్లించాల్సిన బిల్లులు' },
        body: {
          en: 'Review urgent vendor bills and scheduled ACH items, and click Settle Now to pay and record them directly without leaving Instant View.',
          te: 'తక్షణమే చెల్లించాల్సిన బిల్లులను చూసి, పేజీ మారకుండానే ఇక్కడి నుండే Settle Now క్లిక్ చేసి పూర్తి చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_instant_1.mp3',
          te: '/audio/tour/te_instant_1.mp3',
        },
      },
      {
        selector: '[data-tour="instant-collections"]',
        title: { en: 'Collections & Interest Due Today', te: 'ఈరోజు రావలసిన వడ్డీ & అడ్వాన్సులు' },
        body: {
          en: 'Track borrower interest installments and friend advances due today, call or open their dossier, and click Mark Received in one tap.',
          te: 'ఈరోజు రావలసిన రుణ వాయిదాలు మరియు స్నేహితుల అడ్వాన్సులను చూసి, ఒక్క క్లిక్‌తో Mark Received నమోదు చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_instant_2.mp3',
          te: '/audio/tour/te_instant_2.mp3',
        },
      },
      {
        selector: '[data-tour="instant-pulse"]',
        title: { en: "Today's Cash Pulse & Ledger", te: 'ఈరోజు క్యాష్ పల్స్ & లెడ్జర్' },
        body: {
          en: 'Monitor today’s inflow vs outflow, daily spending target progress, and latest entries, or tap + Log Expense anytime.',
          te: 'ఈరోజు ఆదాయం vs ఖర్చు, రోజువారీ ఖర్చు లక్ష్యం మరియు తాజా లావాదేవీలను ఇక్కడ గమనించండి.',
        },
        audio: {
          en: '/audio/tour/en_instant_3.mp3',
          te: '/audio/tour/te_instant_3.mp3',
        },
      },
    ],
  },
  overview: {
    id: 'overview',
    name: { en: 'Overview & Net Worth', te: 'ఓవర్‌వ్యూ & నెట్ వర్త్' },
    tab: 'overview',
    completionAudio: {
      en: '/audio/tour/en_overview_complete.mp3',
      te: '/audio/tour/te_overview_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="ov-quick-actions"]',
        title: { en: 'Instant Quick Actions', te: 'త్వరిత చర్యలు (Quick Actions)' },
        body: {
          en: 'Record an expense, log a debit or credit, or lend money directly from the top of your dashboard without switching pages.',
          te: 'పేజీ మారకుండానే నేరుగా డ్యాష్‌బోర్డ్ పైనుంచి కొత్త ఖర్చు, డెబిట్/క్రెడిట్ లేదా రుణాన్ని నమోదు చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_overview_0.mp3',
          te: '/audio/tour/te_overview_0.mp3',
        },
      },
      {
        selector: '[data-tour="ov-assets-card"]',
        title: { en: 'Total Assets & Liquidity Reserve', te: 'మొత్తం ఆస్తులు & లిక్విడిటీ రిజర్వ్' },
        body: {
          en: 'Monitor your total property and holdings alongside the Liquidity Reserve bar showing how much of your wealth is immediately liquid.',
          te: 'మీ మొత్తం ఆస్తులను మరియు తక్షణమే అందుబాటులో ఉన్న నగదు శాతాన్ని ఇక్కడ చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_overview_1.mp3',
          te: '/audio/tour/te_overview_1.mp3',
        },
      },
      {
        selector: '[data-tour="ov-debts-card"]',
        title: { en: 'Money You Owe & Due Soon Alerts', te: 'చెల్లించాల్సిన అప్పులు & గడువు అలర్ట్స్' },
        body: {
          en: 'Active liabilities and upcoming obligations from Payables and Dues appear here automatically so nothing slips past a due date.',
          te: 'రాబోయే బిల్లులు మరియు అప్పుల వివరాలు ఇక్కడ ఆటోమేటిక్‌గా కనిపిస్తాయి, కాబట్టి ఏ గడువు తేదీనీ మిస్ కారు.',
        },
        audio: {
          en: '/audio/tour/en_overview_2.mp3',
          te: '/audio/tour/te_overview_2.mp3',
        },
      },
      {
        selector: '[data-tour="ov-cash-pulse"]',
        title: { en: 'Daily Cash Pulse', te: 'రోజువారీ నగదు ప్రవాహం (Daily Cash Pulse)' },
        body: {
          en: "Compare Today's Inflow against Today's Outflow in real time as transactions are logged.",
          te: 'ఈరోజు వచ్చిన ఆదాయం మరియు ఖర్చులను రియల్ టైమ్‌లో పోల్చి చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_overview_3.mp3',
          te: '/audio/tour/te_overview_3.mp3',
        },
      },
      {
        selector: '[data-tour="ov-log-recoverable"]',
        title: { en: 'Log Recoverable Advances', te: 'రికవరబుల్ అడ్వాన్స్ నమోదు' },
        body: {
          en: 'Use "+ Log Recoverable" anytime to record and track money owed back to you.',
          te: 'మీకు రావలసిన అడ్వాన్సులను నమోదు చేసి ట్రాక్ చేయడానికి "+ Log Recoverable" బటన్‌ను ఉపయోగించండి.',
        },
        audio: {
          en: '/audio/tour/en_overview_4.mp3',
          te: '/audio/tour/te_overview_4.mp3',
        },
      },
    ],
  },
  expenses: {
    id: 'expenses',
    name: { en: 'Expense Notebook', te: 'ఖర్చుల నోట్‌బుక్' },
    tab: 'expenses',
    completionAudio: {
      en: '/audio/tour/en_expenses_complete.mp3',
      te: '/audio/tour/te_expenses_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="exp-input"]',
        title: { en: 'Natural Language Expense Input', te: 'సులభమైన ఖర్చు నమోదు బాక్స్' },
        body: {
          en: 'Type spending naturally, like "420 at Cafe via UPI", and Personal Tracker parses the description and amount automatically.',
          te: '"420 at Cafe via UPI" వంటి సాధారణ వాక్యంలో ఖర్చును టైప్ చేయండి, వివరాలు మరియు మొత్తం ఆటోమేటిక్‌గా గుర్తించబడతాయి.',
        },
        audio: {
          en: '/audio/tour/en_expenses_0.mp3',
          te: '/audio/tour/te_expenses_0.mp3',
        },
      },
      {
        selector: '[data-tour="exp-categories"]',
        title: { en: 'Select a Quick Category', te: 'కేటగిరీని ఎంచుకోండి' },
        body: {
          en: 'Choose any suggested category chip to tag your expense for accurate spending analytics.',
          te: 'ఖర్చును సరిగ్గా వర్గీకరించడానికి ఏదైనా ఒక కేటగిరీపై క్లిక్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_expenses_1.mp3',
          te: '/audio/tour/te_expenses_1.mp3',
        },
      },
      {
        selector: '[data-tour="exp-save-btn"]',
        title: { en: 'Save to Your Ledger', te: 'లెడ్జర్‌లో సేవ్ చేయండి' },
        body: {
          en: 'Click "Save Expense" to record this entry immediately into your verified Expense Notebook.',
          te: 'ఈ ఖర్చును మీ లైవ్ ఎక్స్‌పెన్స్ నోట్‌బుక్‌లో సేవ్ చేయడానికి "Save Expense" పై క్లిక్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_expenses_2.mp3',
          te: '/audio/tour/te_expenses_2.mp3',
        },
      },
      {
        selector: '[data-tour="exp-ledger"]',
        title: { en: 'Review & Export Your Notebook', te: 'నోట్‌బుక్ పరిశీలన & ఎక్స్‌పోర్ట్' },
        body: {
          en: 'Filter transactions by date or category, inspect previous days, or export PDF and CSV/Excel folios anytime.',
          te: 'తేదీ లేదా కేటగిరీ వారీగా ఖర్చులను ఫిల్టర్ చేయండి మరియు ఎప్పుడైనా PDF లేదా CSV ఎక్స్‌పోర్ట్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_expenses_3.mp3',
          te: '/audio/tour/te_expenses_3.mp3',
        },
      },
    ],
  },
  payables: {
    id: 'payables',
    name: { en: 'Payables & Dues', te: 'చెల్లించాల్సిన బిల్లులు' },
    tab: 'payables',
    completionAudio: {
      en: '/audio/tour/en_payables_complete.mp3',
      te: '/audio/tour/te_payables_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="pay-add-btn"]',
        title: { en: 'Create a Payment Obligation', te: 'కొత్త బిల్లును జోడించండి' },
        body: {
          en: 'Click "+ Add Bill" to schedule a new upcoming bill, EMI, or vendor payment with a due date.',
          te: 'గడువు తేదీతో కొత్త బిల్లు లేదా EMI ని షెడ్యూల్ చేయడానికి "+ Add Bill" పై క్లిక్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_payables_0.mp3',
          te: '/audio/tour/te_payables_0.mp3',
        },
      },
      {
        selector: '[data-tour="pay-list"]',
        title: { en: 'Accounts Payable Master Ledger', te: 'బాకీ ఉన్న బిల్లుల జాబితా' },
        body: {
          en: 'All scheduled bills are tracked with status badges and settlement actions. Updates sync directly with Overview.',
          te: 'షెడ్యూల్ చేసిన అన్ని బిల్లులు వాటి గడువు తేదీలు మరియు సెటిల్‌మెంట్ ఆప్షన్లతో ఇక్కడ కనిపిస్తాయి.',
        },
        audio: {
          en: '/audio/tour/en_payables_1.mp3',
          te: '/audio/tour/te_payables_1.mp3',
        },
      },
    ],
  },
  lending: {
    id: 'lending',
    name: { en: 'Loans & Interest Ledger', te: 'రుణాలు & వడ్డీ లెడ్జర్' },
    tab: 'lending',
    completionAudio: {
      en: '/audio/tour/en_lending_complete.mp3',
      te: '/audio/tour/te_lending_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="loan-summary"]',
        title: { en: 'Principal & Live Interest Metrics', te: 'అసలు & వడ్డీ వివరాలు' },
        body: {
          en: 'Track total lent principal, monthly interest inflow, active borrowers, and repayment rate at a glance.',
          te: 'మొత్తం ఇచ్చిన అసలు, నెలవారీ వడ్డీ ఆదాయం మరియు రిపేమెంట్ రేటును ఇక్కడ చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_lending_0.mp3',
          te: '/audio/tour/te_lending_0.mp3',
        },
      },
      {
        selector: '[data-tour="loan-mode-toggle"]',
        title: { en: 'Compare Simple vs Compound Interest', te: 'సాధారణ vs చక్రవడ్డీని పోల్చండి' },
        body: {
          en: 'Switch between Simple and Compound interest in the calculator to preview exact accrued interest and download branded PDF schedules.',
          te: 'సాధారణ మరియు చక్రవడ్డీ మధ్య మారి ఖచ్చితమైన వడ్డీని చూడండి మరియు బ్రాండెడ్ PDF డౌన్‌లోడ్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_lending_1.mp3',
          te: '/audio/tour/te_lending_1.mp3',
        },
      },
      {
        selector: '[data-tour="loan-directory"]',
        title: { en: 'People You Lent Money To', te: 'రుణగ్రహీతల జాబితా' },
        body: {
          en: 'Manage every borrower agreement, mark repayments as paid, and open detailed schedules from this ledger.',
          te: 'ప్రతి రుణగ్రహీత వివరాలను నిర్వహించండి, చెల్లింపులను నమోదు చేయండి మరియు పూర్తి షెడ్యూల్ చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_lending_2.mp3',
          te: '/audio/tour/te_lending_2.mp3',
        },
      },
    ],
  },
  privacy: {
    id: 'privacy',
    name: { en: 'Privacy Mode & Security', te: 'ప్రైవసీ మోడ్ & సెక్యూరిటీ' },
    tab: 'overview',
    completionAudio: {
      en: '/audio/tour/en_privacy_complete.mp3',
      te: '/audio/tour/te_privacy_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="ov-assets-card"]',
        title: { en: 'Sensitive ₹ Figures Masked by Default', te: 'ముఖ్యమైన ₹ విలువలు సురక్షితంగా దాచబడతాయి' },
        body: {
          en: 'Privacy Mode hides net worth, inflows, and debts behind dots so you can open Personal Tracker safely anywhere.',
          te: 'ప్రైవసీ మోడ్ మీ ఆస్తులు మరియు అప్పులను చుక్కలతో దాచి ఉంచుతుంది, కాబట్టి ఎక్కడైనా యాప్‌ను సురక్షితంగా తెరవవచ్చు.',
        },
        audio: {
          en: '/audio/tour/en_privacy_0.mp3',
          te: '/audio/tour/te_privacy_0.mp3',
        },
      },
      {
        selector: '[data-tour="sidebar-privacy-card"]',
        title: { en: 'Unlock Temporarily Anytime', te: 'ఎప్పుడైనా తాత్కాలికంగా అన్‌లాక్ చేయండి' },
        body: {
          en: 'Use the Privacy Mode toggle in the sidebar footer to unlock with your Privacy PIN or account password.',
          te: 'మీ ప్రైవసీ PIN లేదా అకౌంట్ పాస్‌వర్డ్‌తో అన్‌లాక్ చేయడానికి సైడ్‌బార్‌లోని ప్రైవసీ మోడ్ బటన్‌ను ఉపయోగించండి.',
        },
        audio: {
          en: '/audio/tour/en_privacy_1.mp3',
          te: '/audio/tour/te_privacy_1.mp3',
        },
      },
      {
        selector: '[data-tour="header-privacy-eye"]',
        title: { en: 'One-Click Quick Lock Anywhere', te: 'ఎక్కడి నుండైనా ఒకే క్లిక్‌తో లాక్ చేయండి' },
        body: {
          en: 'From any module in Personal Tracker, tap this top-bar eye icon to mask or reveal your balances immediately.',
          te: 'యాప్‌లో ఏ పేజీలో ఉన్నా, పైభాగంలోని ఈ కంటి ఐకాన్‌పై క్లిక్ చేసి తక్షణమే స్క్రీన్‌ను లాక్ లేదా అన్‌లాక్ చేయవచ్చు.',
        },
        audio: {
          en: '/audio/tour/en_privacy_2.mp3',
          te: '/audio/tour/te_privacy_2.mp3',
        },
      },
    ],
  },
  assets: {
    id: 'assets',
    name: { en: 'Total Assets & Holdings', te: 'మొత్తం ఆస్తులు & హోల్డింగ్స్' },
    tab: 'assets',
    completionAudio: {
      en: '/audio/tour/en_assets_complete.mp3',
      te: '/audio/tour/te_assets_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="assets-breakdown"]',
        title: { en: 'Portfolio Net Worth & Holdings', te: 'మొత్తం ఆస్తులు & పోర్ట్‌ఫోలియో' },
        body: {
          en: 'View your total portfolio valuation, blended yield, and liquid vs fixed holdings in one executive register.',
          te: 'మీ మొత్తం పోర్ట్‌ఫోలియో విలువ, రాబడి మరియు లిక్విడ్ vs స్థిర ఆస్తులను ఒకే చోట చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_assets_0.mp3',
          te: '/audio/tour/te_assets_0.mp3',
        },
      },
      {
        selector: '[data-tour="assets-add-btn"]',
        title: { en: 'Register New Asset', te: 'కొత్త ఆస్తిని నమోదు చేయండి' },
        body: {
          en: 'Click "Register New Asset" anytime to add bank deposits, bullion, or property. Your Overview net worth updates live.',
          te: 'బ్యాంక్ డిపాజిట్లు, బంగారం లేదా ఆస్తులను జోడించడానికి "Register New Asset" పై క్లిక్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_assets_1.mp3',
          te: '/audio/tour/te_assets_1.mp3',
        },
      },
    ],
  },
  'help-support': {
    id: 'help-support',
    name: { en: 'Help & Support', te: 'సహాయం & మద్దతు (Help & Support)' },
    tab: 'help-support',
    completionAudio: {
      en: '/audio/tour/en_help_complete.mp3',
      te: '/audio/tour/te_help_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="help-cards"]',
        title: { en: 'Self-Service & Direct Support', te: 'సహాయం & మద్దతు కేంద్రాలు' },
        body: {
          en: 'Find quick guidance on resetting your Privacy PIN, exporting PDF or Excel ledgers, and reaching direct support.',
          te: 'ప్రైవసీ PIN రీసెట్, PDF లేదా Excel ఎక్స్‌పోర్ట్ మరియు డైరెక్ట్ సపోర్ట్ వివరాలను ఇక్కడ చూడండి.',
        },
        audio: {
          en: '/audio/tour/en_help_0.mp3',
          te: '/audio/tour/te_help_0.mp3',
        },
      },
    ],
  },
  'release-notes': {
    id: 'release-notes',
    name: { en: "What's New", te: 'కొత్త అప్‌డేట్స్ (Release Notes)' },
    tab: 'release-notes',
    completionAudio: {
      en: '/audio/tour/en_whatsnew_complete.mp3',
      te: '/audio/tour/te_whatsnew_complete.mp3',
    },
    steps: [
      {
        selector: '[data-tour="whats-new-versions"]',
        title: { en: 'Version History & Releases', te: 'వెర్షన్ చరిత్ర & అప్‌డేట్స్' },
        body: {
          en: 'Browse every Personal Tracker release version here to inspect new features, security upgrades, and improvements.',
          te: 'ప్రతి కొత్త ఫీచర్, సెక్యూరిటీ అప్‌గ్రేడ్ మరియు మార్పులను చూడటానికి ఇక్కడ వెర్షన్లను ఎంచుకోండి.',
        },
        audio: {
          en: '/audio/tour/en_whatsnew_0.mp3',
          te: '/audio/tour/te_whatsnew_0.mp3',
        },
      },
      {
        selector: '[data-tour="whats-new-focus"]',
        title: { en: 'Focus Reading Mode', te: 'ఫోకస్ రీడింగ్ మోడ్' },
        body: {
          en: 'Click Focus anytime to expand the release notes full-width for distraction-free reading.',
          te: 'రిలీజ్ నోట్స్‌ను పూర్తి వెడల్పులో చదవడానికి ఎప్పుడైనా ఫోకస్ బటన్‌పై క్లిక్ చేయండి.',
        },
        audio: {
          en: '/audio/tour/en_whatsnew_1.mp3',
          te: '/audio/tour/te_whatsnew_1.mp3',
        },
      },
    ],
  },
  notes: {
    id: 'notes',
    name: { en: 'Notes & Memos', te: 'నోట్స్ & మెమోలు' },
    tab: 'notes',
    completionAudio: {
      en: '',
      te: '',
    },
    steps: [
      {
        selector: '[data-tour="notes-toolbar"]',
        title: { en: 'Filter & Organize Financial Notes', te: 'ఆర్థిక నోట్స్ వడపోత & నిర్వహణ' },
        body: {
          en: 'Filter pinned follow-ups, bills, tax notes, or linked borrower reminders from one organized workspace.',
          te: 'పిన్ చేసిన ఫాలో-అప్‌లు, బిల్లులు, పన్ను నోట్స్ లేదా రుణగ్రహీత రిమైండర్‌లను ఇక్కడే ఫిల్టర్ చేయండి.',
        },
        audio: {
          en: '',
          te: '',
        },
      },
    ],
  },
};
