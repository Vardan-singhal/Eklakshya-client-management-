'use client';

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FaArrowLeft,
  FaExternalLinkAlt,
  FaFileInvoiceDollar,
  FaGlobe,
  FaHandshake,
  FaPen,
  FaPlus,
  FaRocket,
  FaServer,
  FaWallet,
} from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import { DescriptionList, EmptyState, Panel, StatCard } from '../components/ui/Card';
import { Tabs } from '../components/ui/Form';
import { Modal } from '../components/ui/Modal';
import Badge, { SourceBadge } from '../components/ui/Badge';
import ClientForm from '../components/forms/ClientForm';
import { clientFinancials, computeProjectTotal, documentTotals, invoiceState, projectPaymentState } from '../services/selectors';
import { formatCurrency, formatDate, formatDateTime, initials } from '../lib/format';

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, update } = useStore();
  const { toast } = useUi();
  const [tab, setTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);

  const client = data.clients.find((c) => c.id === id);

  const financials = useMemo(() => (client ? clientFinancials(client.id, data) : null), [client, data]);

  if (!client) {
    return (
      <>
        <Link to="/clients" className="btn btn-outline-soft mb-3">
          <FaArrowLeft /> Back to clients
        </Link>
        <Panel>
          <EmptyState
            icon={<FaExternalLinkAlt />}
            title="Client not found"
            message="This client record may have been deleted."
            action={
              <button type="button" className="btn btn-gold" onClick={() => navigate('/clients')}>
                Back to clients
              </button>
            }
          />
        </Panel>
      </>
    );
  }

  const clientProjects = data.projects.filter((p) => p.clientId === client.id);
  const clientPayments = data.payments.filter((p) => p.clientId === client.id);
  const clientDomains = data.domains.filter((d) => d.clientId === client.id);
  const clientHosting = data.hosting.filter((h) => h.clientId === client.id);
  const clientDocuments = data.documents.filter((d) => d.clientId === client.id);
  const clientActivities = data.activities.filter((a) => a.clientId === client.id);
  const reference = data.referencePersons.find((r) => r.id === client.referencePersonId);

  const handleAcquisitionSave = (values) => {
    update('clients', client.id, values);
    setEditOpen(false);
    toast('success', 'Acquisition details updated', `Source tracking for ${client.name} was saved.`);
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: <FaExternalLinkAlt /> },
    { key: 'source', label: 'Source & References', icon: <FaRocket />, count: client.acquisitionSource ? 1 : 0 },
    { key: 'projects', label: 'Projects', icon: <FaFileInvoiceDollar />, count: clientProjects.length },
    { key: 'payments', label: 'Payments', icon: <FaWallet />, count: clientPayments.length },
    { key: 'infra', label: 'Domains & Hosting', icon: <FaServer />, count: clientDomains.length + clientHosting.length },
    { key: 'documents', label: 'Documents', icon: <FaGlobe />, count: clientDocuments.length },
    { key: 'activity', label: 'Activity', icon: <FaHandshake />, count: clientActivities.length },
  ];

  return (
    <>
      <div className="d-flex align-items-center gap-2 mb-3">
        <Link to="/clients" className="btn btn-sm btn-outline-soft">
          <FaArrowLeft /> Clients
        </Link>
        <span style={{ color: 'var(--muted-2)' }}>/</span>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{client.id}</span>
      </div>

      <div className="detail-hero">
        <div className="dh-top">
          <div className="d-flex align-items-center gap-3">
            <div className="detail-avatar">{initials(client.company || client.name)}</div>
            <div>
              <h1 style={{ fontSize: 20 }}>{client.company || client.name}</h1>
              <div className="page-subtitle">
                {client.name}
                {client.city ? ` · ${client.city}` : ''}
                {client.industry || client.businessIndustry ? ` · ${client.businessIndustry}` : ''}
              </div>
              <div className="d-flex align-items-center gap-2 mt-2 flex-wrap">
                <Badge status={client.status} />
                <SourceBadge source={client.acquisitionSource || client.clientSource} full />
                {client.leadStatus ? <Badge status={client.leadStatus} /> : null}
                {(client.tags || []).map((tag) => (
                  <span className="tag-chip" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button type="button" className="btn btn-outline-soft" onClick={() => setEditOpen(true)}>
              <FaPen /> Edit client
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => navigate(`/projects?new=1&client=${client.id}`)}>
              <FaPlus /> New project
            </button>
            <button type="button" className="btn btn-gold" onClick={() => navigate(`/payments?new=1&client=${client.id}`)}>
              <FaWallet /> Record payment
            </button>
          </div>
        </div>
      </div>

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Total Projects" value={financials.projectCount} foot={`${financials.activeProjects} active · ${financials.completedProjects} completed`} icon={<FaFileInvoiceDollar />} />
        <StatCard label="Project Value" value={formatCurrency(financials.projectValue)} icon={<FaRocket />} tone="info" />
        <StatCard label="Received" value={formatCurrency(financials.received)} icon={<FaWallet />} tone="success" />
        <StatCard label="Pending" value={formatCurrency(financials.pending)} icon={<FaHandshake />} tone={financials.pending > 0 ? 'warning' : 'muted'} />
      </div>

      <Panel flush>
        <div style={{ padding: '0 14px' }}>
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
        </div>
        <div className="bm-panel-body">
          {tab === 'overview' ? (
            <div className="d-flex flex-column gap-3">
              <div>
                <div className="form-section-title">Contact &amp; address</div>
                <DescriptionList
                  items={[
                    { label: 'Phone', value: client.phone },
                    { label: 'Alternate phone', value: client.altPhone },
                    { label: 'Email', value: client.email },
                    { label: 'Website', value: client.website },
                    { label: 'Contact person', value: client.contactPerson },
                    { label: 'GSTIN', value: client.gstin },
                    { label: 'Address', value: client.address },
                    { label: 'City / State', value: [client.city, client.state].filter(Boolean).join(', ') },
                    { label: 'PIN code', value: client.pincode },
                    { label: 'Registration date', value: formatDate(client.registrationDate) },
                    { label: 'Status', value: client.status },
                    { label: 'Communication preference', value: client.communicationPreference },
                  ]}
                />
              </div>
              <div>
                <div className="form-section-title">Business information</div>
                <DescriptionList
                  columns={2}
                  items={[
                    { label: 'Industry', value: client.businessIndustry },
                    { label: 'Acquisition source', value: client.acquisitionSource || client.clientSource },
                    { label: 'Business description', value: client.businessDescription },
                    { label: 'Client requirements', value: client.requirements },
                    { label: 'Internal notes', value: client.notes },
                    { label: 'Important notes', value: client.importantNotes },
                  ]}
                />
              </div>
            </div>
          ) : null}

          {tab === 'source' ? (
            <div>
              <div className="d-flex justify-content-end mb-3">
                <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => setEditOpen(true)}>
                  <FaPen /> Edit acquisition details
                </button>
              </div>
              <div className="grid-cards g-2">
                <div className="bm-panel" style={{ boxShadow: 'none' }}>
                  <div className="bm-panel-head">
                    <h3 className="bm-panel-title">
                      <span className="pt-icon">
                        <FaRocket />
                      </span>
                      Acquisition source
                    </h3>
                  </div>
                  <div className="bm-panel-body">
                    <DescriptionList
                      columns={2}
                      items={[
                        { label: 'Source', value: client.acquisitionSource || client.clientSource },
                        { label: 'Lead status', value: client.leadStatus },
                        { label: 'Lead received', value: formatDate(client.leadReceivedDate) },
                        { label: 'First contact', value: formatDate(client.firstContactDate) },
                        { label: 'Conversion date', value: formatDate(client.conversionDate) },
                        { label: 'Estimated value', value: client.estimatedProjectValue ? formatCurrency(client.estimatedProjectValue) : '' },
                      ]}
                    />
                    {client.acquisitionNotes ? (
                      <div className="mt-3">
                        <div className="form-section-title">Acquisition notes</div>
                        <div style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.7 }}>{client.acquisitionNotes}</div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="bm-panel" style={{ boxShadow: 'none' }}>
                  <div className="bm-panel-head">
                    <h3 className="bm-panel-title">
                      <span className="pt-icon">
                        <FaHandshake />
                      </span>
                      Reference &amp; outreach
                    </h3>
                  </div>
                  <div className="bm-panel-body">
                    {client.referencePersonDetails?.name || reference ? (
                      <div className="mb-3">
                        <div className="form-section-title">Reference person</div>
                        <DescriptionList
                          columns={2}
                          items={[
                            { label: 'Name', value: client.referencePersonDetails?.name || reference?.name },
                            { label: 'Company', value: client.referencePersonDetails?.company || reference?.company },
                            { label: 'Contact', value: client.referencePersonDetails?.contactNumber || reference?.contactNumber },
                            { label: 'Email', value: client.referencePersonDetails?.email || reference?.email },
                            { label: 'Relationship', value: client.referencePersonDetails?.relationship || reference?.relationship },
                            { label: 'Reference date', value: formatDate(client.referencePersonDetails?.referenceDate) },
                          ]}
                        />
                        {client.referencePersonDetails?.notes ? (
                          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>{client.referencePersonDetails.notes}</div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="form-section-title">Reference person</div>
                    )}
                    {client.outreachDetails && Object.values(client.outreachDetails).some(Boolean) ? (
                      <div>
                        <div className="form-section-title">Outreach</div>
                        <DescriptionList
                          columns={2}
                          items={[
                            { label: 'Platform', value: client.outreachDetails.platform },
                            { label: 'Outreach date', value: formatDate(client.outreachDetails.outreachDate) },
                            { label: 'Contact person', value: client.outreachDetails.contactPerson },
                            { label: 'Method', value: client.outreachDetails.method },
                            { label: 'Initial response', value: client.outreachDetails.initialResponse },
                            { label: 'Follow-up date', value: formatDate(client.outreachDetails.followUpDate) },
                          ]}
                        />
                        {client.outreachDetails.notes ? (
                          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>{client.outreachDetails.notes}</div>
                        ) : null}
                      </div>
                    ) : null}
                    {!client.referencePersonDetails?.name && !client.outreachDetails?.platform ? (
                      <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                        No reference or outreach details recorded yet. Use “Edit acquisition details” to add them.
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <div className="form-section-title">Acquisition timeline</div>
                <div className="timeline">
                  {[
                    { title: 'Lead received', date: client.leadReceivedDate },
                    { title: 'First contact', date: client.firstContactDate },
                    { title: 'Outreach / referral', date: client.outreachDetails?.outreachDate || client.referencePersonDetails?.referenceDate },
                    { title: 'Converted to client', date: client.conversionDate || client.registrationDate },
                  ].map((step, index) => (
                    <div className="tl-item" key={index} style={{ opacity: step.date ? 1 : 0.45 }}>
                      <div className="tl-title">{step.title}</div>
                      <div className="tl-meta">{step.date ? formatDate(step.date) : 'Not recorded'}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'projects' ? (
            clientProjects.length ? (
              <div className="table-wrap">
                <table className="bm-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Service</th>
                      <th>Status</th>
                      <th>Delivery</th>
                      <th className="text-right">Value</th>
                      <th className="text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientProjects.map((project) => {
                      const state = projectPaymentState(project, data.payments);
                      return (
                        <tr key={project.id} onClick={() => navigate(`/projects/${project.id}`)} style={{ cursor: 'pointer' }}>
                          <td>
                            <div className="cell-strong">{project.name}</div>
                            <div className="id-cell">{project.id}</div>
                          </td>
                          <td>{project.serviceCategory}</td>
                          <td>
                            <Badge status={project.status} />
                          </td>
                          <td>{formatDate(project.expectedDeliveryDate)}</td>
                          <td className="text-right cell-num">{formatCurrency(computeProjectTotal(project).total)}</td>
                          <td className="text-right cell-num">{formatCurrency(state.pending)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No projects yet"
                message="Projects are managed in the Projects & Services module and linked to this client automatically."
                action={
                  <button type="button" className="btn btn-gold" onClick={() => navigate(`/projects?new=1&client=${client.id}`)}>
                    <FaPlus /> Create project
                  </button>
                }
              />
            )
          ) : null}

          {tab === 'payments' ? (
            clientPayments.length ? (
              <div className="table-wrap">
                <table className="bm-table">
                  <thead>
                    <tr>
                      <th>Payment</th>
                      <th>Project</th>
                      <th>Type</th>
                      <th>Mode</th>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientPayments.map((payment) => {
                      const project = data.projects.find((p) => p.id === payment.projectId);
                      return (
                        <tr key={payment.id}>
                          <td>
                            <div className="cell-strong">{payment.id}</div>
                            <div className="id-cell">{payment.transactionId || payment.referenceNumber || '—'}</div>
                          </td>
                          <td>{project?.name || '—'}</td>
                          <td>
                            <Badge status={payment.type} tone={payment.type === 'Refund' ? 'danger' : 'muted'} />
                          </td>
                          <td>{payment.mode}</td>
                          <td>{formatDate(payment.date)}</td>
                          <td className="text-right cell-num">{formatCurrency(payment.amount)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No payments recorded" message="Record payments in the Payments module to track this client's dues." />
            )
          ) : null}

          {tab === 'infra' ? (
            <div className="d-flex flex-column gap-3">
              <div>
                <div className="form-section-title">Domains</div>
                {clientDomains.length ? (
                  <div className="table-wrap">
                    <table className="bm-table">
                      <thead>
                        <tr>
                          <th>Domain</th>
                          <th>Registrar</th>
                          <th>Expiry</th>
                          <th>Renewal cost</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientDomains.map((d) => (
                          <tr key={d.id}>
                            <td className="cell-strong">{d.domainName}</td>
                            <td>{d.registrar}</td>
                            <td>{formatDate(d.expiryDate)}</td>
                            <td className="cell-num">{formatCurrency(d.renewalCost)}</td>
                            <td>
                              <Badge status={d.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>No domains linked to this client.</div>
                )}
              </div>
              <div>
                <div className="form-section-title">Hosting &amp; servers</div>
                {clientHosting.length ? (
                  <div className="table-wrap">
                    <table className="bm-table">
                      <thead>
                        <tr>
                          <th>Provider</th>
                          <th>Plan</th>
                          <th>Type</th>
                          <th>Expiry</th>
                          <th>SSL expiry</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientHosting.map((h) => (
                          <tr key={h.id}>
                            <td className="cell-strong">{h.provider}</td>
                            <td>{h.plan}</td>
                            <td>{h.serverType}</td>
                            <td>{formatDate(h.expiryDate)}</td>
                            <td>{formatDate(h.sslExpiryDate)}</td>
                            <td>
                              <Badge status={h.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>No hosting records linked to this client.</div>
                )}
              </div>
            </div>
          ) : null}

          {tab === 'documents' ? (
            clientDocuments.length ? (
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
                    {clientDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td className="cell-strong">{doc.name}</td>
                        <td>{doc.category}</td>
                        <td>{formatDate(doc.uploadDate)}</td>
                        <td className="id-cell">{doc.fileType} · {doc.fileRef || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No documents" message="Upload agreements, invoices and design files in the Documents module." />
            )
          ) : null}

          {tab === 'activity' ? (
            clientActivities.length ? (
              <div className="timeline">
                {clientActivities.map((activity) => (
                  <div className="tl-item" key={activity.id}>
                    <div className="tl-title">{activity.title}</div>
                    <div className="tl-meta">{formatDateTime(activity.date)}</div>
                    <div className="tl-desc">{activity.description}</div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No activity recorded" message="Activity is logged automatically as you work with this client." />
            )
          ) : null}
        </div>
      </Panel>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit acquisition details — ${client.name}`}
        subtitle="Update how this client was acquired, referral and outreach information"
        size="wide"
        footer={null}
      >
        <ClientForm client={client} onlyAcquisition onSubmit={handleAcquisitionSave} onCancel={() => setEditOpen(false)} />
      </Modal>
    </>
  );
}
