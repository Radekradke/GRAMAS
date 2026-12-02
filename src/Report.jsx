import React, { useMemo, useState } from 'react';
import { Copy, FileText, MessageCircle } from 'lucide-react';
import { buildReport, periodText, reportRange, reportText, summaryLines } from './report.js';

const lengths = [[7, '7 dias'], [14, '14 dias'], [30, '30 dias']];
const nameKey = 'grama-report-name';

function readName() {
  try { return localStorage.getItem(nameKey) || ''; } catch { return ''; }
}

async function shareFile(blob, name, title) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return true;
    } catch (cause) {
      if (cause?.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

export default function Report({ state, today }) {
  const [length, setLength] = useState(7);
  const [name, setName] = useState(readName);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const report = useMemo(() => buildReport(state, reportRange(today, length)), [state, today, length]);
  const fileName = `relatorio-grama-${report.from}-a-${report.to}.pdf`;

  function remember(value) {
    setName(value);
    try { localStorage.setItem(nameKey, value.trim()); } catch {}
  }

  async function pdf() {
    setBusy('pdf');
    setMessage(null);
    try {
      const { reportPdf } = await import('./report-pdf.js');
      const blob = reportPdf(report, name.trim());
      if (await shareFile(blob, fileName, 'Relatório GRAMA')) setMessage({ text: 'Relatório gerado.' });
    } catch {
      setMessage({ error: true, text: 'Não consegui gerar o PDF. Tente de novo ou envie como texto.' });
    } finally {
      setBusy('');
    }
  }

  async function text(copyOnly = false) {
    const body = reportText(report, name.trim());
    setMessage(null);
    if (!copyOnly && navigator.share) {
      try {
        await navigator.share({ text: body });
        return;
      } catch (cause) {
        if (cause?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(body);
      setMessage({ text: 'Texto copiado. Cole na conversa com seu nutricionista.' });
    } catch {
      setMessage({ error: true, text: 'Não consegui copiar o texto neste navegador.' });
    }
  }

  return <div className="editor report">
    <fieldset className="segmented segmented-3"><legend>Período</legend>
      {lengths.map(([value, label]) => <label key={value} className={length === value ? 'selected' : undefined}>
        <input type="radio" name="report-length" value={value} checked={length === value} onChange={() => setLength(value)}/>{label}</label>)}
    </fieldset>
    <label><span>Seu nome no relatório <small className="muted">(opcional)</small></span><input maxLength={60} autoComplete="name" value={name} onChange={(event) => remember(event.target.value)} placeholder="Como o nutricionista conhece você"/></label>
    <section className="report-preview" aria-labelledby="report-preview-title">
      <h3 id="report-preview-title">{periodText(report)}</h3>
      <dl>{summaryLines(report).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {!report.loggedDays && <p className="small muted">Ainda não há refeições neste período. O relatório fica mais útil com alguns dias registrados.</p>}
    </section>
    {message && <p className={message.error ? 'feedback' : 'feedback success'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    <div className="sheet-footer report-actions">
      <button type="button" className="button primary" disabled={!!busy} onClick={pdf}><FileText size={18}/> {busy === 'pdf' ? 'Gerando…' : 'Compartilhar PDF'}</button>
      <div className="actions">
        <button type="button" className="button secondary" onClick={() => text()}><MessageCircle size={18}/> Enviar texto</button>
        <button type="button" className="button secondary" onClick={() => text(true)}><Copy size={18}/> Copiar</button>
      </div>
    </div>
  </div>;
}
