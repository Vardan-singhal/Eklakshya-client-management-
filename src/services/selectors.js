/*
 * Business logic layer — pure functions shared by every module.
 * Keeping calculations here means screens never hardcode totals.
 */

import { daysUntil, formatCurrency, monthKey, round2, sum, unique } from '../lib/format';
import { ACTIVE_PROJECT_STATUSES, NOTIFICATION_TYPES } from '../lib/constants';

export const clientLabel = (client) => (client ? client.company || client.name : 'Unassigned');

export function lineTotal(item) {
  const gross = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
  return round2(gross - (Number(item.discount) || 0));
}

export function lineTax(item) {
  return round2((lineTotal(item) * (Number(item.gst) || 0)) / 100);
}

export function documentTotals(items = []) {
  const subtotal = round2(sum(items, lineTotal));
  const taxTotal = round2(sum(items, lineTax));
  return { subtotal, taxTotal, grandTotal: round2(subtotal + taxTotal) };
}

export function computeProjectTotal(project = {}) {
  const base = Number(project.agreedAmount) || Number(project.quotedAmount) || 0;
  const discount = Number(project.discount) || 0;
  const additional = Number(project.additionalCharges) || 0;
  const taxable = Math.max(0, base - discount) + additional;
  const taxPercent = project.taxApplicable ? Number(project.taxPercent) || 0 : 0;
  const tax = round2((taxable * taxPercent) / 100);
  return { base, discount, additional, taxable, tax, total: round2(taxable + tax) };
}

/** Signed contribution of a payment transaction to received revenue. */
export function paymentNet(payment = {}) {
  if (payment.status && payment.status !== 'Success') return 0;
  const amount = Number(payment.amount) || 0;
  if (payment.type === 'Refund') return -Math.abs(amount);
  if (payment.type === 'Adjustment') return amount;
  return amount;
}

export function paymentsForProject(payments = [], projectId) {
  return payments.filter((p) => p.projectId === projectId);
}

export function projectReceived(payments = [], projectId) {
  return round2(sum(paymentsForProject(payments, projectId), paymentNet));
}

export function projectPaymentState(project, payments = []) {
  const { total } = computeProjectTotal(project);
  const received = projectReceived(payments, project.id);
  const pending = round2(total - received);
  let status = 'Unpaid';
  if (received < 0) status = 'Refunded';
  else if (pending <= 0.5) status = 'Fully Paid';
  else if (received > 0) status = 'Partially Paid';
  const due = project.actualDeliveryDate || project.expectedDeliveryDate;
  const overdue = pending > 0.5 && due ? (daysUntil(due) ?? 0) < 0 : false;
  return { total, received, pending, status, overdue };
}

export function invoicePaidAmount(invoice, payments = []) {
  const linked = payments.filter((p) => p.invoiceId === invoice.id);
  return round2(sum(linked, paymentNet));
}

export function invoiceState(invoice, payments = []) {
  const { grandTotal } = documentTotals(invoice.items || []);
  const paid = invoicePaidAmount(invoice, payments);
  const outstanding = round2(grandTotal - paid);
  let status = invoice.status === 'Draft' || invoice.status === 'Cancelled' ? invoice.status : 'Unpaid';
  if (status !== 'Draft' && status !== 'Cancelled') {
    if (outstanding <= 0.5) status = 'Paid';
    else if (paid > 0) status = 'Partially Paid';
    else status = 'Unpaid';
    if (outstanding > 0.5 && invoice.dueDate && (daysUntil(invoice.dueDate) ?? 0) < 0) status = 'Overdue';
  }
  return { grandTotal, paid, outstanding, status };
}

export function clientFinancials(clientId, data) {
  const projects = data.projects.filter((p) => p.clientId === clientId && p.status !== 'Cancelled');
  const projectValue = round2(sum(projects, (p) => computeProjectTotal(p).total));
  const received = round2(sum(data.payments.filter((p) => p.clientId === clientId), paymentNet));
  const pending = round2(projectValue - received);
  return {
    projects,
    projectCount: projects.length,
    activeProjects: projects.filter((p) => ACTIVE_PROJECT_STATUSES.includes(p.status)).length,
    completedProjects: projects.filter((p) => p.status === 'Completed').length,
    projectValue,
    received,
    pending,
  };
}

export function clientStatusFilter(client, data, filter) {
  const fin = clientFinancials(client.id, data);
  switch (filter) {
    case 'Active':
      return client.status === 'Active';
    case 'Inactive':
      return client.status === 'Inactive';
    case 'New':
      return (daysUntil(client.registrationDate) ?? 0) >= -90;
    case 'Pending Payments':
      return fin.pending > 0.5;
    case 'Active Projects':
      return fin.activeProjects > 0;
    default:
      return true;
  }
}

export function dashboardStats(data) {
  const projects = data.projects || [];
  const validProjects = projects.filter((p) => p.status !== 'Cancelled');
  const live = projects.filter((p) => ACTIVE_PROJECT_STATUSES.includes(p.status));
  const completed = projects.filter((p) => p.status === 'Completed');
  const revenue = round2(sum(validProjects, (p) => computeProjectTotal(p).total));
  const received = round2(sum(data.payments, paymentNet));
  const expenses = round2(sum(data.expenses, (e) => e.amount));
  const pending = Math.max(0, round2(revenue - received));
  const directExpenses = round2(sum((data.expenses || []).filter((e) => e.projectId), (e) => e.amount));
  const overheadExpenses = Math.max(0, round2(expenses - directExpenses));
  const projectProfit = round2(revenue - directExpenses);
  const netProfit = round2(received - expenses);
  const currentMonth = monthKey(new Date());

  const paymentsThisMonth = round2(
    sum(
      (data.payments || []).filter((p) => monthKey(p.date) === currentMonth),
      paymentNet,
    ),
  );
  const expensesThisMonth = round2(
    sum(
      (data.expenses || []).filter((e) => monthKey(e.date) === currentMonth),
      (e) => e.amount,
    ),
  );

  const overdueStates = validProjects
    .map((p) => projectPaymentState(p, data.payments))
    .filter((st) => st.overdue && st.pending > 0.5);
  const overdueAmount = round2(sum(overdueStates, (st) => st.pending));

  const amcRecurringValue = round2(
    sum(
      (data.maintenanceContracts || []).filter((a) => a.renewalStatus === 'Active'),
      (a) => a.amount,
    ),
  );
  const openTickets = (data.supportTickets || []).filter((t) => !['Resolved', 'Closed'].includes(t.status)).length;

  return {
    totalClients: (data.clients || []).length,
    activeClients: (data.clients || []).filter((c) => c.status === 'Active').length,
    potentialClients: (data.clients || []).filter((c) => c.status === 'Potential').length,
    inactiveClients: (data.clients || []).filter((c) => c.status === 'Inactive').length,
    newClients30d: (data.clients || []).filter((c) => {
      const d = daysUntil(c.registrationDate);
      return d !== null && d <= 0 && d >= -30;
    }).length,
    totalProjects: projects.length,
    activeProjects: live.length,
    completedProjects: completed.length,
    totalRevenue: revenue,
    amountReceived: received,
    pendingPayments: pending,
    overdueAmount,
    overdueCount: overdueStates.length,
    paymentsThisMonth,
    totalExpenses: expenses,
    directExpenses,
    overheadExpenses,
    expensesThisMonth,
    netProfit,
    projectProfit,
    collectionRate: revenue > 0 ? Math.min(100, Math.round((received / revenue) * 100)) : 0,
    projectMargin: revenue > 0 ? Math.round((projectProfit / revenue) * 100) : 0,
    businessMargin: received > 0 ? Math.round((netProfit / received) * 100) : 0,
    amcRecurringValue,
    openTickets,
  };
}

export function monthlyRevenueSeries(data, months = 6) {
  const keys = [];
  const base = new Date();
  for (let i = months - 1; i >= 0; i -= 1) {
    keys.push(monthKey(new Date(base.getFullYear(), base.getMonth() - i, 1)));
  }
  const receivedByMonth = {};
  const billedByMonth = {};
  const expenseByMonth = {};
  const directByMonth = {};
  const overheadByMonth = {};
  keys.forEach((k) => {
    receivedByMonth[k] = 0;
    billedByMonth[k] = 0;
    expenseByMonth[k] = 0;
    directByMonth[k] = 0;
    overheadByMonth[k] = 0;
  });
  (data.payments || []).forEach((p) => {
    const k = monthKey(p.date);
    if (k && receivedByMonth[k] !== undefined) receivedByMonth[k] += paymentNet(p);
  });
  (data.projects || []).forEach((p) => {
    if (p.status === 'Cancelled') return;
    const k = monthKey(p.startDate);
    if (k && billedByMonth[k] !== undefined) billedByMonth[k] += computeProjectTotal(p).total;
  });
  (data.expenses || []).forEach((e) => {
    const k = monthKey(e.date);
    const amt = Number(e.amount) || 0;
    if (k && expenseByMonth[k] !== undefined) {
      expenseByMonth[k] += amt;
      if (e.projectId) directByMonth[k] += amt;
      else overheadByMonth[k] += amt;
    }
  });
  return keys.map((k) => {
    const received = round2(receivedByMonth[k]);
    const expenses = round2(expenseByMonth[k]);
    return {
      key: k,
      received,
      billed: round2(billedByMonth[k]),
      expenses,
      directExpenses: round2(directByMonth[k]),
      overheadExpenses: round2(overheadByMonth[k]),
      netCash: round2(received - expenses),
    };
  });
}

export function serviceCategoryBreakdown(data) {
  const map = {};
  data.projects.forEach((p) => {
    const key = p.serviceCategory || 'Other Services';
    if (!map[key]) map[key] = { count: 0, value: 0 };
    map[key].count += 1;
    map[key].value = round2(map[key].value + computeProjectTotal(p).total);
  });
  return Object.entries(map)
    .map(([label, v]) => ({ label, count: v.count, value: v.value }))
    .sort((a, b) => b.value - a.value);
}

export function statusBreakdown(data) {
  const map = {};
  data.projects.forEach((p) => {
    const key = p.status || 'New';
    map[key] = (map[key] || 0) + 1;
  });
  return Object.entries(map).map(([label, value]) => ({ label, value }));
}

export function expenseBreakdown(data) {
  const map = {};
  data.expenses.forEach((e) => {
    const key = e.category || 'Other';
    map[key] = round2((map[key] || 0) + (Number(e.amount) || 0));
  });
  return Object.entries(map)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function projectProfitability(data) {
  return data.projects
    .filter((p) => p.status !== 'Cancelled')
    .map((p) => {
      const { total } = computeProjectTotal(p);
      const expenses = round2(sum(data.expenses.filter((e) => e.projectId === p.id), (e) => e.amount));
      const received = projectReceived(data.payments, p.id);
      return {
        project: p,
        revenue: total,
        received,
        expenses,
        profit: round2(total - expenses),
        margin: total ? round2(((total - expenses) / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.profit - a.profit);
}

/* ---------------- Notifications ---------------- */
function expiryState(expiryDate, thresholds) {
  const days = daysUntil(expiryDate);
  if (days === null || days === undefined) return null;
  if (days < 0) return { days, level: 'expired' };
  const list = [...thresholds].sort((a, b) => a - b);
  const hit = list.find((t) => days <= t);
  if (hit === undefined) return null;
  return { days, level: days <= 7 ? 'critical' : days <= 30 ? 'warning' : 'info' };
}

export function buildNotifications(data, settings) {
  const out = [];
  const thresholds = settings?.reminders || {};
  const domainT = thresholds.domain || [90, 30, 15, 7, 0];
  const hostingT = thresholds.hosting || [90, 30, 15, 7, 0];
  const sslT = thresholds.ssl || [30, 15, 7, 0];
  const amcT = thresholds.amc || [30, 15, 7, 0];
  const deliveryT = thresholds.projectDelivery || [7, 3, 1];

  const clientName = (id) => clientLabel(data.clients.find((c) => c.id === id));
  const projectName = (id) => {
    const p = data.projects.find((x) => x.id === id);
    return p ? p.name : '';
  };

  data.projects.forEach((p) => {
    if (['Completed', 'Cancelled'].includes(p.status) || !p.expectedDeliveryDate) return;
    const days = daysUntil(p.expectedDeliveryDate);
    if (days === null) return;
    if (days < 0) {
      out.push({
        id: `notif-project-overdue-${p.id}`,
        type: NOTIFICATION_TYPES.PROJECT_OVERDUE,
        level: 'danger',
        title: `Delivery overdue — ${p.name}`,
        message: `Expected ${Math.abs(days)} day(s) ago. Client: ${clientName(p.clientId)}.`,
        date: p.expectedDeliveryDate,
        link: `/projects/${p.id}`,
        icon: 'FaExclamationTriangle',
      });
    } else if (deliveryT.includes(days) || days <= 3) {
      out.push({
        id: `notif-project-${p.id}`,
        type: NOTIFICATION_TYPES.PROJECT_DELIVERY,
        level: 'warning',
        title: `Delivery approaching — ${p.name}`,
        message: `Due in ${days} day(s). Client: ${clientName(p.clientId)}.`,
        date: p.expectedDeliveryDate,
        link: `/projects/${p.id}`,
        icon: 'FaClock',
      });
    }
  });

  data.payments.forEach((payment) => {
    if (payment.status !== 'Success') return;
    if (!['Advance', 'Installment', 'Final'].includes(payment.type)) return;
    const project = data.projects.find((p) => p.id === payment.projectId);
    if (!project) return;
    const state = projectPaymentState(project, data.payments);
    if (state.pending <= 0.5) return;
    const due = project.actualDeliveryDate || project.expectedDeliveryDate;
    const days = due ? daysUntil(due) : null;
    if (days !== null && days < 0) {
      out.push({
        id: `notif-pay-overdue-${project.id}`,
        type: NOTIFICATION_TYPES.PAYMENT_OVERDUE,
        level: 'danger',
        title: `Payment overdue — ${clientName(project.clientId)}`,
        message: `${formatCurrency(state.pending)} outstanding for ${project.name}.`,
        date: due,
        link: `/payments`,
        icon: 'FaExclamationCircle',
      });
    } else if (state.pending > 0.5) {
      out.push({
        id: `notif-pay-due-${project.id}`,
        type: NOTIFICATION_TYPES.PAYMENT_DUE,
        level: 'warning',
        title: `Payment pending — ${clientName(project.clientId)}`,
        message: `${formatCurrency(state.pending)} pending for ${project.name}.`,
        date: project.expectedDeliveryDate || '',
        link: `/payments`,
        icon: 'FaWallet',
      });
    }
  });

  data.domains.forEach((d) => {
    if (['Cancelled', 'Renewed'].includes(d.status)) return;
    const state = expiryState(d.expiryDate, domainT);
    if (!state) return;
    out.push({
      id: `notif-domain-${d.id}`,
      type: NOTIFICATION_TYPES.DOMAIN_EXPIRY,
      level: state.level === 'expired' ? 'danger' : state.level === 'critical' ? 'warning' : 'info',
      title: `${d.domainName} ${state.level === 'expired' ? 'has expired' : `expires in ${state.days} day(s)`}`,
      message: `Domain for ${clientName(d.clientId)} — renewal responsibility: ${d.renewalResponsibility || '—'}.`,
      date: d.expiryDate,
      link: '/domains',
      icon: 'FaGlobe',
    });
  });

  data.hosting.forEach((h) => {
    if (['Cancelled', 'Renewed'].includes(h.status)) return;
    const state = expiryState(h.expiryDate, hostingT);
    if (state) {
      out.push({
        id: `notif-hosting-${h.id}`,
        type: NOTIFICATION_TYPES.HOSTING_EXPIRY,
        level: state.level === 'expired' ? 'danger' : state.level === 'critical' ? 'warning' : 'info',
        title: `${h.provider} hosting ${state.level === 'expired' ? 'has expired' : `expires in ${state.days} day(s)`}`,
        message: `${h.plan || 'Hosting'} for ${clientName(h.clientId)}.`,
        date: h.expiryDate,
        link: '/domains',
        icon: 'FaServer',
      });
    }
    const ssl = expiryState(h.sslExpiryDate, sslT);
    if (ssl) {
      out.push({
        id: `notif-ssl-${h.id}`,
        type: NOTIFICATION_TYPES.SSL_EXPIRY,
        level: ssl.level === 'expired' ? 'danger' : 'warning',
        title: `SSL certificate ${ssl.level === 'expired' ? 'expired' : `expires in ${ssl.days} day(s)`}`,
        message: `${h.provider || 'Hosting'} certificate for ${clientName(h.clientId)}.`,
        date: h.sslExpiryDate,
        link: '/domains',
        icon: 'FaLock',
      });
    }
  });

  data.maintenanceContracts.forEach((a) => {
    if (a.renewalStatus !== 'Active') return;
    const state = expiryState(a.nextRenewalDate || a.endDate, amcT);
    if (!state) return;
    out.push({
      id: `notif-amc-${a.id}`,
      type: NOTIFICATION_TYPES.AMC_RENEWAL,
      level: state.level === 'expired' ? 'danger' : state.level === 'critical' ? 'warning' : 'info',
      title: `AMC renewal ${state.level === 'expired' ? 'overdue' : `due in ${state.days} day(s)`}`,
      message: `${a.serviceType} for ${clientName(a.clientId)} — ${formatCurrency(a.amount)}.`,
      date: a.nextRenewalDate || a.endDate,
      link: '/maintenance',
      icon: 'FaTools',
    });
  });

  data.followups.forEach((f) => {
    if (f.status !== 'Pending' || !f.nextDate) return;
    const days = daysUntil(f.nextDate);
    if (days === null) return;
    if (days <= 3) {
      out.push({
        id: `notif-followup-${f.id}`,
        type: NOTIFICATION_TYPES.FOLLOWUP,
        level: days < 0 ? 'danger' : 'warning',
        title: `${f.type} ${days < 0 ? `overdue by ${Math.abs(days)} day(s)` : `due in ${days} day(s)`}`,
        message: `${clientName(f.clientId)}${f.notes ? ` — ${f.notes}` : ''}`,
        date: f.nextDate,
        link: '/follow-ups',
        icon: 'FaBell',
      });
    }
  });

  const weight = { danger: 0, warning: 1, info: 2 };
  return out.sort((a, b) => {
    if (weight[a.level] !== weight[b.level]) return weight[a.level] - weight[b.level];
    return String(a.date).localeCompare(String(b.date));
  });
}

/* ---------------- Acquisition analytics ---------------- */
export function acquisitionAnalytics(data) {
  const groupOf = (source) => {
    if (!source) return 'Unknown';
    if (['Personal Reference', 'Existing Client Reference', 'Friend / Family Reference', 'Business Partner Reference'].includes(source)) return 'References';
    if (['LinkedIn Outreach', 'Instagram Outreach', 'Facebook Outreach'].includes(source)) return 'Social Media';
    if (['Website Enquiry', 'Google Search', 'Google Business Profile'].includes(source)) return 'Website';
    if (['Direct Approach / Cold Outreach', 'Walk-in / Direct Meeting', 'WhatsApp Enquiry'].includes(source)) return 'Direct Outreach';
    return 'Other';
  };

  const bySource = {};
  const byGroup = {};
  data.clients.forEach((c) => {
    const source = c.acquisitionSource || c.clientSource || 'Other';
    const group = groupOf(source);
    if (!bySource[source]) bySource[source] = { label: source, clients: 0, revenue: 0, received: 0, converted: 0 };
    bySource[source].clients += 1;
    if (c.leadStatus === 'Converted to Client') bySource[source].converted += 1;
    if (!byGroup[group]) byGroup[group] = { label: group, clients: 0, revenue: 0, received: 0, converted: 0 };
    byGroup[group].clients += 1;
    if (c.leadStatus === 'Converted to Client') byGroup[group].converted += 1;
  });

  data.projects.forEach((p) => {
    const client = data.clients.find((c) => c.id === p.clientId);
    if (!client) return;
    const source = client.acquisitionSource || client.clientSource || 'Other';
    const group = groupOf(source);
    const total = computeProjectTotal(p).total;
    if (bySource[source]) bySource[source].revenue = round2(bySource[source].revenue + total);
    if (byGroup[group]) byGroup[group].revenue = round2(byGroup[group].revenue + total);
  });

  data.payments.forEach((p) => {
    const client = data.clients.find((c) => c.id === p.clientId);
    if (!client) return;
    const source = client.acquisitionSource || client.clientSource || 'Other';
    const group = groupOf(source);
    const net = paymentNet(p);
    if (bySource[source]) bySource[source].received = round2(bySource[source].received + net);
    if (byGroup[group]) byGroup[group].received = round2(byGroup[group].received + net);
  });

  const sourceRows = Object.values(bySource)
    .map((r) => ({ ...r, conversion: r.clients ? round2((r.converted / r.clients) * 100) : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
  const groupRows = Object.values(byGroup)
    .map((r) => ({ ...r, conversion: r.clients ? round2((r.converted / r.clients) * 100) : 0 }))
    .sort((a, b) => b.clients - a.clients);

  return {
    bySource: sourceRows,
    byGroup: groupRows,
    referenceClients: data.clients.filter((c) => groupOf(c.acquisitionSource) === 'References').length,
    outreachClients: data.clients.filter((c) => groupOf(c.acquisitionSource) === 'Direct Outreach').length,
    socialClients: data.clients.filter((c) => groupOf(c.acquisitionSource) === 'Social Media').length,
    websiteClients: data.clients.filter((c) => groupOf(c.acquisitionSource) === 'Website').length,
    leads: data.clients.filter((c) => c.leadStatus && c.leadStatus !== 'Converted to Client').length,
  };
}

export function referencePerformance(data) {
  const rows = data.referencePersons.map((ref) => {
    const clients = data.clients.filter(
      (c) =>
        c.referencePersonId === ref.id ||
        (c.referencePersonDetails && c.referencePersonDetails.name === ref.name),
    );
    const clientIds = clients.map((c) => c.id);
    const projects = data.projects.filter((p) => clientIds.includes(p.clientId) && p.status !== 'Cancelled');
    const value = round2(sum(projects, (p) => computeProjectTotal(p).total));
    const received = round2(
      sum(
        data.payments.filter((p) => clientIds.includes(p.clientId)),
        paymentNet,
      ),
    );
    const dates = clients.map((c) => c.registrationDate).filter(Boolean).sort();
    return {
      reference: ref,
      clients,
      total: clients.length,
      converted: clients.filter((c) => c.leadStatus === 'Converted to Client').length,
      projectValue: value,
      revenue: received,
      lastReferral: dates.length ? dates[dates.length - 1] : '',
    };
  });
  return rows.sort((a, b) => b.total - a.total || b.projectValue - a.projectValue);
}

export function clientSearchIndex(clients) {
  return clients.map((c) => ({
    id: c.id,
    name: c.name,
    company: c.company,
    phone: c.phone,
    email: c.email,
    haystack: [c.id, c.name, c.company, c.phone, c.altPhone, c.email, c.city, c.acquisitionSource]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }));
}

export function uniqueClientSources(data, settings) {
  const custom = settings?.acquisition?.customSources || [];
  const fromRecords = unique(data.clients.map((c) => c.acquisitionSource).filter(Boolean));
  return unique([...fromRecords, ...custom]);
}
