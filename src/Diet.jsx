import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, ClipboardPaste, Download, FileText, Link2, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { DietMenuReview } from './DietMenu.jsx';
import { acceptedDietFiles, dietFileName, dietFileType, dietLimits, parseDietLink, readDiet, readableFileSize, writeDiet } from './diet.js';

const PdfPreview = lazy(() => import('./DietPdf.jsx'));
const downloadLabel = 'Baixar arquivo';
const lastUpdated = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

function AttachmentPreview({ attachment, onClose }) {
  const [url, setUrl] = useState(null);
  const [imageError, setImageError] = useState(false);
  const blob = useMemo(() => new Blob([attachment.bytes], { type: attachment.type }), [attachment.bytes, attachment.type]);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return <section className="panel diet-preview" aria-label={attachment.name}>
    <header><h2>{attachment.name}</h2><button type="button" className="button text-button" onClick={onClose}>Fechar prévia</button></header>
    {attachment.type === 'application/pdf' ?
      <Suspense fallback={<p className="feedback loading" role="status">Abrindo o PDF…</p>}><PdfPreview blob={blob}/></Suspense> :
      imageError ? <p className="feedback" role="alert">A prévia da imagem não abriu. Use Baixar arquivo para acessar o original.</p> :
        url && <img src={url} alt={'Imagem do plano alimentar ' + attachment.name} onError={() => setImageError(true)}/>}
    {url && <a className="button secondary" href={url} download={attachment.name}><Download size={18} aria-hidden="true"/> {downloadLabel}</a>}
  </section>;
}

function DietEditor({ plan, saving, error, onSave, onCancel, onReload }) {
  const [title, setTitle] = useState(plan?.title ?? 'Dieta do Wediet');
  const [text, setText] = useState(plan?.text ?? '');
  const [link, setLink] = useState(plan?.link ?? '');
  const [files, setFiles] = useState(plan?.files ?? []);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState('');
  const [pasteHint, setPasteHint] = useState('');
  const fileInput = useRef(null);
  const textInput = useRef(null);
  const linkInput = useRef(null);

  async function addFiles(event) {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length) return;
    setLocalError('');
    setProcessing(true);
    const accepted = [];
    let total = files.reduce((sum, item) => sum + item.bytes.byteLength, 0);
    try {
      for (const file of selected) {
        if (files.length + accepted.length >= dietLimits.files || total + file.size > dietLimits.totalBytes) {
          setLocalError('A dieta aceita até 8 arquivos e 30 MB no total. Remova um arquivo ou escolha uma versão menor.');
          break;
        }
        const type = await dietFileType(file);
        if (!type) {
          setLocalError('Algum arquivo ficou de fora. Escolha PDF, PNG, JPG ou WebP.');
          continue;
        }
        accepted.push({ id: crypto.randomUUID(), type, name: dietFileName(file.name, type), bytes: await file.arrayBuffer() });
        total += file.size;
      }
      if (accepted.length) setFiles((current) => [...current, ...accepted]);
    } catch {
      setLocalError('Não consegui ler os arquivos escolhidos. Tente selecioná-los novamente.');
    } finally {
      setProcessing(false);
    }
  }

  async function paste() {
    try {
      const value = (await navigator.clipboard.readText()).trim();
      if (!value) throw new Error('empty');
      if (!textInput.current || !linkInput.current) return;
      const pastedLink = parseDietLink(value);
      if (pastedLink) {
        setLink(pastedLink);
        setPasteHint('Link colado. Confira antes de salvar.');
        linkInput.current?.focus();
      } else {
        const currentText = textInput.current.value;
        const combined = (currentText ? currentText + '\n\n' : '') + value;
        if (combined.length > dietLimits.text) {
          setPasteHint('O texto é muito longo para colar. Anexe o documento ou cole um trecho menor.');
          return;
        }
        setText(combined);
        setPasteHint('Texto colado. Confira antes de salvar.');
        textInput.current?.focus();
      }
    } catch {
      setPasteHint('Toque e segure no campo de texto ou link e escolha Colar.');
      textInput.current?.focus();
    }
  }

  function submit(event) {
    event.preventDefault();
    setLocalError('');
    if (!title.trim()) {
      setLocalError('Informe um nome para a dieta.');
      return;
    }
    const url = link.trim() ? parseDietLink(link) : null;
    if (link.trim() && !url) {
      linkInput.current?.focus();
      setLocalError('Cole um link completo que comece com https://.');
      return;
    }
    if (!files.length && !text.trim() && !url) {
      setLocalError('Adicione um arquivo, um texto ou um link do plano alimentar.');
      return;
    }
    if (text.length > dietLimits.text) {
      setLocalError('O texto tem mais de 50.000 caracteres. Encurte o conteúdo ou anexe o documento.');
      textInput.current?.focus();
      return;
    }
    onSave({ title: title.trim(), text: text.trim(), link: url, files });
  }

  return <form className="panel diet-editor" onSubmit={submit} aria-label="Anexar dieta do Wediet">
    <section aria-labelledby="diet-sources">
      <h2 id="diet-sources">Trazer do Wediet</h2>
      <p className="muted">Copie o plano ou o link que recebeu pelo compartilhamento. Para anexar um PDF ou uma captura, escolha o arquivo salvo no iPhone.</p>
      <div className="diet-input-actions">
        <button type="button" className="button secondary" onClick={paste} disabled={saving || processing}><ClipboardPaste size={18} aria-hidden="true"/> Colar do Wediet</button>
        <button type="button" className="button secondary" onClick={() => fileInput.current.click()} disabled={saving || processing}><Paperclip size={18} aria-hidden="true"/> Anexar arquivos</button>
      </div>
      {pasteHint && <p className="small muted" role="status">{pasteHint}</p>}
      {processing && <p className="feedback loading" role="status">Conferindo os arquivos…</p>}
      {!processing && files.length > 0 && <p className="small muted" role="status">{files.length} {files.length === 1 ? 'arquivo selecionado' : 'arquivos selecionados'}</p>}
      <input ref={fileInput} type="file" accept={acceptedDietFiles} multiple hidden onChange={addFiles}/>
    </section>
    <label>Nome da dieta<input required value={title} maxLength={120} onChange={(event) => { setTitle(event.target.value); setLocalError(''); }} autoComplete="off"/></label>
    <label>Texto do plano<textarea ref={textInput} rows={5} value={text} maxLength={dietLimits.text} onChange={(event) => { setText(event.target.value); setLocalError(''); }} placeholder="Cole aqui as refeições e orientações"/></label>
    <label>Link do plano<input ref={linkInput} type="text" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} value={link} maxLength={4096} onChange={(event) => { setLink(event.target.value); setLocalError(''); }} placeholder="https://…"/></label>
    {files.length > 0 && <ul className="diet-file-list" aria-label="Arquivos selecionados">{files.map((file) => <li key={file.id}>
      <FileText size={19} aria-hidden="true"/><span><strong>{file.name}</strong><small>{readableFileSize(file.bytes.byteLength)}</small></span>
      <button type="button" className="icon-button remove" aria-label={'Retirar ' + file.name} disabled={saving || processing} onClick={() => setFiles((current) => current.filter(({ id }) => id !== file.id))}><Trash2 size={17}/></button>
    </li>)}</ul>}
    {(localError || error) && <p className="feedback" role="alert">{localError || error}</p>}
    {error && onReload && <button className="button secondary" type="button" onClick={onReload}>Reabrir versão salva</button>}
    <div className="actions wrap">
      <button type="button" className="button secondary" onClick={onCancel} disabled={saving}>Cancelar</button>
      <button className="button primary" type="submit" disabled={saving || processing}>{saving ? 'Salvando…' : 'Salvar dieta'}</button>
    </div>
  </form>;
}

export default function DietPage({ onBack, onNotice, online }) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selected, setSelected] = useState(null);
  const [reading, setReading] = useState('');
  const [review, setReview] = useState(null);
  const pendingReading = useRef(null);
  const currentRequest = useRef(0);
  const writing = useRef(false);
  const editTarget = useRef(null);
  const previewTarget = useRef(null);
  const previewTrigger = useRef(null);

  async function load() {
    const attempt = ++currentRequest.current;
    setLoading(true);
    setError('');
    setConflict(false);
    setEditing(false);
    setSelected(null);
    setConfirmDelete(false);
    setReview(null);
    try {
      const stored = await readDiet();
      if (attempt === currentRequest.current) setPlan(stored);
    } catch {
      if (attempt === currentRequest.current) setError('Não consegui abrir a dieta salva neste navegador.');
    } finally {
      if (attempt === currentRequest.current) setLoading(false);
    }
  }

  useEffect(() => {
    load();
    return () => { currentRequest.current++; pendingReading.current?.abort(); };
  }, []);
  useEffect(() => { if (editing) editTarget.current?.focus(); }, [editing]);
  useEffect(() => { if (selected) previewTarget.current?.focus(); }, [selected]);

  async function readPlan() {
    if (pendingReading.current) return;
    const controller = new AbortController();
    pendingReading.current = controller;
    const signal = controller.signal;
    const timeout = setTimeout(() => controller.abort(new DOMException('Leitura demorou', 'TimeoutError')), 90000);
    setReading('Organizando as refeições…');
    setConfirmDelete(false);
    setSelected(null);
    setError('');
    setConflict(false);
    try {
      const { readMenuSource } = await import('./diet-menu-source.js');
      const result = await readMenuSource(plan, signal, setReading);
      signal.throwIfAborted();
      setReview(result);
    } catch {
      if (signal.reason?.name !== 'AbortError') {
        setError('A leitura demorou mais que o esperado. Você pode colar um trecho menor ou montar as opções manualmente.');
      }
    } finally {
      clearTimeout(timeout);
      if (pendingReading.current === controller) {
        pendingReading.current = null;
        if (signal.reason?.name !== 'AbortError') setReading('');
      }
    }
  }

  function cancelReading() {
    pendingReading.current?.abort();
    pendingReading.current = null;
    setReading('');
  }

  function openReview() {
    setSelected(null);
    setConfirmDelete(false);
    setError('');
    setConflict(false);
    setReview({ options: plan.menu || [], missed: 0 });
  }

  async function save(next, isMenu = false) {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError('');
    setConflict(false);
    try {
      const saved = await writeDiet(next, plan?.revision ?? null);
      setPlan(saved);
      setEditing(false);
      setConfirmDelete(false);
      setSelected(null);
      setReview(null);
      onNotice(isMenu ? 'Opções salvas no Diário.' : saved ? 'Dieta salva.' : 'Dieta removida deste dispositivo.');
    } catch (cause) {
      const changed = cause?.message === 'diet-conflict';
      setConflict(changed);
      setError(changed ? 'A dieta foi atualizada em outra aba. Reabra a versão salva antes de continuar.' :
        'Não consegui salvar a mudança neste navegador. Verifique o espaço disponível e tente novamente.');
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  function startEdit() {
    setReview(null);
    setSelected(null);
    setConfirmDelete(false);
    setError('');
    setEditing(true);
  }

  const attachment = plan?.files.find((file) => file.id === selected);
  const link = plan?.link ? parseDietLink(plan.link) : null;
  return <div className="diet-page">
    <button className="button text-button diet-back" type="button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true"/> Voltar ao diário</button>
    <header className="intro section-intro"><div><h1>Minha dieta</h1><p>Consulte seu plano alimentar junto do diário.</p></div></header>
    {loading && <p className="feedback loading" role="status">Abrindo sua dieta…</p>}
    {editing && <div ref={editTarget} tabIndex={-1}><DietEditor plan={plan} saving={saving} error={error} onSave={(draft) => save({ ...draft, menu: plan?.menu || [] })} onReload={conflict ? load : null}
      onCancel={() => { setEditing(false); setError(''); }}/></div>}
    {review && !editing && <div>
      <DietMenuReview options={review.options} missed={review.missed} missingOcr={review.missingOcr} saving={saving} error={error}
        onCancel={() => { setReview(null); setError(''); }}
        onSave={(menu) => save({ ...plan, menu }, true)}/>
      {conflict && <button className="button secondary" type="button" onClick={load}>Reabrir versão salva</button>}
    </div>}
    {!loading && !editing && !review && <>
      {error && <div className="diet-load-error"><p className="feedback" role="alert">{error}</p><button className="button secondary" type="button" onClick={load}>Reabrir versão salva</button></div>}
      {!plan && !error && <section className="empty panel diet-empty">
        <BookOpen size={38} aria-hidden="true"/><h2>Anexe sua dieta do Wediet</h2><p>Adicione o texto, um link, PDF ou capturas de tela. O conteúdo fica neste aparelho.</p>
        <button className="button primary" type="button" onClick={startEdit}><Plus size={19} aria-hidden="true"/> Anexar do Wediet</button>
      </section>}
      {plan && <section className="panel diet-saved" aria-labelledby="diet-title">
        <header><div><h2 id="diet-title">{plan.title}</h2><p className="small muted">Atualizado em {lastUpdated.format(plan.updatedAt)}</p></div>
          <button className="button secondary" type="button" disabled={!!reading} onClick={startEdit}><Pencil size={17} aria-hidden="true"/> Editar dieta</button></header>
        <section className="diet-menu-actions" aria-labelledby="diet-menu-actions-title">
          <h3 id="diet-menu-actions-title">Opções para o Diário</h3>
          <p className="small muted">{plan.menu?.length ? `${plan.menu.length} ${plan.menu.length === 1 ? 'opção salva' : 'opções salvas'} no Diário.` :
            'Separe as refeições do plano para escolher o que comeu no Diário.'}</p>
          {reading ? <div><p className="feedback loading" role="status">{reading}</p>
            <button type="button" className="button text-button" onClick={cancelReading}>Cancelar leitura</button></div> :
            <div className="diet-input-actions">
              {(plan.text || plan.files.length > 0) && <button type="button" className="button primary" onClick={readPlan}>{plan.menu?.length ? 'Ler plano novamente' : 'Organizar refeições'}</button>}
              <button type="button" className="button secondary" onClick={openReview}>{plan.menu?.length ? 'Revisar opções' : 'Montar opções manualmente'}</button>
            </div>}
          {!plan.text && !plan.files.length && <p className="small muted">Para a leitura automática, cole o texto do plano ou anexe o arquivo.</p>}
        </section>
        {plan.text && <section className="diet-content"><h3>Plano alimentar</h3><p>{plan.text}</p></section>}
        {plan.files.length > 0 && <section><h3>Anexos</h3><ul className="diet-file-list">{plan.files.map((file) => <li key={file.id}>
          <button type="button" className="diet-file-open" aria-expanded={selected === file.id} onClick={(event) => {
            if (selected === file.id) setSelected(null);
            else {
              previewTrigger.current = event.currentTarget;
              setSelected(file.id);
            }
          }}><FileText size={20} aria-hidden="true"/><span><strong>{file.name}</strong><small>{readableFileSize(file.bytes.byteLength)}</small></span><ArrowUpRight size={18} aria-hidden="true"/></button>
        </li>)}</ul></section>}
        {link && (online ? <a className="button secondary" href={link} target="_blank" rel="noopener noreferrer"><Link2 size={18} aria-hidden="true"/> Abrir link original</a> :
          <p className="small muted">Conecte-se à internet para abrir o link original.</p>)}
        {attachment && <div ref={previewTarget} tabIndex={-1}><AttachmentPreview key={attachment.id} attachment={attachment} onClose={() => {
          setSelected(null);
          previewTrigger.current?.focus({ preventScroll: true });
        }}/></div>}
        {confirmDelete ? <div className="diet-delete"><p>Remover a dieta e os anexos deste aparelho?</p><div className="actions wrap">
          <button className="button secondary" type="button" disabled={saving} onClick={() => setConfirmDelete(false)}>Manter dieta</button>
          <button className="button secondary danger" type="button" disabled={saving} onClick={() => save(null)}>Confirmar remoção</button>
        </div></div> : <button className="button text-button danger diet-remove" type="button" disabled={!!reading} onClick={() => setConfirmDelete(true)}><Trash2 size={17} aria-hidden="true"/> Remover dieta</button>}
      </section>}
    </>}
  </div>;
}
