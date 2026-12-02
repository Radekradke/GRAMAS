import React, { useEffect, useRef, useState } from 'react';
import { Camera, ExternalLink, ImageUp, Plus, ScanBarcode, Search } from 'lucide-react';
import { barcodeDetector, fetchProduct, readBarcode, validBarcode } from './barcode.js';

const scanEveryMs = 220;

function stopStream(video) {
  const stream = video?.srcObject;
  stream?.getTracks().forEach((track) => track.stop());
  if (video) video.srcObject = null;
}

// Live camera reader. Calls onCode once with the first valid barcode it sees.
function CameraReader({ onCode, onFailure }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let timer = null;
    (async () => {
      let detector;
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('unsupported'), { name: 'NotSupportedError' });
        const [stream, reader] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }),
          barcodeDetector(),
        ]);
        detector = reader;
        if (!active) return stream.getTracks().forEach((track) => track.stop());
        video.current.srcObject = stream;
        await video.current.play();
        setReady(true);
      } catch (error) {
        if (active) onFailure(error?.name === 'NotAllowedError' || error?.name === 'SecurityError' ? 'denied' : error?.name === 'NotSupportedError' || error?.name === 'NotFoundError' ? 'unsupported' : 'camera');
        return;
      }
      const scan = async () => {
        if (!active) return;
        try {
          if (video.current?.readyState >= 2) {
            const code = await readBarcode(detector, video.current);
            if (code && active) {
              navigator.vibrate?.(40);
              stopStream(video.current);
              return onCode(code);
            }
          }
        } catch {}
        timer = setTimeout(scan, scanEveryMs);
      };
      scan();
    })();
    return () => {
      active = false;
      clearTimeout(timer);
      stopStream(video.current);
    };
  }, []);

  return <div className="barcode-camera">
    <video ref={video} playsInline muted autoPlay aria-label="Imagem da câmera"/>
    <div className="barcode-frame" aria-hidden="true"><i/></div>
    <p className="barcode-hint" role="status">{ready ? 'Aponte para o código de barras da embalagem' : 'Abrindo a câmera…'}</p>
  </div>;
}

const failures = {
  denied: 'O acesso à câmera foi negado. Libere em Ajustes → Safari → Câmera, ou digite os números do código.',
  unsupported: 'Este navegador não abre a câmera aqui. Fotografe o código ou digite os números.',
  camera: 'Não foi possível abrir a câmera. Fotografe o código ou digite os números.',
};

export default function BarcodeLookup({ products = {}, onFood, onCreate }) {
  const [phase, setPhase] = useState('camera');
  const [failure, setFailure] = useState('');
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const photo = useRef(null);
  const session = useRef(0);

  async function lookup(found) {
    const ticket = ++session.current;
    setCode(found);
    setMessage('');
    const saved = products[found];
    if (saved) return onFood({ ...saved, barcode: found });
    setPhase('looking');
    try {
      const food = await fetchProduct(found);
      if (ticket !== session.current) return;
      if (food) return onFood(food);
      setPhase('missing');
    } catch {
      if (ticket !== session.current) return;
      setPhase('offline');
    }
  }

  async function fromPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMessage('');
    try {
      const [detector, bitmap] = await Promise.all([barcodeDetector(), createImageBitmap(file)]);
      const found = await readBarcode(detector, bitmap);
      bitmap.close?.();
      if (found) lookup(found);
      else setMessage('Não encontrei um código de barras na foto. Aproxime a câmera, evite reflexos e tente de novo, ou digite os números.');
    } catch {
      setMessage('Não consegui ler a foto. Digite os números do código.');
    }
  }

  function submitTyped(event) {
    event.preventDefault();
    const found = validBarcode(typed);
    if (!found) return setMessage('Confira os números: o código tem 8, 12 ou 13 dígitos e o último confere os demais.');
    lookup(found);
  }

  const scanning = phase === 'camera' && !failure;
  return <div className="barcode">
    {scanning && <CameraReader onCode={lookup} onFailure={setFailure}/>}
    {phase === 'camera' && failure && <p className="feedback" role="alert">{failures[failure]}</p>}
    {phase === 'looking' && <p className="feedback loading" role="status">Buscando o produto {code}…</p>}
    {phase === 'missing' && <div className="barcode-result" role="status">
      <ScanBarcode size={26} aria-hidden="true"/>
      <div>
        <strong>Produto {code} não encontrado</strong>
        <p className="small muted">Cadastre com os dados da tabela nutricional da embalagem. Ele fica salvo e aparece na próxima leitura.</p>
      </div>
      <button type="button" className="button primary" onClick={() => onCreate(code)}><Plus size={18}/> Cadastrar com o rótulo</button>
      <a className="button text-button" href={`https://world.openfoodfacts.org/cgi/product.pl?type=add&code=${code}`} target="_blank" rel="noreferrer">
        <ExternalLink size={16}/> Ajudar a base aberta
      </a>
    </div>}
    {phase === 'offline' && <div className="barcode-result" role="alert">
      <ScanBarcode size={26} aria-hidden="true"/>
      <div><strong>Sem conexão com a base de produtos</strong><p className="small muted">Produtos que você já registrou funcionam offline. Tente de novo ou cadastre com o rótulo.</p></div>
      <div className="actions wrap">
        <button type="button" className="button secondary" onClick={() => lookup(code)}>Tentar de novo</button>
        <button type="button" className="button primary" onClick={() => onCreate(code)}><Plus size={18}/> Cadastrar</button>
      </div>
    </div>}
    {phase !== 'camera' && phase !== 'looking' && <button type="button" className="button secondary" onClick={() => { session.current++; setFailure(''); setMessage(''); setPhase('camera'); }}>
      <Camera size={18}/> Ler outro código</button>}
    {phase !== 'looking' && <form className="barcode-manual" onSubmit={submitTyped}>
      <label>Ou digite os números do código
        <span className="input-icon"><ScanBarcode size={18}/><input inputMode="numeric" autoComplete="off" maxLength={14} placeholder="Ex.: 7891000100103" value={typed}
          onChange={(event) => { setTyped(event.target.value.replace(/\D/g, '')); setMessage(''); }}/></span>
      </label>
      <button className="button secondary" aria-label="Buscar código digitado"><Search size={18}/></button>
    </form>}
    {phase === 'camera' && <>
      <button type="button" className="button text-button" onClick={() => photo.current.click()}><ImageUp size={18}/> Usar uma foto do código</button>
      <input ref={photo} type="file" accept="image/*" hidden onChange={fromPhoto}/>
    </>}
    {message && <p className="feedback" role="alert">{message}</p>}
    <p className="small muted barcode-credit">Dados de produtos: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, base colaborativa (ODbL). Confira com o rótulo.</p>
  </div>;
}
