import React from 'react';
import { Check } from 'lucide-react';
import { clean, dayName, integer, longDate, number } from './data.js';
import { dayScore, gardenWeek, goodDay, macroSplit, streak, weeklyAverages } from './score.js';

const blades = [
  { x: 14, lean: -7, height: 0.72 },
  { x: 22, lean: -3, height: 0.92 },
  { x: 30, lean: 1, height: 1 },
  { x: 38, lean: 5, height: 0.84 },
  { x: 46, lean: 8, height: 0.66 },
];

// A tuft of grass whose blades grow with the share of habits done.
export function Tuft({ ratio, size = 60, label }) {
  const growth = 0.22 + 0.78 * Math.max(0, Math.min(1, ratio));
  return <svg className="tuft" viewBox="0 0 60 60" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <path className="tuft-soil" d="M6 55.5h48"/>
    <g className="tuft-blades" style={{ '--growth': growth }}>
      {blades.map(({ x, lean, height }, index) => {
        const top = 55 - 48 * height;
        return <path key={index} className={index % 2 ? 'blade-alt' : undefined}
          d={`M${x - 2.6} 55 Q${x - 1.5} ${55 - (55 - top) * 0.55} ${x + lean} ${top} Q${x + 1.8} ${55 - (55 - top) * 0.5} ${x + 2.6} 55 Z`}/>;
      })}
    </g>
  </svg>;
}

export function DayScore({ day, goal }) {
  const score = dayScore(day, goal);
  return <section className="summary day-score" aria-labelledby="day-score-title">
    <div className="day-score-head">
      <div>
        <h2 id="day-score-title" className="day-score-eyebrow">Nota do dia</h2>
        <strong className="day-score-level">{score.level.name}</strong>
        <p>{score.level.message}</p>
      </div>
      <Tuft ratio={score.ratio} size={112}/>
    </div>
    <div className="day-score-meter" role="progressbar" aria-label="Hábitos cuidados hoje" aria-valuemin={0} aria-valuemax={score.total} aria-valuenow={score.done}>
      {score.habits.map((habit) => <i key={habit.id} className={habit.done ? 'done' : undefined}/>)}
    </div>
    <p className="percentage">{score.done} de {score.total} hábitos</p>
    <ul className="habit-list">
      {score.habits.map((habit) => <li key={habit.id} className={habit.done ? 'done' : undefined}>
        <span className="habit-check" aria-hidden="true">{habit.done && <Check size={14} strokeWidth={3}/>}</span>
        <span>{habit.label}<small>{habit.progress}</small></span>
        <span className="sr-only">{habit.done ? 'feito' : 'pendente'}</span>
      </li>)}
    </ul>
  </section>;
}

export function Garden({ days, goal, today, openDay }) {
  const week = gardenWeek(days, goal, today);
  const count = streak(days, goal, today);
  const good = week.filter((item) => item.ratio >= goodDay).length;
  return <section className="panel garden" aria-labelledby="garden-title">
    <header>
      <h2 id="garden-title">Seu gramado</h2>
      <p className="small muted">{count > 1 ? `${count} dias seguidos cuidando de você.` : count === 1 ? 'Um dia bom. Amanhã a sequência continua.' : 'Cada dia com metade dos hábitos faz a grama crescer.'}</p>
    </header>
    <div className="garden-row">
      {week.map(({ key, date, ratio }) => <button key={key} type="button" className={'garden-day' + (key === today ? ' today' : '')} onClick={() => openDay(key)}>
        <Tuft ratio={ratio}/>
        <span>{clean(dayName.format(date))}</span><span className="sr-only">, {longDate.format(date)}: {Math.round(ratio * 100)}% dos hábitos</span>
      </button>)}
    </div>
    <p className="garden-total">{good} de 7 dias bons nesta semana</p>
  </section>;
}

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });

const splitParts = [['protein', 'Proteína'], ['carbs', 'Carboidrato'], ['fat', 'Gordura']];

// Share of energy from each macronutrient, as one stacked bar with its legend.
export function MacroSplit({ values }) {
  const split = macroSplit(values);
  if (!split) return null;
  return <figure className="macro-split">
    <figcaption>De onde vem a energia</figcaption>
    <div className="macro-split-bar" aria-hidden="true">{splitParts.map(([key]) => <i key={key} className={key} style={{ flexGrow: split[key] }}/>)}</div>
    <ul>{splitParts.map(([key, label]) => <li key={key}><i className={key}/>{label}<strong>{percent.format(split[key])}</strong></li>)}</ul>
  </figure>;
}

export function WeeklyAverages({ days, goal, today }) {
  const averages = weeklyAverages(days, today);
  if (!averages) return null;
  const items = [
    { label: 'Energia', value: integer.format(averages.kcal), unit: 'kcal', target: goal.kcal && `${integer.format(averages.kcal / goal.kcal * 100)}% da referência` },
    { label: 'Proteínas', value: number.format(averages.protein), unit: 'g', target: goal.protein && `${integer.format(averages.protein / goal.protein * 100)}% da meta` },
    { label: 'Carboidratos', value: number.format(averages.carbs), unit: 'g' },
    { label: 'Gorduras', value: number.format(averages.fat), unit: 'g' },
  ];
  return <section className="panel weekly-averages" aria-labelledby="averages-title">
    <h2 id="averages-title">Média dos últimos 7 dias</h2>
    <p className="small muted">Considera {averages.days} {averages.days === 1 ? 'dia com registro' : 'dias com registro'}. Dias sem alimentos ficam de fora.</p>
    <dl>{items.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}<span className="unit"> {item.unit}</span>{item.target && <small>{item.target}</small>}</dd></div>)}</dl>
    <MacroSplit values={averages}/>
  </section>;
}
