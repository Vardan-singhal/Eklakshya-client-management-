'use client';

import BrandLogo from '../ui/BrandLogo';

import { useLocation, useNavigate } from 'react-router-dom';
import {
  FaBars,
  FaCog,
  FaFileInvoiceDollar,
  FaRupeeSign,
  FaSignOutAlt,
  FaTable,
  FaPlus,
  FaProjectDiagram,
  FaUserPlus,
  FaWallet,
} from 'react-icons/fa';
import { useUi } from '../../context/UiContext';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import GlobalSearch from './GlobalSearch';
import NotificationCenter from './NotificationCenter';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu';
import { formatDate } from '../../lib/format';

const TITLES = [
  ['/dashboard', 'Dashboard', 'Business overview'],
  ['/clients', 'Clients', 'Client directory'],
  ['/projects', 'Projects & Services', 'Delivery pipeline'],
  ['/payments', 'Payments', 'Transactions & receivables'],
  ['/domains', 'Domains & Hosting', 'Renewals & expiry tracker'],
  ['/quotations', 'Quotations', 'Proposals & pricing'],
  ['/invoices', 'Invoices', 'Billing & collections'],
  ['/maintenance', 'Maintenance & AMC', 'Retainers & support'],
  ['/expenses', 'Expenses', 'Business spend'],
  ['/follow-ups', 'Follow-ups & Reminders', 'Client outreach'],
  ['/documents', 'Documents', 'Agreements & files'],
  ['/master-data', 'Master Data', 'Complete records table'],
  ['/acquisition', 'Client Acquisition', 'Sources & references'],
  ['/reports', 'Reports & Analytics', 'Insights & exports'],
  ['/settings', 'Settings', 'Configuration'],
];

function resolveTitle(pathname) {
  if (pathname.startsWith('/clients/')) return ['Client Profile', 'Client details'];
  if (pathname.startsWith('/projects/')) return ['Project Profile', 'Project details'];
  const found = TITLES.find(([path]) => pathname === path || (path !== '/dashboard' && pathname.startsWith(`${path}/`)));
  return found ? [found[1], found[2]] : ['Eklakshya Business Manager', ''];
}

export default function Topbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setSidebarCollapsed, setMobileNavOpen, sidebarCollapsed } = useUi();
  const { settings } = useStore();
  const { user, logout } = useAuth();
  const [title, subtitle] = resolveTitle(pathname);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn d-lg-none"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation"
        >
          <FaBars />
        </button>
        <button
          type="button"
          className="icon-btn d-none d-lg-grid"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label="Toggle sidebar"
        >
          <FaBars />
        </button>
        <div>
          <div className="topbar-title">{title}</div>
          <div className="breadcrumb-line">
            <span>Eklakshya Business Manager</span>
            {subtitle ? (
              <>
                <span>/</span>
                <span>{subtitle}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-date d-none d-xl-block">{formatDate(new Date())}</div>
        <GlobalSearch />
        <NotificationCenter />

        <Menu
          align="right"
          width={230}
          trigger={
            <button type="button" className="btn btn-gold">
              <FaPlus /> <span className="d-none d-sm-inline">Quick Add</span>
            </button>
          }
        >
          <div className="menu-header">Create new</div>
          <MenuItem icon={<FaUserPlus />} onClick={() => navigate('/clients?new=1')}>Client</MenuItem>
          <MenuItem icon={<FaProjectDiagram />} onClick={() => navigate('/projects?new=1')}>Project</MenuItem>
          <MenuItem icon={<FaWallet />} onClick={() => navigate('/payments?new=1')}>Payment</MenuItem>
          <MenuItem icon={<FaFileInvoiceDollar />} onClick={() => navigate('/quotations?new=1')}>Quotation</MenuItem>
          <MenuItem icon={<FaRupeeSign />} onClick={() => navigate('/invoices?new=1')}>Invoice</MenuItem>
          <MenuItem icon={<FaPlus />} onClick={() => navigate('/expenses?new=1')}>Expense</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<FaCog />} onClick={() => navigate('/settings')}>Settings</MenuItem>
        </Menu>

        <Menu
          align="right"
          width={240}
          trigger={
            <button type="button" className="icon-btn" aria-label="Profile menu">
              <BrandLogo className="brand-logo-avatar" />
            </button>
          }
        >
          <div className="menu-header">{user?.name || settings.business.name}</div>
          <div style={{ padding: '0 10px 6px', fontSize: 11.5, color: 'var(--muted)' }}>{user?.email}</div>
          <MenuItem icon={<FaCog />} onClick={() => navigate('/settings')}>Business settings</MenuItem>
          <MenuItem icon={<FaProjectDiagram />} onClick={() => navigate('/reports')}>Reports & analytics</MenuItem>
          <MenuItem icon={<FaTable />} onClick={() => navigate('/master-data')}>Master data table</MenuItem>
          <MenuSeparator />
          <MenuItem icon={<FaSignOutAlt />} danger onClick={logout}>Sign out</MenuItem>
        </Menu>
      </div>
    </header>
  );
}
