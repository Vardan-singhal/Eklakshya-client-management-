'use client';

import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { ConfirmDialog } from '../ui/Modal';
import { ToastStack } from '../../context/UiContext';

export default function AppLayout({ children }) {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-area">
        <Topbar />
        <main className="page-wrap">{children}</main>
      </div>
      <ConfirmDialog />
      <ToastStack />
    </div>
  );
}
