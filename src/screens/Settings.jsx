'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FaBuilding,
  FaCheckCircle,
  FaCloudUploadAlt,
  FaCogs,
  FaDatabase,
  FaDownload,
  FaLock,
  FaPlus,
  FaRedo,
  FaTrash,
  FaUserShield,
} from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useUi } from '../context/UiContext';
import { PageHeader, Panel } from '../components/ui/Card';
import { FormGrid, SelectInput, TextArea, TextInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import { downloadCSV, downloadText, formatDateTime } from '../lib/format';

export default function Settings() {
  const { data, settings, saveSettings, update, resetDemoData, clearAllData, exportAll, importAll } = useStore();
  const { user } = useAuth();
  const { toast, confirm } = useUi();
  const fileRef = useRef(null);

  const [business, setBusiness] = useState(settings.business);
  const [app, setApp] = useState(settings.app);
  const [reminders, setReminders] = useState(settings.reminders);
  const [newService, setNewService] = useState('');
  const [newSource, setNewSource] = useState('');

  const [team, setTeam] = useState([]);
  const [teamForm, setTeamForm] = useState({ name: '', email: '', password: '', role: 'member' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBusiness(settings.business);
    setApp(settings.app);
    setReminders(settings.reminders);
  }, [settings]);

  const serviceCategories = settings.serviceCategories || [];
  const customSources = settings.acquisition?.customSources || [];
  const usedCategories = new Set(data.projects.map((p) => p.serviceCategory));

  const loadTeam = async () => {
    try {
      const res = await fetch('/api/auth/users', { cache: 'no-store' });
      if (!res.ok) return;
      const payload = await res.json();
      setTeam(payload.users || []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadTeam();
  }, []);

  const saveBusiness = (e) => {
    e.preventDefault();
    saveSettings({ business });
    toast('success', 'Business profile saved', 'Quotations and invoices will use these details.');
  };

  const saveApp = (e) => {
    e.preventDefault();
    saveSettings({ app });
    toast('success', 'Application settings saved', 'Numbering, tax and defaults updated.');
  };

  const saveReminders = (e) => {
    e.preventDefault();
    saveSettings({ reminders });
    toast('success', 'Reminder thresholds saved', 'Notifications will use the new windows.');
  };

  const addService = () => {
    const name = newService.trim();
    if (!name) return;
    if (serviceCategories.includes(name)) {
      toast('error', 'Already exists', name);
      return;
    }
    saveSettings({ serviceCategories: [...serviceCategories, name] });
    setNewService('');
    toast('success', 'Service category added', name);
  };

  const renameService = (oldName, newName) => {
    const name = newName.trim();
    if (!name || name === oldName) return;
    saveSettings({ serviceCategories: serviceCategories.map((s) => (s === oldName ? name : s)) });
    data.projects
      .filter((p) => p.serviceCategory === oldName)
      .forEach((p) => update('projects', p.id, { serviceCategory: name }));
    toast('success', 'Service renamed', `${oldName} → ${name}`);
  };

  const removeService = async (name) => {
    const ok = await confirm({
      title: 'Remove service category?',
      message: usedCategories.has(name)
        ? `“${name}” is used by existing projects. Those projects keep the name; the category will no longer appear in dropdowns.`
        : `“${name}” will be removed from the dropdown list.`,
      confirmText: 'Remove',
    });
    if (!ok) return;
    saveSettings({ serviceCategories: serviceCategories.filter((s) => s !== name) });
    toast('info', 'Service removed', name);
  };

  const addSource = () => {
    const name = newSource.trim();
    if (!name) return;
    saveSettings({ acquisition: { customSources: [...customSources, name] } });
    setNewSource('');
    toast('success', 'Source added', `${name} is now available on client forms.`);
  };

  const removeSource = (name) => {
    saveSettings({ acquisition: { customSources: customSources.filter((s) => s !== name) } });
    toast('info', 'Source removed', name);
  };

  const exportBackup = () => {
    downloadText(
      `eklakshya-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(exportAll(), null, 2),
      'application/json',
    );
    toast('success', 'Backup downloaded', 'All application data was exported as JSON.');
  };

  const importBackup = async (file) => {
    try {
      const text = await file.text();
      await importAll(JSON.parse(text));
      toast('success', 'Backup restored', 'Data was imported into your workspace.');
    } catch {
      toast('error', 'Import failed', 'The file could not be read as an Eklakshya backup.');
    }
  };

  const exportClientsCSV = () => {
    downloadCSV(
      `clients-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Client ID', value: (r) => r.id },
        { label: 'Client Name', value: (r) => r.name },
        { label: 'Company', value: (r) => r.company },
        { label: 'Phone', value: (r) => r.phone },
        { label: 'Email', value: (r) => r.email },
        { label: 'Status', value: (r) => r.status },
        { label: 'Acquisition Source', value: (r) => r.acquisitionSource },
        { label: 'Lead Status', value: (r) => r.leadStatus },
      ],
      data.clients,
    );
    toast('success', 'Export ready', 'Client CSV downloaded.');
  };

  const handleReset = async () => {
    const ok = await confirm({
      title: 'Restore demo data?',
      message: 'This replaces everything currently stored with the built-in sample dataset.',
      confirmText: 'Restore demo data',
    });
    if (!ok) return;
    await resetDemoData();
    toast('success', 'Demo data restored', 'Sample clients, projects and payments are back.');
  };

  const handleClear = async () => {
    const ok = await confirm({
      title: 'Clear all application data?',
      message: 'Every client, project, payment, invoice and document will be permanently removed from the server. Export a backup first if needed.',
      confirmText: 'Clear everything',
    });
    if (!ok) return;
    await clearAllData();
    toast('info', 'Data cleared', 'The workspace is now empty and ready for your own records.');
  };

  const createUser = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(teamForm),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Unable to create the user.');
      setTeamForm({ name: '', email: '', password: '', role: 'member' });
      await loadTeam();
      toast('success', 'User created', `${payload.user.email} can now sign in.`);
    } catch (err) {
      toast('error', 'Could not create user', err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async (target) => {
    const ok = await confirm({
      title: 'Remove user?',
      message: `${target.email} will lose access immediately. Their workspace records and settings will also be deleted.`,
      confirmText: 'Remove user',
    });
    if (!ok) return;
    const res = await fetch(`/api/auth/users?id=${target.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadTeam();
      toast('info', 'User removed', target.email);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pwForm),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Unable to update the password.');
      setPwForm({ currentPassword: '', newPassword: '' });
      toast('success', 'Password updated', 'Use your new password next time you sign in.');
    } catch (err) {
      toast('error', 'Could not update password', err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Business profile, numbering, reminders, security and data management"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Settings</span>
          </>
        }
      />

      <div className="grid-cards g-2">
        <Panel title="Business profile" subtitle="Used on quotations, invoices and receipts" icon={<FaBuilding />}>
          <form onSubmit={saveBusiness}>
            <FormGrid cols={2}>
              <TextInput label="Business Name" value={business.name} onChange={(e) => setBusiness({ ...business, name: e.target.value })} />
              <TextInput label="GSTIN" value={business.gstin} onChange={(e) => setBusiness({ ...business, gstin: e.target.value })} placeholder="Optional" />
              <TextInput label="Business Email" type="email" value={business.email} onChange={(e) => setBusiness({ ...business, email: e.target.value })} />
              <TextInput label="Business Phone" value={business.phone} onChange={(e) => setBusiness({ ...business, phone: e.target.value })} />
              <TextInput label="Website" value={business.website} onChange={(e) => setBusiness({ ...business, website: e.target.value })} />
              <TextInput label="Logo URL" value={business.logo || ''} onChange={(e) => setBusiness({ ...business, logo: e.target.value })} placeholder="Optional image URL" />
              <TextArea wrapClass="span-2" label="Business Address" value={business.address} onChange={(e) => setBusiness({ ...business, address: e.target.value })} />
            </FormGrid>
            <div className="d-flex justify-content-end mt-3">
              <button type="submit" className="btn btn-gold">
                <FaCheckCircle /> Save profile
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Application settings" subtitle="Numbering, currency and defaults" icon={<FaCogs />}>
          <form onSubmit={saveApp}>
            <FormGrid cols={2}>
              <SelectInput
                label="Currency"
                options={[
                  { value: 'INR', label: 'INR — Indian Rupee (₹)' },
                  { value: 'USD', label: 'USD — US Dollar ($)' },
                  { value: 'EUR', label: 'EUR — Euro (€)' },
                  { value: 'GBP', label: 'GBP — Pound (£)' },
                ]}
                value={app.currency}
                onChange={(e) => setApp({ ...app, currency: e.target.value })}
              />
              <TextInput label="Currency Symbol" value={app.currencySymbol} onChange={(e) => setApp({ ...app, currencySymbol: e.target.value })} />
              <SelectInput
                label="Date Format"
                options={['DD MMM YYYY', 'DD/MM/YYYY', 'MMM DD, YYYY', 'YYYY-MM-DD']}
                value={app.dateFormat}
                onChange={(e) => setApp({ ...app, dateFormat: e.target.value })}
              />
              <TextInput label="Financial Year" value={app.financialYear} onChange={(e) => setApp({ ...app, financialYear: e.target.value })} placeholder="2025-26" />
              <TextInput
                label="Default Tax (%)"
                type="number"
                min="0"
                max="100"
                value={app.defaultTaxPercent}
                onChange={(e) => setApp({ ...app, defaultTaxPercent: Number(e.target.value) || 0 })}
              />
              <TextInput label="Tax Label" value={app.taxLabel} onChange={(e) => setApp({ ...app, taxLabel: e.target.value })} placeholder="GST" />
              <TextArea wrapClass="span-2" label="Default Payment Terms" value={app.defaultPaymentTerms} onChange={(e) => setApp({ ...app, defaultPaymentTerms: e.target.value })} />
            </FormGrid>

            <div className="form-section-title mt-3">ID prefixes</div>
            <FormGrid cols={3}>
              {[
                ['client', 'Client ID'],
                ['project', 'Project ID'],
                ['invoice', 'Invoice'],
                ['quotation', 'Quotation'],
                ['payment', 'Payment'],
                ['expense', 'Expense'],
              ].map(([key, label]) => (
                <TextInput
                  key={key}
                  label={label}
                  value={app.prefixes[key] || ''}
                  onChange={(e) => setApp({ ...app, prefixes: { ...app.prefixes, [key]: e.target.value } })}
                />
              ))}
            </FormGrid>

            <div className="d-flex justify-content-end mt-3">
              <button type="submit" className="btn btn-gold">
                <FaCheckCircle /> Save settings
              </button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="grid-cards g-2 mt-3">
        <Panel title="Security &amp; access" subtitle="Your password and who can open this workspace" icon={<FaUserShield />}>
          <form onSubmit={changePassword} className="mb-3">
            <div className="form-section-title">Change my password</div>
            <FormGrid cols={2}>
              <TextInput
                label="Current password"
                type="password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                autoComplete="current-password"
              />
              <TextInput
                label="New password"
                type="password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                autoComplete="new-password"
                hint="Minimum 8 characters"
              />
            </FormGrid>
            <div className="d-flex justify-content-end mt-2">
              <button type="submit" className="btn btn-outline-soft" disabled={busy}>
                <FaLock /> Update password
              </button>
            </div>
          </form>

          <div className="form-section-title">Team logins</div>
          <div className="mini-list mb-3">
            {team.map((member) => (
              <div className="mini-row" key={member.id}>
                <div className="mr-icon gold">
                  <FaUserShield />
                </div>
                <div className="mr-main">
                  <div className="mr-title">
                    {member.name} {member.id === user?.id ? <span style={{ color: 'var(--muted-2)', fontWeight: 400 }}>(you)</span> : null}
                  </div>
                  <div className="mr-sub">
                    {member.email} · {member.last_login_at ? `last seen ${formatDateTime(member.last_login_at)}` : 'never signed in'}
                  </div>
                </div>
                <div className="mr-right d-flex align-items-center gap-2">
                  <Badge status={member.role === 'owner' ? 'Owner' : 'Member'} tone={member.role === 'owner' ? 'gold' : 'muted'} />
                  {user?.role === 'owner' && member.id !== user?.id ? (
                    <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => removeUser(member)}>
                      <FaTrash style={{ color: 'var(--danger)' }} />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {user?.role === 'owner' ? (
            <form onSubmit={createUser}>
              <div className="form-section-title">Add a team login</div>
              <FormGrid cols={2}>
                <TextInput label="Name" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} required />
                <TextInput label="Email" type="email" value={teamForm.email} onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })} required />
                <TextInput
                  label="Temporary password"
                  type="password"
                  value={teamForm.password}
                  onChange={(e) => setTeamForm({ ...teamForm, password: e.target.value })}
                  hint="8+ characters"
                  required
                />
                <SelectInput
                  label="Role"
                  options={[
                    { value: 'member', label: 'Member' },
                    { value: 'owner', label: 'Owner (can manage users)' },
                  ]}
                  value={teamForm.role}
                  onChange={(e) => setTeamForm({ ...teamForm, role: e.target.value })}
                />
              </FormGrid>
              <div className="d-flex justify-content-end mt-2">
                <button type="submit" className="btn btn-gold" disabled={busy}>
                  <FaPlus /> Create login
                </button>
              </div>
            </form>
          ) : (
            <div className="form-hint">Only the workspace owner can add or remove logins.</div>
          )}
        </Panel>

        <Panel title="Data management" subtitle="Backup, export and reset" icon={<FaDatabase />}>
          <div className="d-flex flex-column gap-2">
            <div className="d-flex gap-2 flex-wrap">
              <button type="button" className="btn btn-outline-soft" onClick={exportBackup}>
                <FaDownload /> Export all data (JSON)
              </button>
              <button type="button" className="btn btn-outline-soft" onClick={() => fileRef.current?.click()}>
                <FaCloudUploadAlt /> Import backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) importBackup(file);
                  e.target.value = '';
                }}
              />
              <button type="button" className="btn btn-outline-soft" onClick={exportClientsCSV}>
                <FaDownload /> Export clients CSV
              </button>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <button type="button" className="btn btn-success-soft" onClick={handleReset}>
                <FaRedo /> Restore demo data
              </button>
              <button type="button" className="btn btn-danger-soft" onClick={handleClear}>
                <FaTrash /> Clear all data
              </button>
            </div>
            <div className="form-hint">
              Records are stored server-side in your private workspace — nothing is cached in browser storage,
              so a shared computer cannot read your data after you sign out. Export a backup regularly.
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid-cards g-2 mt-3">
        <Panel title="Reminder thresholds" subtitle="When notifications should appear" icon={<FaRedo />}>
          <form onSubmit={saveReminders}>
            <FormGrid cols={2}>
              {[
                ['domain', 'Domain expiry (days before)'],
                ['hosting', 'Hosting expiry (days before)'],
                ['ssl', 'SSL expiry (days before)'],
                ['amc', 'AMC renewal (days before)'],
                ['projectDelivery', 'Project delivery (days before)'],
              ].map(([key, label]) => (
                <TextInput
                  key={key}
                  label={label}
                  value={(reminders[key] || []).join(', ')}
                  onChange={(e) =>
                    setReminders({
                      ...reminders,
                      [key]: e.target.value
                        .split(',')
                        .map((v) => Number(v.trim()))
                        .filter((v) => !Number.isNaN(v))
                        .sort((a, b) => a - b),
                    })
                  }
                  hint="Comma separated days"
                />
              ))}
            </FormGrid>
            <div className="d-flex justify-content-end mt-3">
              <button type="submit" className="btn btn-gold">
                <FaCheckCircle /> Save thresholds
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Service management" subtitle="Categories available when creating projects" icon={<FaCogs />}>
          <div className="d-flex gap-2 mb-3">
            <TextInput
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
              placeholder="Add a new service category"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addService();
                }
              }}
            />
            <button type="button" className="btn btn-gold" onClick={addService}>
              <FaPlus /> Add
            </button>
          </div>
          <div className="mini-list">
            {serviceCategories.map((category) => (
              <div className="mini-row" key={category}>
                <div className="mr-main">
                  <div className="mr-title">{category}</div>
                  <div className="mr-sub">{usedCategories.has(category) ? 'In use by existing projects' : 'Not in use yet'}</div>
                </div>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className="btn btn-sm btn-quiet"
                    onClick={() => {
                      const next = window.prompt('Rename service category', category);
                      if (next) renameService(category, next);
                    }}
                  >
                    Rename
                  </button>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => removeService(category)}>
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Client acquisition sources" subtitle="Custom sources shown on client forms" icon={<FaCogs />} className="mt-3">
        <div className="d-flex gap-2 mb-3" style={{ maxWidth: 520 }}>
          <TextInput
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            placeholder="e.g. Local trade fair"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSource();
              }
            }}
          />
          <button type="button" className="btn btn-gold" onClick={addSource}>
            <FaPlus /> Add
          </button>
        </div>
        <div className="tag-list">
          {customSources.length ? (
            customSources.map((source) => (
              <span className="tag-chip" key={source}>
                {source}
                <button type="button" onClick={() => removeSource(source)}>
                  ×
                </button>
              </span>
            ))
          ) : (
            <span style={{ color: 'var(--muted)', fontSize: 13 }}>No custom sources yet — the built-in catalogue covers 16 sources.</span>
          )}
        </div>
      </Panel>
    </>
  );
}
