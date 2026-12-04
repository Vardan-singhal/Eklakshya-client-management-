'use client';

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { StoreProvider, useStore } from '../context/StoreContext';
import { UiProvider } from '../context/UiContext';
import AppLayout from './layout/AppLayout';
import Login, { Splash } from '../screens/Login';
import Dashboard from '../screens/Dashboard';
import Clients from '../screens/Clients';
import ClientDetail from '../screens/ClientDetail';
import Projects from '../screens/Projects';
import ProjectDetail from '../screens/ProjectDetail';
import Payments from '../screens/Payments';
import Domains from '../screens/Domains';
import Quotations from '../screens/Quotations';
import QuotationEditor from '../screens/QuotationEditor';
import QuotationPreview from '../screens/QuotationPreview';
import Invoices from '../screens/Invoices';
import Maintenance from '../screens/Maintenance';
import Expenses from '../screens/Expenses';
import FollowUps from '../screens/FollowUps';
import Documents from '../screens/Documents';
import Acquisition from '../screens/Acquisition';
import MasterData from '../screens/MasterData';
import Reports from '../screens/Reports';
import Settings from '../screens/Settings';

function Workspace() {
  const { ready, error, reload } = useStore();
  if (!ready) return <Splash message="Loading your workspace…" />;
  return (
    <HashRouter>
      <AppLayout>
        {error ? (
          <div className="sync-banner">
            <span>{error}</span>
            <button type="button" className="btn btn-sm btn-outline-soft" onClick={reload}>
              Retry
            </button>
          </div>
        ) : null}
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/domains" element={<Domains />} />
          <Route path="/quotations" element={<Quotations />} />
          <Route path="/quotations/new" element={<QuotationEditor />} />
          <Route path="/quotations/:id/edit" element={<QuotationEditor />} />
          <Route path="/quotations/:id" element={<QuotationPreview />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/follow-ups" element={<FollowUps />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/acquisition" element={<Acquisition />} />
          <Route path="/master-data" element={<MasterData />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AppLayout>
    </HashRouter>
  );
}

function Gate() {
  const { user, status } = useAuth();
  if (status === 'loading') return <Splash />;
  if (!user) return <Login />;
  return (
    <StoreProvider key={user.id}>
      <Workspace />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <UiProvider>
        <Gate />
      </UiProvider>
    </AuthProvider>
  );
}
