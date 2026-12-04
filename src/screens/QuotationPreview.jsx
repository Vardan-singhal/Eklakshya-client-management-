'use client';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader, Panel } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import { useUi } from '../context/UiContext';
import { useStore } from '../context/StoreContext';
import { quotationApi, quotationFile, saveFile } from '../lib/quotations/api.mjs';
import { STATUSES, quotationLabel, money } from '../lib/quotations/model.mjs';

function QuotationPreviewContent() {
  const { id } = useParams(),
    [params] = useSearchParams(),
    navigate = useNavigate(),
    { toast } = useUi(),
    { reload } = useStore();
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [tick, setTick] = useState(0),
    [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(null),
    [shareOpen, setShareOpen] = useState(params.get('share') === '1'),
    [email, setEmail] = useState(null),
    [chatUrl, setChatUrl] = useState('');
  const lock = useRef(false),
    emailKey = useRef(crypto.randomUUID());
  useEffect(() => {
    let active = true;
    quotationApi(`/${encodeURIComponent(id)}`)
      .then((result) => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, tick]);
  const q = data?.quotation?.id === id ? data.quotation : null;
  const run = async (work) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await work();
      setTick((n) => n + 1);
    } catch (e) {
      toast('error', 'Quotation action failed', e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const whatsapp = () => {
    if (lock.current) return;
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    run(async () => {
      try {
        const file = await quotationFile(q);
        const response = await quotationApi(`/${q.id}/share-whatsapp`, { method: 'POST', body: '{}' });
        saveFile(file);
        setChatUrl(response.url);
        if (tab) tab.location.href = response.url;
        toast(
          'info',
          'WhatsApp share initiated',
          'Attach the downloaded PDF and send it manually. Delivery is not confirmed.',
        );
      } catch (e) {
        tab?.close();
        throw e;
      }
    });
  };
  if (error)
    return (
      <div className="alert alert-danger" role="alert">
        {error}
        <Link className="btn btn-outline-soft ms-3" to="/quotations">
          Back to Quotations
        </Link>
      </div>
    );
  if (!q) return <div role="status">Loading quotation preview…</div>;
  const selected = revision ?? q.revision,
    historical = selected !== q.revision;
  const pdfUrl = `/api/quotations/${encodeURIComponent(q.id)}/download?inline=1${selected != null ? `&revision=${selected}` : ''}`;
  return (
    <>
      <PageHeader
        title={q.quotationNumber}
        subtitle={`${quotationLabel(q)} · ${q.clientSnapshot.name} · ${money(q.grandTotal)}${q.quotationType === 'catalogue' ? ' estimated' : ''}`}
        actions={
          <>
            <Link className="btn btn-outline-soft" to="/quotations">
              Back to Quotations
            </Link>
            <Link className="btn btn-outline-soft" to={`/quotations/${q.id}/edit`}>
              Edit Quotation
            </Link>
            <button
              className="btn btn-outline-soft"
              disabled={busy}
              onClick={() => run(async () => saveFile(await quotationFile(q, selected)))}
            >
              Download PDF
            </button>
            <button className="btn btn-gold" disabled={busy || historical} onClick={() => setShareOpen(true)}>
              Share Quotation
            </button>
          </>
        }
      />
      {q.legacy && (
        <div className="alert alert-warning">
          This is a legacy quotation. Edit and save to create its first protected PDF revision and secure
          quotation number.
        </div>
      )}
      <div className="quotation-preview-controls">
        <Badge status={q.effectiveStatus} />
        <label>
          Status{' '}
          <select
            className="bm-select"
            disabled={busy}
            value={q.status}
            onChange={(e) => {
              const status = e.target.value;
              run(async () => {
                await quotationApi(`/${q.id}/status`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status, expectedRevision: q.revision }),
                });
                setRevision(null);
                reload();
              });
            }}
          >
            {STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          PDF revision{' '}
          <select
            className="bm-select"
            value={selected}
            onChange={(e) => setRevision(Number(e.target.value))}
          >
            {data.revisions.length ? (
              data.revisions.map((r) => (
                <option key={r.revision} value={r.revision}>
                  Revision {r.revision}
                  {r.revision === q.revision ? ' (current)' : ''}
                </option>
              ))
            ) : (
              <option value={q.revision}>Legacy preview</option>
            )}
          </select>
        </label>
        {historical && (
          <span className="form-hint">Viewing an earlier PDF. Select the current revision to share.</span>
        )}
        <span className="form-hint">Preview, download and email use the same stored PDF.</span>
      </div>
      <iframe
        key={pdfUrl}
        className="quotation-pdf-preview"
        src={pdfUrl}
        title={`Quotation PDF revision ${selected}`}
      />
      <a className="btn btn-sm btn-outline-soft my-2" href={pdfUrl} target="_blank" rel="noreferrer">
        Open PDF in a new tab
      </a>
      <Panel
        title="Quotation History"
        subtitle="SMTP acceptance and WhatsApp initiation do not confirm delivery."
      >
        <div className="quotation-history">
          {data.history.length ? (
            data.history.map((entry) => (
              <div key={entry._id}>
                <strong>{entry.type.replaceAll('_', ' ')}</strong>
                <span>
                  Revision {entry.revision} ·{' '}
                  {new Date(entry.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
                {entry.details?.to && <small>{entry.details.to}</small>}
                {entry.details?.outcome && <small>{entry.details.outcome.replaceAll('_', ' ')}</small>}
              </div>
            ))
          ) : (
            <p>No versioned history for this legacy quotation.</p>
          )}
        </div>
      </Panel>
      {q.internalNotes && (
        <Panel title="Internal notes">
          <p style={{ whiteSpace: 'pre-wrap' }}>{q.internalNotes}</p>
        </Panel>
      )}
      <Modal
        open={shareOpen}
        onClose={() => {
          if (!busy) setShareOpen(false);
        }}
        title="Share Quotation"
        subtitle={`${q.quotationNumber} · Revision ${q.revision}`}
      >
        <p>
          WhatsApp: {q.clientSnapshot.whatsapp || 'No number saved'}
          <br />
          Email: {q.clientSnapshot.email || 'No email saved'}
        </p>
        <div className="d-flex gap-2 flex-wrap">
          <button className="btn btn-gold" disabled={busy || !q.clientSnapshot.whatsapp} onClick={whatsapp}>
            {busy ? 'Preparing…' : 'Download PDF & open WhatsApp'}
          </button>
          <button
            className="btn btn-outline-soft"
            disabled={busy || q.legacy || !data.smtpConfigured}
            onClick={() => {
              emailKey.current = crypto.randomUUID();
              setEmail({ ...data.emailDraft });
              setShareOpen(false);
            }}
          >
            Review email
          </button>
        </div>
        <p className="quotation-note">
          WhatsApp cannot attach the PDF automatically. Attach the downloaded file and send it in the opened
          chat. This action records share initiation only.
        </p>
        {chatUrl && (
          <a className="btn btn-outline-soft" href={chatUrl} target="_blank" rel="noreferrer">
            Open prepared WhatsApp chat
          </a>
        )}
        {!data.smtpConfigured && (
          <div className="alert alert-warning mt-3">
            Email delivery requires SMTP configuration on the server.
          </div>
        )}
        <button
          className="btn btn-sm btn-quiet mt-2"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const response = await quotationApi(`/${q.id}/duplicate`, {
                method: 'POST',
                headers: { 'Idempotency-Key': crypto.randomUUID() },
                body: '{}',
              });
              reload();
              navigate(`/quotations/${response.quotation.id}/edit`);
            })
          }
        >
          Duplicate quotation
        </button>
      </Modal>
      <Modal
        open={Boolean(email)}
        onClose={() => {
          if (!busy) setEmail(null);
        }}
        title="Review quotation email"
        subtitle={`Attachment: ${q.quotationNumber} · Revision ${q.revision}`}
      >
        {email && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const response = await quotationApi(`/${q.id}/share-email`, {
                  method: 'POST',
                  headers: { 'Idempotency-Key': emailKey.current },
                  body: JSON.stringify({ ...email, expectedRevision: q.revision }),
                });
                setEmail(null);
                toast('success', 'Email accepted by SMTP', response.message);
              });
            }}
          >
            <label className="d-block mb-3">
              To
              <input
                className="bm-input"
                type="email"
                required
                value={email.to}
                disabled={busy}
                onChange={(e) => setEmail({ ...email, to: e.target.value })}
              />
            </label>
            <label className="d-block mb-3">
              Subject
              <input
                className="bm-input"
                required
                maxLength={300}
                value={email.subject}
                disabled={busy}
                onChange={(e) => setEmail({ ...email, subject: e.target.value })}
              />
            </label>
            <label className="d-block mb-3">
              Message
              <textarea
                className="bm-textarea"
                rows={12}
                required
                maxLength={20000}
                value={email.body}
                disabled={busy}
                onChange={(e) => setEmail({ ...email, body: e.target.value })}
              />
            </label>
            <p>
              The exact previewed PDF is attached. SMTP acceptance does not confirm delivery to the recipient.
            </p>
            <button className="btn btn-gold" disabled={busy}>
              {busy ? 'Sending email…' : 'Send email with PDF'}
            </button>
          </form>
        )}
      </Modal>
    </>
  );
}

export default function QuotationPreview() {
  const { id } = useParams();
  return <QuotationPreviewContent key={id} />;
}
