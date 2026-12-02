/* Central option catalogues. Keeping them in one module makes the future
   API/MongoDB layer trivial to keep in sync. */

export const SERVICE_CATEGORIES = [
  'Website Development',
  'E-commerce Website',
  'Catalogue Designing',
  'Mobile Application Development',
  'Custom Software Development',
  'Web Application Development',
  'SEO Services',
  'Digital Marketing',
  'Graphic Designing',
  'Website Maintenance',
  'Other Services',
];

export const CLIENT_STATUSES = ['Active', 'Inactive', 'Potential'];

export const CLIENT_SOURCES = [
  'Referral',
  'Instagram',
  'Website',
  'LinkedIn',
  'Direct',
  'Other',
];

export const INDUSTRIES = [
  'Retail & E-commerce',
  'Education & Training',
  'Healthcare & Clinics',
  'Real Estate',
  'Manufacturing',
  'Professional Services',
  'Hospitality & Travel',
  'Finance & Accounting',
  'NGO & Non-profit',
  'Media & Publishing',
  'Local Business',
  'Technology',
  'Other',
];

export const COMMUNICATION_PREFERENCES = [
  'Email',
  'Phone Call',
  'WhatsApp',
  'SMS',
  'In Person Meeting',
];

/* ---------------- Client acquisition (source & reference tracking) ------- */
export const ACQUISITION_SOURCES = [
  'Personal Reference',
  'Existing Client Reference',
  'Friend / Family Reference',
  'Business Partner Reference',
  'LinkedIn Outreach',
  'Instagram Outreach',
  'Facebook Outreach',
  'WhatsApp Enquiry',
  'Website Enquiry',
  'Google Search',
  'Google Business Profile',
  'Direct Approach / Cold Outreach',
  'Walk-in / Direct Meeting',
  'Freelance Marketplace',
  'Advertisement',
  'Other',
];

export const REFERENCE_SOURCES = [
  'Personal Reference',
  'Existing Client Reference',
  'Friend / Family Reference',
  'Business Partner Reference',
];

export const OUTREACH_SOURCES = [
  'LinkedIn Outreach',
  'Instagram Outreach',
  'Facebook Outreach',
  'WhatsApp Enquiry',
  'Direct Approach / Cold Outreach',
];

export const SOCIAL_SOURCES = ['Instagram Outreach', 'Facebook Outreach', 'LinkedIn Outreach'];

export const WEBSITE_SOURCES = ['Website Enquiry', 'Google Search', 'Google Business Profile'];

export const ACQUISITION_GROUPS = [
  { key: 'all', label: 'All Sources', sources: [] },
  { key: 'reference', label: 'Personal References', sources: REFERENCE_SOURCES },
  {
    key: 'existing-client',
    label: 'Existing Client References',
    sources: ['Existing Client Reference'],
  },
  { key: 'social', label: 'Social Media', sources: SOCIAL_SOURCES },
  { key: 'outreach', label: 'Direct Outreach', sources: OUTREACH_SOURCES },
  { key: 'website', label: 'Website Enquiries', sources: WEBSITE_SOURCES },
];

export const REFERENCE_RELATIONSHIPS = [
  'Friend',
  'Family',
  'Existing Client',
  'Business Associate',
  'Professional Contact',
  'Other',
];

export const OUTREACH_PLATFORMS = [
  'LinkedIn',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'Email',
  'Phone Call',
  'Website Form',
  'Walk-in',
  'Other',
];

export const OUTREACH_METHODS = ['Call', 'WhatsApp', 'Email', 'LinkedIn Message', 'In-person'];

export const LEAD_STATUSES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Meeting Scheduled',
  'Quotation Sent',
  'Negotiation',
  'Converted to Client',
  'Not Interested',
  'Lost',
];

/* ---------------- Projects ---------------- */
export const PROJECT_STATUSES = [
  'New',
  'Planning',
  'In Progress',
  'Waiting for Client',
  'On Hold',
  'Under Review',
  'Completed',
  'Cancelled',
];

export const ACTIVE_PROJECT_STATUSES = ['New', 'Planning', 'In Progress', 'Waiting for Client', 'On Hold', 'Under Review'];

export const PROJECT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const TASK_STATUSES = ['To Do', 'In Progress', 'Completed', 'Blocked'];

export const WEBSITE_MILESTONES = [
  'Requirement Collection',
  'UI/UX Design',
  'Frontend Development',
  'Backend Development',
  'Testing',
  'Client Approval',
  'Deployment',
  'Final Handover',
];

/* ---------------- Payments ---------------- */
export const PAYMENT_TYPES = ['Advance', 'Installment', 'Final', 'Refund', 'Adjustment'];
export const PAYMENT_MODES = ['UPI', 'Bank Transfer', 'Cash', 'Card', 'Other'];
export const PAYMENT_STATUSES = ['Success', 'Pending', 'Failed', 'Cancelled'];
export const PAYMENT_STATE_LABELS = ['Unpaid', 'Partially Paid', 'Fully Paid', 'Overdue', 'Refunded'];

/* ---------------- Domains & hosting ---------------- */
export const DOMAIN_STATUSES = ['Active', 'Expiring Soon', 'Expired', 'Renewed', 'Cancelled'];
export const HOSTING_STATUSES = ['Active', 'Expiring Soon', 'Expired', 'Renewed', 'Cancelled'];
export const OWNERSHIP_OPTIONS = ['Client', 'Eklakshya', 'Other'];
export const RENEWAL_RESPONSIBILITY = ['Client', 'Eklakshya', 'Shared'];
export const SERVER_TYPES = ['Shared', 'VPS', 'Dedicated', 'Cloud', 'Other'];
export const AUTO_RENEWAL_OPTIONS = ['Yes', 'No'];

/* ---------------- Quotations & invoices ---------------- */
export const QUOTATION_STATUSES = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'];
export const INVOICE_STATUSES = ['Draft', 'Unpaid', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled'];

/* ---------------- Maintenance & AMC ---------------- */
export const AMC_SERVICE_TYPES = [
  'Website Maintenance',
  'Server Maintenance',
  'Technical Support',
  'SEO Retainer',
  'Software Maintenance',
  'Other Recurring Service',
];

export const BILLING_FREQUENCIES = ['Monthly', 'Quarterly', 'Half Yearly', 'Annually', 'One-time'];
export const RENEWAL_STATUSES = ['Active', 'Renewed', 'Expired', 'Cancelled'];
export const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const TICKET_STATUSES = ['Open', 'In Progress', 'Waiting on Client', 'Resolved', 'Closed'];

/* ---------------- Expenses ---------------- */
export const EXPENSE_CATEGORIES = [
  'Domain Purchase',
  'Hosting / Server',
  'Software Subscription',
  'Third-Party API',
  'Design Resources',
  'Outsourcing',
  'Marketing',
  'Travel',
  'Other',
];

export const EXPENSE_PAYMENT_MODES = ['UPI', 'Bank Transfer', 'Cash', 'Card', 'Other'];

/* ---------------- Follow-ups ---------------- */
export const FOLLOWUP_TYPES = [
  'New Client Enquiry',
  'Quotation Follow-up',
  'Payment Follow-up',
  'Project Approval',
  'Content Collection',
  'Delivery Follow-up',
  'Renewal Follow-up',
  'General Discussion',
];

export const FOLLOWUP_STATUSES = ['Pending', 'Completed', 'Cancelled'];
export const FOLLOWUP_METHODS = ['Call', 'WhatsApp', 'Email', 'Meeting', 'SMS', 'Other'];

/* ---------------- Documents ---------------- */
export const DOCUMENT_CATEGORIES = [
  'Agreement',
  'Quotation',
  'Invoice',
  'Payment Receipt',
  'Project Requirement',
  'Design File',
  'Client Asset',
  'Other Document',
];

/* ---------------- Notifications ---------------- */
export const NOTIFICATION_TYPES = {
  PAYMENT_DUE: 'Payment Due',
  PAYMENT_OVERDUE: 'Payment Overdue',
  PROJECT_DELIVERY: 'Project Delivery Approaching',
  PROJECT_OVERDUE: 'Project Overdue',
  DOMAIN_EXPIRY: 'Domain Expiry',
  HOSTING_EXPIRY: 'Hosting Expiry',
  SSL_EXPIRY: 'SSL Expiry',
  AMC_RENEWAL: 'AMC Renewal',
  FOLLOWUP: 'Follow-up Reminder',
};

export const DEFAULT_REMINDER_THRESHOLDS = {
  domain: [90, 30, 15, 7, 0],
  hosting: [90, 30, 15, 7, 0],
  ssl: [30, 15, 7, 0],
  amc: [30, 15, 7, 0],
  projectDelivery: [7, 3, 1],
  payment: [7, 3, 0],
};

export const DEFAULT_SETTINGS = {
  business: {
    name: 'Eklakshya Solutions',
    email: 'hello@eklakshyasolutions.in',
    phone: '+91 90000 00000',
    address: 'Eklakshya Solutions, Business Address Line, City, State - 000000',
    website: 'https://eklakshyasolutions.in',
    gstin: '',
    logo: '/full-logo.webp',
  },
  app: {
    currency: 'INR',
    currencySymbol: '₹',
    dateFormat: 'DD MMM YYYY',
    financialYear: '2025-26',
    defaultPaymentTerms: '50% advance on confirmation, balance on delivery and handover.',
    defaultTaxPercent: 18,
    taxLabel: 'GST',
    prefixes: {
      client: 'CL',
      project: 'PR',
      task: 'TSK',
      payment: 'PAY',
      domain: 'DOM',
      hosting: 'HST',
      quotation: 'QT',
      invoice: 'INV',
      amc: 'AMC',
      ticket: 'TKT',
      expense: 'EXP',
      followup: 'FU',
      document: 'DOC',
      reference: 'REF',
    },
  },
  reminders: DEFAULT_REMINDER_THRESHOLDS,
  serviceCategories: [...SERVICE_CATEGORIES],
  acquisition: {
    customSources: [],
    referenceSources: [...REFERENCE_SOURCES],
    outreachSources: [...OUTREACH_SOURCES],
  },
};

export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'FaTachometerAlt' },
      { to: '/clients', label: 'Clients', icon: 'FaUsers', badgeKey: 'clients' },
      { to: '/projects', label: 'Projects & Services', icon: 'FaProjectDiagram', badgeKey: 'activeProjects' },
      { to: '/payments', label: 'Payments', icon: 'FaWallet', badgeKey: 'pendingPayments' },
      { to: '/domains', label: 'Domains & Hosting', icon: 'FaServer' },
      { to: '/quotations', label: 'Quotations', icon: 'FaFileInvoiceDollar' },
      { to: '/invoices', label: 'Invoices', icon: 'FaReceipt' },
      { to: '/maintenance', label: 'Maintenance & AMC', icon: 'FaTools' },
      { to: '/expenses', label: 'Expenses', icon: 'FaRupeeSign' },
      { to: '/follow-ups', label: 'Follow-ups & Reminders', icon: 'FaBell' },
      { to: '/documents', label: 'Documents', icon: 'FaFolderOpen' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/master-data', label: 'Master Data', icon: 'FaTable' },
      { to: '/acquisition', label: 'Client Acquisition', icon: 'FaRoute' },
      { to: '/reports', label: 'Reports & Analytics', icon: 'FaChartLine' },
      { to: '/settings', label: 'Settings', icon: 'FaCog' },
    ],
  },
];
