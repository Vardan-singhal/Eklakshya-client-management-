export async function quotationApi(path = '', options = {}) {
  const response = await fetch(`/api/quotations${path}`, {
    cache: 'no-store',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to complete quotation request.');
  return data;
}
export async function quotationFile(q, revision = q.revision) {
  const response = await fetch(
    `/api/quotations/${encodeURIComponent(q.id)}/download${revision != null ? `?revision=${revision}` : ''}`,
    { cache: 'no-store' },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Unable to download PDF.');
  }
  const filename =
    response.headers.get('Content-Disposition')?.match(/filename="([\w.-]+)"/)?.[1] ||
    `${q.quotationNumber.replaceAll('/', '-')}-r${revision}.pdf`;
  return new File([await response.blob()], filename, { type: 'application/pdf' });
}
export function saveFile(file) {
  const url = URL.createObjectURL(file),
    anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
