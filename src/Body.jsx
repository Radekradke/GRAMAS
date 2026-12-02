import React, { useState } from 'react';
import { Plus, Scale as ScaleIcon, Trash2 } from 'lucide-react';
import { advance, fromKey, integer, number, shortDate, toKey } from './data.js';
import { energyAverage, movingAverage, parseKg, trendReading, weeklySeries, weeklyTrend, weightPoints } from './body.js';

const chartDays = 84;
const width = 340;
const height = 176;
const top = 14;
const weightBottom = 112;
const barTop = 128;
const barBottom = 160;
const signed = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' });

function WeightChart({ days, today, showEnergy, goalKcal }) {
  const start = toKey(advance(fromKey(today), -(chartDays - 1)));
  const points = weightPoints(days).filter((point) => point.key >= start && point.key <= today);
  const smooth = movingAverage(weightPoints(days)).filter((point) => point.key >= start && point.key <= today);
  const weeks = weeklySeries(days, today, chartDays / 7);
  const x = (key) => (fromKey(key) - fromKey(start)) / 86400000 / (chartDays - 1) * (width - 24) + 12;
  const values = points.map((point) => point.kg);
  const low = Math.floor(Math.min(...values) - 0.6);
  const high = Math.ceil(Math.max(...values) + 0.6);
  const y = (kg) => weightBottom - (kg - low) / (high - low || 1) * (weightBottom - top);
  const path = smooth.map((point, index) => `${index ? 'L' : 'M'}${x(point.key).toFixed(1)} ${y(point.kg).toFixed(1)}`).join(' ');
  const energyMax = Math.max(goalKcal || 0, ...weeks.map((week) => week.energy || 0)) * 1.1 || 1;
  const slot = (width - 24) / weeks.length;
  return <figure className="weight-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Peso nas últimas 12 semanas, de ${number.format(points[0].kg)} kg a ${number.format(points.at(-1).kg)} kg.`}>
      {[low, (low + high) / 2, high].map((kg) => <g key={kg} className="weight-grid">
        <line x1="12" x2={width - 12} y1={y(kg)} y2={y(kg)}/><text x={width - 12} y={y(kg) - 4} textAnchor="end">{number.format(kg)}</text>
      </g>)}
      {showEnergy && weeks.map((week, index) => week.energy ? <rect key={week.end} className="weight-energy" x={12 + index * slot + 3} width={slot - 6}
        y={barBottom - week.energy / energyMax * (barBottom - barTop)} height={week.energy / energyMax * (barBottom - barTop)} rx="2"/> : null)}
      {showEnergy && goalKcal ? <line className="weight-energy-goal" x1="12" x2={width - 12} y1={barBottom - goalKcal / energyMax * (barBottom - barTop)} y2={barBottom - goalKcal / energyMax * (barBottom - barTop)}/> : null}
      {points.map((point) => <circle key={point.key} className="weight-dot" cx={x(point.key)} cy={y(point.kg)} r="2.6"/>)}
      {smooth.length > 1 && <path className="weight-line" d={path}/>}
      <text className="weight-axis" x="12" y={height - 2}>{shortDate.format(fromKey(start))}</text>
      <text className="weight-axis" x={width - 12} y={height - 2} textAnchor="end">hoje</text>
    </svg>
    <figcaption className="weight-legend">
      <span><i className="legend-line"/>Média de 7 dias</span><span><i className="legend-dot"/>Pesagens</span>
      {showEnergy && <span><i className="legend-bar"/>kcal média da semana</span>}
    </figcaption>
  </figure>;
}

export function WeightPanel({ days, today, simple, goal, objective, onLog }) {
  const points = weightPoints(days);
  const last = points.at(-1);
  const trend = weeklyTrend(points, today);
  const energy = energyAverage(days, today);
  const reading = trendReading(trend, objective);
  return <section className="panel weight-panel" aria-labelledby="weight-title">
    <header className="weight-head">
      <h2 id="weight-title">Peso</h2>
      <button type="button" className="button secondary" onClick={() => onLog()}><Plus size={18}/> Registrar</button>
    </header>
    {last ? <p className="weight-now"><strong>{number.format(last.kg)}<span className="unit"> kg</span></strong><small>{last.key === today ? 'hoje' : `em ${shortDate.format(fromKey(last.key))}`}</small></p>
      : <p className="small muted">Pese-se de manhã, em jejum, 2 ou 3 vezes por semana. A média mostra a direção.</p>}
    {points.some((point) => point.key >= toKey(advance(fromKey(today), -(chartDays - 1)))) && <WeightChart days={days} today={today} showEnergy={!simple} goalKcal={goal?.kcal}/>}
    {last && <dl className="weight-stats">
      <div><dt>Tendência (4 semanas)</dt><dd>{trend === null ? <small>Registre ao menos 3 pesagens em 10 dias</small> : <>{signed.format(trend)}<span className="unit"> kg/semana</span></>}</dd></div>
      {!simple && <div><dt>Energia média no período</dt><dd>{energy ? <>{integer.format(energy.kcal)}<span className="unit"> kcal/dia</span></> : <small>Sem refeições registradas</small>}</dd></div>}
    </dl>}
    {reading && <p className={`weight-reading ${reading.tone}`}>{reading.text}</p>}
    {points.length > 0 && <button type="button" className="button text-button weight-history" onClick={() => onLog(last.key)}>Corrigir última pesagem</button>}
  </section>;
}

export function WeightForm({ date, today, days, onSave }) {
  const [key, setKey] = useState(date || today);
  const existing = days[key]?.bodyWeight;
  const [value, setValue] = useState(existing ? String(existing).replace('.', ',') : '');
  const [error, setError] = useState('');
  const kg = parseKg(value);
  return <form className="editor weight-form" onSubmit={(event) => {
    event.preventDefault();
    if (kg === null) return setError('Informe o peso em kg, por exemplo 68,4.');
    onSave(key, kg);
  }}>
    <label>Dia<input type="date" required max={today} value={key} onChange={(event) => {
      setKey(event.target.value);
      const saved = days[event.target.value]?.bodyWeight;
      setValue(saved ? String(saved).replace('.', ',') : '');
      setError('');
    }}/></label>
    <label htmlFor="body-weight">Peso</label>
    <div className="portion-input">
      <input id="body-weight" type="text" inputMode="decimal" autoFocus maxLength={6} placeholder="Ex.: 68,4" value={value}
        aria-invalid={Boolean(error) || undefined} onChange={(event) => { setValue(event.target.value); setError(''); }}/>
      <span aria-hidden="true">kg</span>
    </div>
    {error && <p className="weight-error" role="alert">{error}</p>}
    <p className="small muted"><ScaleIcon size={14} aria-hidden="true"/> Use a mesma balança, no mesmo horário. Variações de um dia para o outro são normais.</p>
    <div className="sheet-footer">
      <button className="button primary">Salvar peso</button>
      {existing && <button type="button" className="button text-button danger" onClick={() => onSave(key, null)}><Trash2 size={16}/> Apagar pesagem</button>}
    </div>
  </form>;
}
