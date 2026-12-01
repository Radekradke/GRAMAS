import React, { useEffect, useRef, useState } from 'react';
import { Bluetooth, ImagePlus, Plus, RotateCcw, Search } from 'lucide-react';
import { foods, normalize, number } from './data.js';
import { FoodIcon } from './Icons.jsx';
import workerUrl from './vision.worker.js?worker&url';

export function Vision({ onFood, onSearch }) {
  const [photo, setPhoto] = useState(null);
  const [status, setStatus] = useState('idle');
  const [matches, setMatches] = useState([]);
  const camera = useRef(null);
  const gallery = useRef(null);
  const worker = useRef(null);
  const task = useRef(0);
  const timeout = useRef(null);

  useEffect(() => () => {
    task.current++;
    worker.current?.terminate();
    clearTimeout(timeout.current);
  }, []);
  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo);
  }, [photo]);

  async function readFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhoto(URL.createObjectURL(file));
    setMatches([]);
    setStatus('loading');
    const current = ++task.current;
    clearTimeout(timeout.current);
    worker.current?.terminate();
    worker.current = null;
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error('too-large');
      const original = await createImageBitmap(file);
      const factor = Math.min(1, 768 / Math.max(original.width, original.height));
      const bitmap = factor < 1 ? await createImageBitmap(original, {
        resizeWidth: Math.max(1, Math.round(original.width * factor)),
        resizeHeight: Math.max(1, Math.round(original.height * factor)),
      }).finally(() => original.close()) : original;
      if (current !== task.current) {
        bitmap.close();
        return;
      }
      const active = new Worker('/vision-worker.js');
      worker.current = active;

      function fail() {
        if (current !== task.current) return;
        clearTimeout(timeout.current);
        setStatus('error');
        active.terminate();
        worker.current = null;
      }
      timeout.current = setTimeout(fail, 45000);
      active.onerror = fail;
      active.onmessage = ({ data }) => {
        if (current !== task.current) return;
        if (data.status) {
          setStatus(data.status);
          return;
        }
        if (data.failed) {
          fail();
          return;
        }
        clearTimeout(timeout.current);
        const found = data.categories.flatMap(({ categoryName }) => foods.filter((food) => food.label &&
          categoryName.toLowerCase().split(/,\s*/).includes(food.label)));
        setMatches([...new Map(found.map((food) => [food.id, food])).values()]);
        setStatus(found.length ? 'found' : 'unknown');
        active.terminate();
        worker.current = null;
      };
      active.postMessage({ bitmap, moduleUrl: new URL(workerUrl, location.href).href }, [bitmap]);
    } catch (error) {
      if (current === task.current) setStatus(error.message === 'too-large' ? 'too-large' : 'invalid');
    }
  }

  const busy = status === 'loading' || status === 'classifying';
  const messages = {
    loading: 'Preparando o modelo local…',
    classifying: 'Analisando a foto…',
    unknown: 'Não reconheci uma fruta ou vegetal nesta foto. Para pratos e preparações, busque o alimento pelo nome.',
    error: 'A análise não pôde ser concluída. Na primeira utilização, abra este recurso com internet para baixar o modelo.',
    invalid: 'O navegador não conseguiu abrir a foto. Tente outra imagem ou adicione o alimento pela busca.',
    'too-large': 'Escolha uma foto de até 30 MB.',
    found: 'Confira a sugestão e ajuste o alimento e a quantidade antes de registrar.',
  };

  return <div className="vision-flow">
    {photo && !['invalid', 'too-large'].includes(status) ? <img className="captured-photo" src={photo} alt="Foto selecionada para análise"/> : <div className="capture-intro"><FoodIcon name="vision" size={44}/><p>Reconhece frutas e vegetais inteiros, um por vez. Pratos montados e preparações ainda não são identificados. A análise é feita no dispositivo e a foto não é enviada.</p></div>}
    <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={readFile}/>
    <input ref={gallery} type="file" accept="image/*" hidden onChange={readFile}/>
    {status !== 'idle' && <p className={'feedback' + (busy ? ' loading' : '')} role="status">{messages[status]}</p>}
    {matches.map((food) => <button key={food.id} className="food-option" onClick={() => onFood(food)}><span>{food.name}<small>{food.kcal} kcal por 100 g · TACO</small></span><Plus size={20}/></button>)}
    <div className="actions wrap"><button className="button primary" disabled={busy} onClick={() => camera.current.click()}><FoodIcon name="vision" size={19}/>{photo ? 'Nova foto' : 'Abrir câmera'}</button>
    <button className="button secondary" disabled={busy} onClick={() => gallery.current.click()}><ImagePlus size={18}/> Escolher foto</button></div>
    {['unknown', 'error', 'invalid', 'too-large'].includes(status) && <button className="button text-button" onClick={onSearch}><Search size={18}/> Continuar pela busca</button>}
    {status === 'idle' && <p className="muted small">Se a câmera estiver bloqueada, você pode escolher uma foto da galeria.</p>}
  </div>;
}

const WEIGHT_SERVICE = 0x181d;
const WEIGHT_MEASUREMENT = 0x2a9d;

export function Scale({ onFood }) {
  const [reading, setReading] = useState('');
  const [base, setBase] = useState(0);
  const [ingredient, setIngredient] = useState('');
  const [connection, setConnection] = useState('idle');
  const state = useRef(null);
  const mounted = useRef(true);
  const bluetooth = Boolean(navigator.bluetooth);
  const grams = reading === '' ? null : Math.round((Number(reading) - base) * 10) / 10;
  const choices = ingredient.trim() ? foods.filter((food) => normalize(food.name).includes(normalize(ingredient.trim()))) : [];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const active = state.current;
      if (!active) return;
      active.device.removeEventListener('gattserverdisconnected', active.disconnected);
      active.characteristic?.removeEventListener('characteristicvaluechanged', active.measure);
      active.device.gatt?.disconnect();
      state.current = null;
    };
  }, []);

  async function connect() {
    setConnection('connecting');
    let device;
    try {
      device = await navigator.bluetooth.requestDevice({ filters: [{ services: [WEIGHT_SERVICE] }] });
      if (!mounted.current) return;
      const measure = ({ target: { value } }) => {
        if (value.byteLength < 3) return;
        const raw = value.getUint16(1, true);
        if (raw === 0xffff) return;
        const pounds = value.getUint8(0) & 1;
        setReading(String(Math.round(raw * (pounds ? 4.5359237 : 5) * 10) / 10));
      };
      const disconnected = () => {
        const active = state.current;
        device.removeEventListener('gattserverdisconnected', disconnected);
        active?.characteristic?.removeEventListener('characteristicvaluechanged', measure);
        state.current = null;
        if (mounted.current) setConnection('idle');
      };
      const active = { device, measure, disconnected, characteristic: null };
      state.current = active;
      device.addEventListener('gattserverdisconnected', disconnected);
      const server = await device.gatt.connect();
      if (!mounted.current) { device.gatt.disconnect(); return; }
      const service = await server.getPrimaryService(WEIGHT_SERVICE);
      const characteristic = await service.getCharacteristic(WEIGHT_MEASUREMENT);
      if (!mounted.current) return;
      active.characteristic = characteristic;
      characteristic.addEventListener('characteristicvaluechanged', measure);
      await characteristic.startNotifications();
      if (mounted.current) setConnection('connected');
    } catch (error) {
      const active = state.current;
      if (active) {
        device.removeEventListener('gattserverdisconnected', active.disconnected);
        active.characteristic?.removeEventListener('characteristicvaluechanged', active.measure);
        device.gatt?.disconnect();
        state.current = null;
      }
      if (mounted.current) setConnection(error.name === 'NotFoundError' ? 'idle' : 'error');
    }
  }

  function useWeight(food) {
    if (!(grams > 0) || Number(reading) > 100000) return;
    onFood(food, grams, () => {
      setBase(Number(reading));
      setIngredient('');
    });
  }

  return <>
    <header className="intro section-intro"><div><h1>Grama Scale</h1><p>Pese vários ingredientes no mesmo recipiente, um de cada vez.</p></div></header>
    <div className="scale-layout">
      <section className="panel tool-panel">
        <div className="tool-display"><FoodIcon name="scale" size={34}/><span>Peso do ingrediente</span><strong>{grams === null ? '—' : number.format(grams)} <small>g</small></strong></div>
        <label>Peso total na balança (g)<input type="number" min="0" max="100000" step="0.1" inputMode="decimal" value={reading} onChange={(event) => setReading(event.target.value)}/></label>
        <div className="actions wrap"><button className="button secondary" disabled={reading === '' || Number(reading) < 0 || Number(reading) > 100000} onClick={() => setBase(Number(reading))}><RotateCcw size={17}/> Definir tara</button>
          {base > 0 && <button className="button text-button" onClick={() => setBase(0)}>Zerar tara</button>}</div>
        <p className="muted small">Tara atual: {number.format(base)} g. A tara é atualizada ao transferir um ingrediente para o registro.</p>
      </section>
      <section className="panel tool-panel"><h2>Adicionar ingrediente</h2><label>Buscar alimento<input type="search" value={ingredient} placeholder="Ex.: arroz" onChange={(event) => setIngredient(event.target.value)}/></label>
        {ingredient && !choices.length && <p className="muted">Nenhum resultado no catálogo.</p>}
        {choices.map((food) => <button key={food.id} className="food-option" disabled={!(grams > 0) || Number(reading) > 100000} onClick={() => useWeight(food)}>{food.name}<Plus size={18}/></button>)}
        <div className="scale-connection">
          {bluetooth && <button className="button secondary" disabled={connection === 'connecting'} onClick={() => connection === 'connected' ? state.current?.device.gatt?.disconnect() : connect()}><Bluetooth size={18}/>{connection === 'connected' ? 'Desconectar balança' : connection === 'connecting' ? 'Conectando…' : 'Conectar balança'}</button>}
          <p className="muted small" role="status">{!bluetooth ? 'Neste navegador, digite o valor exibido na sua balança.' : connection === 'error' ? 'A conexão falhou. Você ainda pode digitar o peso.' : 'Conexão disponível para dispositivos com o serviço Bluetooth Weight Scale.'}</p>
        </div>
      </section>
    </div>
  </>;
}
