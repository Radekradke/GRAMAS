import React, { useState } from 'react';
import { Activity as ActivityIcon, ArrowUpRight, CalendarDays, ChevronDown, Clock3, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import { activities, activityDecimal, activeCalories, dailyBalance, sumActivity } from './activity.js';
import { Calendar } from './Diary.jsx';
import { fromKey, integer, longDate, number } from './data.js';
import { FoodIcon } from './Icons.jsx';

const signed = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0, signDisplay: 'exceptZero' });

export function EnergyBalance({ day, baseline, onSettings, onActivity }) {
  const exercise = sumActivity(day.workouts);
  const { consumed, expenditure, balance, partial } = dailyBalance(day.entries, exercise.kcal, baseline);
  const label = balance === null ? null : balance < 0 ? 'Abaixo do gasto estimado' : balance > 0 ? 'Acima do gasto estimado' : 'Consumo e gasto semelhantes';

  return <section className="panel energy-balance" aria-labelledby="energy-balance-title">
    <header><h2 id="energy-balance-title"><ActivityIcon size={21} aria-hidden="true"/> {balance === null ? 'Energia e atividade' : partial ? 'Saldo parcial' : 'Saldo até agora'}</h2>
      {expenditure !== null && <button className="icon-button" type="button" aria-label="Ajustar gasto de referência" onClick={onSettings}><Settings2 size={20} aria-hidden="true"/></button>}
    </header>
    {balance !== null && <div className="balance-main"><strong>{signed.format(balance)} kcal</strong><span>{label}</span></div>}
    <dl>
      <div><dt>Consumo registrado</dt><dd>{consumed === null ? '—' : `${integer.format(consumed)} kcal`}</dd></div>
      <div><dt>Treinos registrados</dt><dd>{integer.format(exercise.kcal)} kcal</dd></div>
      <div><dt>Gasto total estimado</dt><dd>{expenditure === null ? '—' : `${integer.format(expenditure)} kcal`}</dd></div>
    </dl>
    {expenditure === null ? <p className="small muted">Informe seu gasto diário sem os treinos registrados para calcular o saldo.</p> :
      consumed === null ? <p className="small muted">Registre um alimento com calorias para ver o saldo.</p> :
      <p className="small muted">{partial ? 'Alguns alimentos registrados estão sem valor de energia.' : 'O saldo usa os alimentos e treinos registrados neste dia.'}</p>}
    {expenditure === null && <button className="button secondary balance-action" type="button" onClick={onSettings}>Definir gasto de referência</button>}
    {onActivity && <button className="button text-button balance-action" type="button" onClick={onActivity}>Ver atividades <ArrowUpRight size={17} aria-hidden="true"/></button>}
  </section>;
}

export function ActivityPage({ date, today, day, baseline, onDate, onAdd, onEdit, onRemove, onSettings }) {
  const workouts = day.workouts || [];
  const total = sumActivity(workouts);
  return <>
    <header className="intro section-intro activity-intro">
      <div><div className="date-label"><CalendarDays size={15}/>{longDate.format(fromKey(date))}</div><h1>Atividade</h1><p>Registre seus treinos e acompanhe o gasto de energia.</p></div>
    </header>
    <Calendar date={date} today={today} onDate={onDate}/>
    <section className="activity-picker" aria-labelledby="activity-picker-title">
      <h2 id="activity-picker-title">Qual foi seu treino?</h2>
      <div className="activity-cards">
        {activities.map((item) => <button key={item.id} type="button" className="activity-card panel" onClick={() => onAdd(item)}>
          <img src={item.image} alt="" width="540" height="360" decoding="async"/>
          <span className="activity-card-body"><span><strong>{item.label}</strong><small>{item.caption}</small></span>
            <span className="activity-card-add" aria-hidden="true"><Plus size={18}/></span>
          </span>
        </button>)}
      </div>
    </section>
    <div className="activity-dashboard">
      <section className="panel activity-log" aria-labelledby="activity-log-title">
        <header><h2 id="activity-log-title">Treinos do dia</h2><div className="workout-totals"><span><Clock3 size={16} aria-hidden="true"/> {number.format(total.minutes)} min</span><span><FoodIcon name="calories" size={18}/> {integer.format(total.kcal)} kcal ativas</span></div></header>
        {workouts.length ? <ul>{workouts.map((workout) => {
          const activity = activities.find((item) => item.id === workout.activityId);
          if (!activity) return null;
          const effort = activity.efforts.find((item) => item.met === workout.met);
          return <li key={workout.id}>
            <button type="button" className="workout-title" onClick={() => onEdit(activity, workout)}><span><strong>{activity.label}</strong><small>{number.format(workout.minutes)} min · {effort?.label || 'Esforço registrado'} · {integer.format(workout.kcal)} kcal</small></span><Pencil size={16} aria-hidden="true"/></button>
            <button type="button" className="icon-button remove" aria-label={`Remover treino de ${activity.label}`} onClick={() => onRemove(workout)}><Trash2 size={17} aria-hidden="true"/></button>
          </li>;
        })}</ul> : <p className="small muted">Selecione uma modalidade para registrar seu primeiro treino deste dia.</p>}
      </section>
      <EnergyBalance day={day} baseline={baseline} onSettings={onSettings}/>
    </div>
  </>;
}

export function WorkoutForm({ activity, workout, date, weightKg, onSave }) {
  const [minutes, setMinutes] = useState(workout?.minutes ?? '');
  const [weight, setWeight] = useState(() => String(workout?.weightKg ?? weightKg ?? '').replace('.', ','));
  const [met, setMet] = useState(workout?.met ?? activity.efforts[1].met);
  const [submitted, setSubmitted] = useState(false);
  const validMinutes = activityDecimal(minutes, 1, 1440);
  const validWeight = activityDecimal(weight, 1, 500);
  const kcal = validMinutes === null || validWeight === null ? null : Math.round(activeCalories(met, validWeight, validMinutes));

  function save(event) {
    event.preventDefault();
    setSubmitted(true);
    if (validMinutes === null || validWeight === null) {
      event.currentTarget.querySelector(validMinutes === null ? '#workout-time' : '#workout-weight')?.focus();
      return;
    }
    onSave({ activityId: activity.id, met, minutes: validMinutes, weightKg: validWeight, kcal });
  }

  return <form className="editor workout-form" onSubmit={save}>
    <p className="workout-date"><CalendarDays size={16} aria-hidden="true"/> {longDate.format(fromKey(date))}</p>
    <div className="workout-inputs">
      <label>Duração (min)<input id="workout-time" type="text" maxLength={12} inputMode="decimal" value={minutes} onChange={(event) => setMinutes(event.target.value)} placeholder="Ex.: 30"
        aria-invalid={submitted && validMinutes === null || undefined} aria-describedby={submitted && validMinutes === null ? 'workout-time-error' : undefined}/>
        {submitted && validMinutes === null && <span className="weight-error" id="workout-time-error" role="alert">Use de 1 a 1.440 min.</span>}</label>
      <label>Peso corporal (kg)<input id="workout-weight" type="text" maxLength={12} inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="Ex.: 70"
        aria-invalid={submitted && validWeight === null || undefined} aria-describedby={submitted && validWeight === null ? 'workout-weight-error' : undefined}/>
        {submitted && validWeight === null && <span className="weight-error" id="workout-weight-error" role="alert">Use de 1 a 500 kg.</span>}</label>
    </div>
    <fieldset className="workout-effort"><legend>Intensidade</legend><div className="workout-effort-options">
      {activity.efforts.map((effort) => <label key={effort.met}><input type="radio" name="effort" value={effort.met} checked={met === effort.met} onChange={() => setMet(effort.met)}/>
        <span>{effort.label}</span></label>)}
    </div><p className="small muted">{activity.efforts.find((effort) => effort.met === met)?.detail}</p></fieldset>
    <div className="workout-estimate" role="status"><span>Calorias ativas estimadas</span><strong>{kcal === null ? '—' : `${integer.format(kcal)} kcal`}</strong></div>
    <details className="activity-method"><summary><ChevronDown size={17} aria-hidden="true"/> Como o GRAMA calcula</summary>
      <p className="small muted">O GRAMA combina duração, peso e intensidade usando referências MET para adultos. O cálculo desconta a energia estimada em repouso durante o treino. A estimativa pode variar de pessoa para pessoa.</p>
      {activity.id === 'jump' && <p className="small muted">O Jump usa o trampolim recreativo e valores de aeróbica como referências aproximadas.</p>}
      <a className="small" href={activity.source} target="_blank" rel="noreferrer">Consultar o Adult Compendium of Physical Activities</a>
      {activity.id === 'jump' && <a className="small" href="https://pacompendium.com/conditioning-exercise/" target="_blank" rel="noreferrer">Consultar os valores de aeróbica</a>}
    </details>
    <button className="button primary" type="submit">{workout ? 'Salvar alterações' : 'Registrar treino'}</button>
  </form>;
}

export function BaselineForm({ baseline, onSave }) {
  const [input, setInput] = useState(baseline ?? '');
  return <form className="editor" onSubmit={(event) => { event.preventDefault(); onSave(input === '' ? null : Number(input)); }}>
    <p className="muted">Inclua o que seu corpo gasta em repouso e nas tarefas do dia. Deixe de fora os treinos que você registra no GRAMA.</p>
    <label>Gasto diário sem treino (kcal)<input type="number" min="1" max="20000" step="1" inputMode="numeric" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Se souber, informe aqui"/></label>
    <p className="small muted">Essa referência é usada para calcular o saldo dos dias registrados. Se o campo estiver vazio, você ainda verá as calorias estimadas dos treinos.</p>
    <button className="button primary" type="submit">Salvar referência</button>
  </form>;
}
