'use client';

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FaArrowLeft,
  FaCheckCircle,
  FaClipboardList,
  FaExternalLinkAlt,
  FaPen,
  FaPlus,
  FaTrash,
  FaWallet,
} from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import { DescriptionList, EmptyState, Panel, ProgressBar, StatCard } from '../components/ui/Card';
import { FormGrid, SelectInput, Tabs, TextArea, TextInput } from '../components/ui/Form';
import { Modal } from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import ProjectForm from '../components/forms/ProjectForm';
import PaymentForm from '../components/forms/PaymentForm';
import { clientLabel, computeProjectTotal, projectPaymentState } from '../services/selectors';
import { formatCurrency, formatDate, formatDateTime, todayISO } from '../lib/format';
import { PROJECT_PRIORITIES, TASK_STATUSES, WEBSITE_MILESTONES } from '../lib/constants';

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, update, create, remove } = useStore();
  const { toast, confirm } = useUi();

  const [tab, setTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [task, setTask] = useState(null);

  const project = data.projects.find((p) => p.id === id);

  const tasks = useMemo(() => data.projectTasks.filter((t) => t.projectId === id), [data.projectTasks, id]);
  const projectPayments = useMemo(() => data.payments.filter((p) => p.projectId === id), [data.payments, id]);
  const projectDocuments = useMemo(() => data.documents.filter((d) => d.projectId === id), [data.documents, id]);
  const projectExpenses = useMemo(() => data.expenses.filter((e) => e.projectId === id), [data.expenses, id]);
  const projectActivities = useMemo(() => data.activities.filter((a) => a.projectId === id), [data.activities, id]);

  if (!project) {
    return (
      <>
        <Link to="/projects" className="btn btn-outline-soft mb-3">
          <FaArrowLeft /> Back to projects
        </Link>
        <Panel>
          <EmptyState
            icon={<FaExternalLinkAlt />}
            title="Project not found"
            message="This project may have been deleted."
            action={
              <button type="button" className="btn btn-gold" onClick={() => navigate('/projects')}>
                Back to projects
              </button>
            }
          />
        </Panel>
      </>
    );
  }

  const client = data.clients.find((c) => c.id === project.clientId);
  const state = projectPaymentState(project, data.payments);
  const expensesTotal = projectExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const profit = state.total - expensesTotal;

  const tabs = [
    { key: 'overview', label: 'Overview', icon: <FaExternalLinkAlt /> },
    { key: 'tasks', label: 'Tasks & Milestones', icon: <FaClipboardList />, count: tasks.length },
    { key: 'payments', label: 'Payments', icon: <FaWallet />, count: projectPayments.length },
    { key: 'documents', label: 'Documents', icon: <FaClipboardList />, count: projectDocuments.length },
    { key: 'activity', label: 'Activity History', icon: <FaClipboardList />, count: projectActivities.length },
  ];

  const handleTaskSubmit = (values) => {
    if (task) {
      update('projectTasks', task.id, values);
      toast('success', 'Task updated', values.name);
    } else {
      create('projectTasks', { ...values, projectId: project.id });
      toast('success', 'Task added', values.name);
    }
    setTaskOpen(false);
    setTask(null);
  };

  const toggleTask = (t) => {
    const next = t.status === 'Completed' ? 'In Progress' : 'Completed';
    update('projectTasks', t.id, { status: next, completion: next === 'Completed' ? 100 : t.completion });
  };

  const deleteTask = async (t) => {
    const ok = await confirm({ title: 'Delete task?', message: `“${t.name}” will be removed from this project.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('projectTasks', t.id);
    toast('info', 'Task deleted', t.name);
  };

  const handlePaymentSubmit = (values) => {
    create('payments', values, {
      activityTitle: 'Payment received',
      activityDescription: `${formatCurrency(values.amount)} received for ${project.name}.`,
    });
    setPaymentOpen(false);
    toast('success', 'Payment recorded', `${formatCurrency(values.amount)} logged.`);
  };

  return (
    <>
      <div className="d-flex align-items-center gap-2 mb-3">
        <Link to="/projects" className="btn btn-sm btn-outline-soft">
          <FaArrowLeft /> Projects
        </Link>
        <span style={{ color: 'var(--muted-2)' }}>/</span>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{project.id}</span>
      </div>

      <div className="detail-hero">
        <div className="dh-top">
          <div>
            <h1 style={{ fontSize: 20 }}>{project.name}</h1>
            <div className="page-subtitle">
              <Link to={`/clients/${project.clientId}`} className="link-gold">
                {clientLabel(client)}
              </Link>{' '}
              · {project.serviceCategory} · {project.id}
            </div>
            <div className="d-flex align-items-center gap-2 mt-2 flex-wrap">
              <Badge status={project.status} />
              <Badge status={state.status} />
              <Badge status={project.priority} tone={project.priority === 'Urgent' ? 'danger' : project.priority === 'High' ? 'warning' : 'muted'} />
            </div>
            <div style={{ marginTop: 12, maxWidth: 420 }}>
              <div className="d-flex justify-content-between" style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 5 }}>
                <span>Delivery progress</span>
                <span>{project.progress || 0}%</span>
              </div>
              <ProgressBar value={project.progress || 0} tone={(project.progress || 0) === 100 ? 'success' : 'gold'} />
            </div>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button type="button" className="btn btn-outline-soft" onClick={() => setEditOpen(true)}>
              <FaPen /> Edit project
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => { setTask(null); setTaskOpen(true); }}>
              <FaPlus /> Add task
            </button>
            <button type="button" className="btn btn-gold" onClick={() => setPaymentOpen(true)}>
              <FaWallet /> Record payment
            </button>
          </div>
        </div>
      </div>

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Project Value" value={formatCurrency(state.total)} icon={<FaClipboardList />} />
        <StatCard label="Received" value={formatCurrency(state.received)} icon={<FaCheckCircle />} tone="success" />
        <StatCard label="Pending" value={formatCurrency(state.pending)} icon={<FaWallet />} tone={state.pending > 0 ? 'warning' : 'muted'} />
        <StatCard label="Direct Expenses" value={formatCurrency(expensesTotal)} foot={`Project profit ${formatCurrency(profit)}`} icon={<FaTrash />} tone="danger" />
      </div>

      <Panel flush>
        <div style={{ padding: '0 14px' }}>
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
        </div>
        <div className="bm-panel-body">
          {tab === 'overview' ? (
            <div className="d-flex flex-column gap-3">
              <div>
                <div className="form-section-title">Project details</div>
                <DescriptionList
                  items={[
                    { label: 'Service category', value: project.serviceCategory },
                    { label: 'Priority', value: project.priority },
                    { label: 'Start date', value: formatDate(project.startDate) },
                    { label: 'Expected delivery', value: formatDate(project.expectedDeliveryDate) },
                    { label: 'Actual delivery', value: formatDate(project.actualDeliveryDate) },
                    { label: 'Status', value: project.status },
                    { label: 'Quoted amount', value: formatCurrency(project.quotedAmount) },
                    { label: 'Agreed amount', value: formatCurrency(project.agreedAmount) },
                    { label: 'Total project amount', value: formatCurrency(state.total) },
                    { label: 'Discount', value: formatCurrency(project.discount) },
                    { label: 'Additional charges', value: formatCurrency(project.additionalCharges) },
                    { label: 'Tax', value: project.taxApplicable ? `${project.taxPercent || 0}%` : 'Not applicable' },
                  ]}
                />
              </div>
              <div>
                <div className="form-section-title">Scope &amp; notes</div>
                <DescriptionList
                  columns={2}
                  items={[
                    { label: 'Description', value: project.description },
                    { label: 'Scope', value: project.scope },
                    { label: 'Client requirements', value: project.clientRequirements },
                    { label: 'Reference documents', value: project.referenceDocuments },
                    { label: 'Internal remarks', value: project.remarks },
                    { label: 'Payment terms', value: project.paymentTerms },
                  ]}
                />
              </div>
            </div>
          ) : null}

          {tab === 'tasks' ? (
            <div>
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div className="d-flex gap-2 flex-wrap">
                  <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => { setTask({ name: '', status: 'To Do', dueDate: todayISO(), priority: 'Medium', completion: 0, projectId: project.id }); setTaskOpen(true); }}>
                    + Add blank task
                  </button>
                  {WEBSITE_MILESTONES.filter((m) => !tasks.some((t) => t.name === m)).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="btn btn-sm btn-quiet"
                      onClick={() => { setTask({ name: m, status: 'To Do', dueDate: '', priority: 'Medium', completion: 0, projectId: project.id }); setTaskOpen(true); }}
                    >
                      + {m}
                    </button>
                  ))}
                </div>
              </div>
              {tasks.length ? (
                <div className="d-flex flex-column gap-2">
                  {tasks.map((t) => (
                    <div className="bm-panel" style={{ boxShadow: 'none', padding: 14 }} key={t.id}>
                      <div className="d-flex align-items-start gap-3">
                        <button
                          type="button"
                          className="btn btn-sm btn-icon"
                          style={{
                            border: '1px solid var(--border-strong)',
                            borderRadius: 8,
                            background: t.status === 'Completed' ? 'var(--success)' : '#fff',
                            color: t.status === 'Completed' ? '#fff' : 'var(--muted-2)',
                            width: 30,
                            height: 30,
                          }}
                          onClick={() => toggleTask(t)}
                          title="Toggle completion"
                        >
                          <FaCheckCircle />
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span style={{ fontWeight: 600, fontSize: 13.5 }}>{t.name}</span>
                            <Badge status={t.status} />
                            <Badge status={t.priority} tone={t.priority === 'Urgent' ? 'danger' : t.priority === 'High' ? 'warning' : 'muted'} />
                            <span style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>Due {formatDate(t.dueDate)}</span>
                          </div>
                          {t.description ? <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>{t.description}</div> : null}
                          <div style={{ maxWidth: 320, marginTop: 8 }}>
                            <ProgressBar value={t.completion || 0} tone={(t.completion || 0) === 100 ? 'success' : 'gold'} />
                            <div style={{ fontSize: 11.5, color: 'var(--muted-2)', marginTop: 3 }}>{t.completion || 0}% complete</div>
                          </div>
                        </div>
                        <div className="d-flex gap-1">
                          <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => { setTask(t); setTaskOpen(true); }}>
                            <FaPen />
                          </button>
                          <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => deleteTask(t)}>
                            <FaTrash style={{ color: 'var(--danger)' }} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<FaClipboardList />}
                  title="No tasks yet"
                  message="Break the project into milestones so delivery stays on track."
                  action={
                    <button type="button" className="btn btn-gold" onClick={() => { setTask(null); setTaskOpen(true); }}>
                      <FaPlus /> Add task
                    </button>
                  }
                />
              )}
            </div>
          ) : null}

          {tab === 'payments' ? (
            projectPayments.length ? (
              <div className="table-wrap">
                <table className="bm-table">
                  <thead>
                    <tr>
                      <th>Payment</th>
                      <th>Type</th>
                      <th>Mode</th>
                      <th>Date</th>
                      <th>Reference</th>
                      <th className="text-right">Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectPayments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="cell-strong">{payment.id}</td>
                        <td>{payment.type}</td>
                        <td>{payment.mode}</td>
                        <td>{formatDate(payment.date)}</td>
                        <td className="id-cell">{payment.transactionId || payment.referenceNumber || '—'}</td>
                        <td className="text-right cell-num">{formatCurrency(payment.amount)}</td>
                        <td>
                          <Badge status={payment.status} tone={payment.status === 'Success' ? 'success' : payment.status === 'Failed' ? 'danger' : 'warning'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No payments yet"
                message="Record advance or milestone payments to track this project."
                action={
                  <button type="button" className="btn btn-gold" onClick={() => setPaymentOpen(true)}>
                    <FaWallet /> Record payment
                  </button>
                }
              />
            )
          ) : null}

          {tab === 'documents' ? (
            projectDocuments.length ? (
              <div className="table-wrap">
                <table className="bm-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Category</th>
                      <th>Uploaded</th>
                      <th>File</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td className="cell-strong">{doc.name}</td>
                        <td>{doc.category}</td>
                        <td>{formatDate(doc.uploadDate)}</td>
                        <td className="id-cell">
                          {doc.fileType} · {doc.fileRef || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No documents linked" message="Link agreements, designs and invoices from the Documents module." />
            )
          ) : null}

          {tab === 'activity' ? (
            projectActivities.length ? (
              <div className="timeline">
                {projectActivities.map((activity) => (
                  <div className="tl-item" key={activity.id}>
                    <div className="tl-title">{activity.title}</div>
                    <div className="tl-meta">{formatDateTime(activity.date)}</div>
                    <div className="tl-desc">{activity.description}</div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No activity" message="Updates are logged automatically as you work on this project." />
            )
          ) : null}
        </div>
      </Panel>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit ${project.name}`}
        subtitle={`Project ID ${project.id}`}
        size="wide"
        footer={null}
      >
        <ProjectForm
          project={project}
          onSubmit={(values) => {
            update('projects', project.id, values);
            setEditOpen(false);
            toast('success', 'Project updated', values.name);
          }}
          onCancel={() => setEditOpen(false)}
        />
      </Modal>

      <Modal
        open={taskOpen}
        onClose={() => {
          setTaskOpen(false);
          setTask(null);
        }}
        title={task && task.id ? 'Edit task' : 'Add task / milestone'}
        subtitle={project.name}
        footer={null}
      >
        {taskOpen ? (
          <TaskForm
            task={task}
            onSubmit={handleTaskSubmit}
            onCancel={() => {
              setTaskOpen(false);
              setTask(null);
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Record payment"
        subtitle={project.name}
        footer={null}
      >
        <PaymentForm
          defaultClientId={project.clientId}
          defaultProjectId={project.id}
          onSubmit={handlePaymentSubmit}
          onCancel={() => setPaymentOpen(false)}
        />
      </Modal>
    </>
  );
}

function TaskForm({ task, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: task?.name || '',
    description: task?.description || '',
    dueDate: task?.dueDate || '',
    priority: task?.priority || 'Medium',
    status: task?.status || 'To Do',
    completion: task?.completion ?? 0,
  });

  useEffect(() => {
    setForm({
      name: task?.name || '',
      description: task?.description || '',
      dueDate: task?.dueDate || '',
      priority: task?.priority || 'Medium',
      status: task?.status || 'To Do',
      completion: task?.completion ?? 0,
    });
  }, [task]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        onSubmit({ ...form, completion: Number(form.completion) || 0 });
      }}
    >
      <FormGrid cols={2}>
        <TextInput
          label="Task Name"
          required
          wrapClass="span-2"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Backend development"
        />
        <TextArea
          wrapClass="span-2"
          label="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <TextInput label="Due Date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        <SelectInput
          label="Priority"
          options={PROJECT_PRIORITIES}
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
        />
        <SelectInput
          label="Status"
          options={TASK_STATUSES}
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        />
        <TextInput
          label="Completion Percentage"
          type="number"
          min="0"
          max="100"
          value={form.completion}
          onChange={(e) => setForm({ ...form, completion: e.target.value })}
        />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> Save task
        </button>
      </div>
    </form>
  );
}
