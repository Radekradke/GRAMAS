import React, { useEffect, useState } from 'react';
import { Activity as ActivityIcon, ChevronDown, Minus, Plus, Settings2 } from 'lucide-react';
import { FoodIcon } from './Icons.jsx';
import { integer } from './data.js';
import { activities, sumActivity } from './activity.js';
import { clockMinute, displayMinute, hydrationDefaults, hydrationPace, hydrationTotals } from './hydration.js';

export default function Water({ day, goal, isToday, baseline, onChange, onSettings }) {
  const [minute, setMinute] = useState(() => clockMinute(new Date()));
  useEffect(() => {
    if (!isToday) return;
    const update = () => setMinute(clockMinute(new Date()));
    update();
    const tick = setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(tick);
      window.removeEventListener('focus', update);
    };
  }, [isToday]);

  const value = day.water || 0;
  const { waterMl, hydrationStart, hydrationEnd } = { ...hydrationDefaults, ...goal };
  const hydration = hydrationTotals(day);
  const exercise = sumActivity(day.workouts);
  const goalMl = goal.water * waterMl;
  const expected = isToday ? hydrationPace(minute, hydrationStart, hydrationEnd, goalMl) : null;
  const paceDifference = expected === null ? null : hydration.ml - expected;
  const progress = Math.min(100, Math.round(hydration.ml / goalMl * 100));
  const maxPeriod = Math.max(1, ...hydration.periods.map((period) => period.ml));
  const workoutNames = activities.filter((item) => day.workouts?.some((workout) => workout.activityId === item.id)).map((item) => item.label);
  const totalExpenditure = baseline === null ? null : baseline + exercise.kcal;

  return <section className="water panel hydration-card" aria-labelledby="water-title">
    <div className="water-heading"><h2 id="water-title"><FoodIcon name="water" size={27}/> Água</h2>
      <button className="icon-button" type="button" aria-label="Configurar hidratação" onClick={onSettings}><Settings2 size={19} aria-hidden="true"/></button>
    </div>
    <div className="hydration-overview">
      <div className="hydration-vessel" aria-hidden="true">
        <div className="hydration-liquid" style={{ '--water-fill': `${progress}%` }}/><span/>
      </div>
      <div>
        <strong className="hydration-total" aria-live="polite">{integer.format(hydration.ml)}<span className="unit"> mL</span></strong>
        <p>{value} de {goal.water} copos</p>
        <p className="small muted">Meta de {integer.format(goalMl)} mL</p>
      </div>
      <div className="hydration-stepper">
        <button className="icon-button" type="button" disabled={!value} aria-label="Remover um copo" onClick={() => onChange({ delta: -1 })}><Minus size={19} aria-hidden="true"/></button>
        <button className="icon-button hydration-add" type="button" aria-label="Adicionar um copo" onClick={() => onChange({ delta: 1 })}><Plus size={20} aria-hidden="true"/></button>
      </div>
    </div>
    <div className="hydration-progress" role="progressbar" aria-label="Progresso da meta de água" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
      <span style={{ width: progress + '%' }}/>{expected !== null && <i aria-hidden="true" style={{ left: Math.min(99, (expected / goalMl) * 100) + '%' }}/>}
    </div>
    {expected !== null && <p className="small muted hydration-pace">{expected === 0 ? `A referência por horário começa às ${hydrationStart}.` :
      `${integer.format(expected)} mL no ritmo da meta até ${displayMinute(minute)}`}</p>}
    <div className="glasses" aria-label="Copos de água">
      {Array.from({ length: goal.water }, (_, index) => <button key={index} type="button" className="glass" aria-pressed={index < value}
        aria-label={value === index + 1 ? `Reduzir para ${index} copos` : `Registrar ${index + 1} copos`}
        onClick={() => onChange({ count: value === index + 1 ? index : index + 1 })}><FoodIcon name="glass" size={24}/></button>)}
    </div>
    <details className="hydration-detail">
      <summary><ChevronDown size={17} aria-hidden="true"/> Ver hidratação do dia</summary>
      <h3>Água por período</h3>
      <ul className="hydration-periods">{hydration.periods.map(({ label, ml }) => <li key={label}>
        <div><span>{label}</span><strong>{integer.format(ml)} mL</strong></div>
        <div className="hydration-period-bar" aria-hidden="true"><span style={{ width: (ml / maxPeriod * 100) + '%' }}/></div>
      </li>)}</ul>
      {hydration.latestMinute !== null && <p className="small muted">Último registro às {displayMinute(hydration.latestMinute)}.</p>}
      {hydration.untrackedMl > 0 && <p className="small muted">{integer.format(hydration.untrackedMl)} mL sem horário registrado{hydration.legacyCups > 0 ? ', incluindo copos antigos de volume estimado' : ''}.</p>}
      {expected > 0 && <p className="small muted">{paceDifference === 0 ? 'O volume registrado coincide com a referência por horário.' :
        `${integer.format(Math.abs(paceDifference))} mL ${paceDifference < 0 ? 'abaixo' : 'acima'} da referência por horário.`}</p>}
      {isToday && <p className="small muted">A referência divide a meta em partes iguais entre {hydrationStart} e {hydrationEnd}.</p>}
      <section className="hydration-context" aria-label="Atividade e gasto do dia">
        <h3><ActivityIcon size={18} aria-hidden="true"/> Atividade e gasto do dia</h3>
        <dl>
          <div><dt>Treinos registrados</dt><dd>{integer.format(exercise.minutes)} min</dd></div>
          <div><dt>Calorias ativas</dt><dd>{integer.format(exercise.kcal)} kcal</dd></div>
          {totalExpenditure !== null && <div><dt>Gasto total estimado</dt><dd>{integer.format(totalExpenditure)} kcal</dd></div>}
        </dl>
        {workoutNames.length > 0 && <p className="small muted">{workoutNames.join(' · ')}</p>}
        <p className="small muted">A meta de água usa seu volume por copo. Os treinos aparecem ao lado para você comparar o dia.</p>
      </section>
    </details>
  </section>;
}
