import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { number } from './data.js';
import { FoodIcon } from './Icons.jsx';
import { parseScaleReading } from './weight.js';

export default function ScalePhoto({ onUse }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const task = useRef(null);
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(null);
  const [status, setStatus] = useState('idle');

  function stop() {
    const current = task.current;
    task.current = null;
    if (!current) return;
    clearTimeout(current.timeout);
    current.worker?.terminate();
  }

  useEffect(() => () => stop(), []);

  async function readFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    stop();
    setReading(null);
    if (file.size > 30 * 1024 * 1024) {
      setStatus('large');
      return;
    }
    setStatus('loading');
    const current = {};
    task.current = current;
    current.timeout = setTimeout(() => {
      if (task.current !== current) return;
      stop();
      setStatus('failure');
    }, 30000);
    try {
      const { loadScaleReader, prepareScalePhoto } = await import('./scale-photo.js');
      const photo = await prepareScalePhoto(file);
      if (task.current !== current) return;
      const worker = await loadScaleReader();
      if (task.current !== current) {
        await worker.terminate();
        return;
      }
      current.worker = worker;
      const { data } = await worker.recognize(photo);
      if (task.current !== current) return;
      const candidate = parseScaleReading(data.text, data.confidence);
      setReading(candidate);
      setStatus(candidate === null ? 'unreadable' : 'ready');
    } catch {
      if (task.current === current) setStatus('failure');
    } finally {
      if (task.current === current) stop();
    }
  }

  function toggle() {
    if (open) {
      stop();
      setReading(null);
      setStatus('idle');
    }
    setOpen(!open);
  }

  const messages = {
    loading: 'Lendo o visor da balança…',
    large: 'Escolha uma foto de até 30 MB.',
    unreadable: 'Não consegui ler um único valor em gramas. Tente uma foto mais próxima ou digite o peso.',
    failure: 'Não consegui abrir ou analisar a foto. Na primeira leitura, conecte-se à internet. Você também pode digitar o peso.',
  };

  return <div className="scale-photo">
    <button type="button" className="button text-button scale-photo-toggle" aria-expanded={open} aria-controls="scale-photo-options" onClick={toggle}>
      <FoodIcon name="scale" size={20}/> Ler visor da balança
    </button>
    <div id="scale-photo-options" className="scale-photo-options" hidden={!open}>
      <p className="small muted">Fotografe de perto só o visor, com a balança em gramas (g).</p>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={readFile}/>
      <input ref={gallery} type="file" accept="image/*" hidden onChange={readFile}/>
      <div className="scale-photo-actions">
        <button className="button secondary" type="button" disabled={status === 'loading'} onClick={() => camera.current.click()}><FoodIcon name="vision" size={17}/> Câmera</button>
        <button className="button secondary" type="button" disabled={status === 'loading'} onClick={() => gallery.current.click()}><ImagePlus size={17}/> Galeria</button>
      </div>
      {messages[status] && <p className={'feedback' + (status === 'loading' ? ' loading' : '')} role="status">{messages[status]}</p>}
      {status === 'ready' && <div className="scale-reading"><p role="status">Confira o peso sugerido.</p><button type="button" className="button primary" onClick={() => { onUse(reading); toggle(); }}>Usar {number.format(reading)} g</button></div>}
    </div>
  </div>;
}
