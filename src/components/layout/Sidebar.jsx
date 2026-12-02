'use client';

import { NavLink } from 'react-router-dom';
import {
  FaBell,
  FaChartLine,
  FaChevronLeft,
  FaChevronRight,
  FaCog,
  FaFileInvoiceDollar,
  FaFolderOpen,
  FaRupeeSign,
  FaProjectDiagram,
  FaReceipt,
  FaRoute,
  FaServer,
  FaTable,
  FaTachometerAlt,
  FaTools,
  FaUsers,
  FaWallet,
} from 'react-icons/fa';
import { NAV_SECTIONS } from '../../lib/constants';
import { useStore } from '../../context/StoreContext';
import { useUi } from '../../context/UiContext';
import BrandLogo from '../ui/BrandLogo';

const ICONS = {
  FaTachometerAlt,
  FaUsers,
  FaProjectDiagram,
  FaWallet,
  FaServer,
  FaFileInvoiceDollar,
  FaReceipt,
  FaTools,
  FaRupeeSign,
  FaBell,
  FaFolderOpen,
  FaRoute,
  FaTable,
  FaChartLine,
  FaCog,
};

export default function Sidebar() {
  const { data } = useStore();
  const { sidebarCollapsed, setSidebarCollapsed, mobileNavOpen, setMobileNavOpen } = useUi();

  const badges = {
    clients: data.clients.length,
    activeProjects: data.projects.filter((p) => ['New', 'Planning', 'In Progress', 'Waiting for Client', 'On Hold', 'Under Review'].includes(p.status)).length,
    pendingPayments: data.projects.filter((p) => p.status !== 'Cancelled').length,
  };

  return (
    <>
      {mobileNavOpen ? <div className="mobile-nav-backdrop" onClick={() => setMobileNavOpen(false)} /> : null}
      <aside className={`sidebar ${sidebarCollapsed ? 'is-collapsed' : ''} ${mobileNavOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <BrandLogo priority />
        </div>

        <nav className="sidebar-nav">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <div className="nav-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = ICONS[item.icon] || FaTachometerAlt;
                const count = item.badgeKey ? badges[item.badgeKey] : null;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span className="nav-icon">
                      <Icon />
                    </span>
                    <span className="nav-label">{item.label}</span>
                    {count ? <span className="nav-count">{count}</span> : null}
                    <span className="nav-tooltip">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <BrandLogo className="brand-logo-avatar" />
            <div className="brand-text">
              <div className="su-name">Eklakshya Solutions</div>
              <div className="su-role">Owner · Administrator</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-soft w-100 mt-2 d-none d-lg-inline-flex"
            onClick={() => setSidebarCollapsed((v) => !v)}
          >
            {sidebarCollapsed ? <FaChevronRight /> : <FaChevronLeft />}
            {sidebarCollapsed ? 'Expand' : 'Collapse sidebar'}
          </button>
        </div>
      </aside>
    </>
  );
}
