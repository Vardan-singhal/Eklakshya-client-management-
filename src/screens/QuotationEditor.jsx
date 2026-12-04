'use client';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/ui/Card';
import QuotationForm from '../components/forms/QuotationForm';
import { quotationApi } from '../lib/quotations/api.mjs';
import { useStore } from '../context/StoreContext';

export default function QuotationEditor() {
  const { id } = useParams(),
    navigate = useNavigate(),
    { reload } = useStore();
  const [state, setState] = useState({ quotation: null, loadedId: null, error: '' });
  const key = useRef(crypto.randomUUID());
  useEffect(() => {
    if (!id) return;
    let active = true;
    quotationApi(`/${encodeURIComponent(id)}`)
      .then((data) => {
        if (active) setState({ quotation: data.quotation, loadedId: id, error: '' });
      })
      .catch((e) => {
        if (active) setState({ quotation: null, loadedId: id, error: e.message });
      });
    return () => {
      active = false;
    };
  }, [id]);
  const save = async (values) => {
    const result = await quotationApi(id ? `/${encodeURIComponent(id)}` : '', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Idempotency-Key': key.current },
      body: JSON.stringify(values),
    });
    reload();
    navigate(`/quotations/${result.quotation.id}`);
  };
  return (
    <>
      <PageHeader
        title={id ? 'Edit quotation' : 'Add Quotation'}
        subtitle="Create a tailored proposal with a protected, versioned PDF"
        actions={
          <button className="btn btn-outline-soft" onClick={() => navigate('/quotations')}>
            Back to Quotations
          </button>
        }
      />
      {id && state.loadedId !== id ? (
        <div role="status">Loading quotation…</div>
      ) : id && state.error ? (
        <div className="alert alert-danger" role="alert">
          {state.error}
        </div>
      ) : (
        <QuotationForm
          key={id || 'new'}
          quotation={id ? state.quotation : null}
          onSubmit={save}
          onCancel={() => navigate('/quotations')}
        />
      )}
    </>
  );
}
