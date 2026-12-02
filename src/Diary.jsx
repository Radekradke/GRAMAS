import React, { useRef } from 'react';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, RotateCcw } from 'lucide-react';
import { FoodIcon } from './Icons.jsx';
import Water from './Hydration.jsx';
import { DayScore, Garden, MacroSplit, WeeklyAverages } from './Progress.jsx';
import { advance, clean, dayName, fromKey, integer, longDate, meals, number, nutrients, shortDate, toKey, totals } from './data.js';

export function Calendar({ date, today, onDate }) {
  const current = fromKey(date);
  const first = advance(current, -current.getDay());
  const swipe = useRef(null);
  const move = (weeks) => onDate(toKey(advance(current, weeks * 7)));
  // A horizontal swipe on the strip changes the week, as in the iOS calendar.
  return <nav className="week" aria-label="Semana do diário"
    onTouchStart={(event) => { const touch = event.touches[0]; swipe.current = { x: touch.clientX, y: touch.clientY }; }}
    onTouchEnd={(event) => {
      const start = swipe.current;
      swipe.current = null;
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(touch.clientY - start.y) * 1.5) move(dx < 0 ? 1 : -1);
    }}>
    <button className="icon-button arrow" type="button" aria-label="Semana anterior" onClick={() => move(-1)}><ChevronLeft size={20}/></button>
    <div className="week-days">
      {Array.from({ length: 7 }, (_, index) => {
        const day = advance(first, index);
        const key = toKey(day);
        return <button key={key} type="button" className={'week-day' + (key === today ? ' today' : '')} aria-pressed={key === date} aria-description={longDate.format(day)} onClick={() => onDate(key)}>
          <span>{clean(dayName.format(day))}</span><strong>{String(day.getDate()).padStart(2, '0')}<small> {clean(shortDate.format(day).split(' ').at(-1))}</small></strong>
        </button>;
      })}
    </div>
    <button className="icon-button arrow" type="button" aria-label="Próxima semana" onClick={() => move(1)}><ChevronRight size={20}/></button>
  </nav>;
}

export function Summary({ entries, goal, proteinGoal }) {
  const values = totals(entries);
  const progress = Math.round(values.kcal / goal * 100);
  return <section className="summary" aria-labelledby="summary-title">
    <h2 id="summary-title">Resumo do dia</h2>
    <div className="energy"><strong>{integer.format(values.kcal)} kcal</strong><span>/ {integer.format(goal)} kcal</span></div>
    <progress aria-label="Progresso da meta de energia" value={Math.min(100, progress)} max={100}/>
    <p className="percentage">{integer.format(progress)}% da referência diária</p>
    <dl className="macros">
      {nutrients.map(({ key, label, tone }) => <div key={key}><dt><i className={tone}/>{label}</dt><dd>{number.format(values[key])} g{key === 'protein' && proteinGoal ? <small className="macro-goal">meta {integer.format(proteinGoal)} g</small> : null}</dd></div>)}
    </dl>
    <MacroSplit values={values}/>
    {entries.some((entry) => entry.nutritionMissing?.length) && <p className="summary-note">Totais parciais. Há alimentos sem todos os dados nutricionais.</p>}
  </section>;
}

function MealList({ entries, onAdd, onEdit, onRemove, simple }) {
  return <section className="meals" aria-labelledby="meal-title"><h2 id="meal-title">Refeições</h2>
    <div className="meal-list">{meals.map((meal) => {
      const items = entries.filter((entry) => entry.meal === meal.id);
      return <article className="meal panel" key={meal.id}>
        <button className="meal-main" onClick={() => onAdd(meal.id)} aria-describedby={items.length ? `add-${meal.id}` : undefined}>
          <span className="meal-icon"><FoodIcon name={meal.icon} size={28}/></span>
          <span><strong>{meal.name}</strong><small>{items.length ? `${items.length} ${items.length === 1 ? 'alimento' : 'alimentos'}${simple ? '' : ` · ${integer.format(totals(items).kcal)} kcal`}` : 'Adicionar alimentos'}</small></span>
          <Plus size={24} className="meal-plus"/>
          {items.length > 0 && <span className="sr-only" id={`add-${meal.id}`}>Adicionar alimentos</span>}
        </button>
        {items.length > 0 && <ul>{items.map((entry) => <li key={entry.entryId}>
          <button className="entry-title" onClick={() => onEdit(entry)}><span>{entry.name}<small>{number.format(entry.grams)} g{entry.nutritionMissing?.length ? ' · Nutrição incompleta' : ''}</small></span><Pencil size={16} aria-hidden="true"/></button>
          <button className="icon-button remove" onClick={() => onRemove(entry)} aria-label={`Remover ${entry.name}`}><Trash2 size={17}/></button>
        </li>)}</ul>}
      </article>;
    })}</div>
  </section>;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const relativeDay = { 0: 'Hoje', [-1]: 'Ontem', 1: 'Amanhã' };
const weekdayName = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });

function dayTitle(date, today) {
  const offset = Math.round((fromKey(date) - fromKey(today)) / 86400000);
  return relativeDay[offset] || weekdayName.format(fromKey(date)).replace(/^./, (letter) => letter.toUpperCase());
}

const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });

// The title already names the weekday when it is not today, yesterday or tomorrow.
function dateLine(date, today) {
  const day = fromKey(date);
  const title = dayTitle(date, today);
  return title in titlesWithDate ? `${clean(dayName.format(day))}, ${dayMonth.format(day)}` : dayMonth.format(day);
}
const titlesWithDate = { Hoje: 1, Ontem: 1, Amanhã: 1 };

export function Diary({ simple, date, today, day, goal, onDate, onAdd, onEdit, onRemove, onVision, onWater, onDiet, energyPanel, dietChoices, baseline, onHydrationSettings }) {
  return <>
    <header className="intro diary-intro">
      <div><div className="date-label"><CalendarDays size={15}/>{dateLine(date, today)}</div><h1>{dayTitle(date, today)}</h1></div>
      <div className="diary-intro-actions">
        <button className="button primary hero-action" onClick={() => onAdd()}><Plus size={20}/> Registrar refeição</button>
        <button className="button secondary" type="button" onClick={onDiet}><BookOpen size={19} aria-hidden="true"/> Minha dieta</button>
      </div>
    </header>
    <Calendar date={date} today={today} onDate={onDate}/>
    <div className="diary-grid">
      <div className="diary-main">
        {simple ? <DayScore day={day} goal={goal}/> : <Summary entries={day.entries} goal={goal.kcal} proteinGoal={goal.protein}/>}
        {energyPanel}
        {dietChoices}
        <MealList entries={day.entries} onAdd={onAdd} onEdit={onEdit} onRemove={onRemove} simple={simple}/>
      </div>
      <aside className="diary-aside" aria-label="Captura e hidratação">
        <section className="vision-card panel">
          <img src="/vision-cover.webp" alt="" width="960" height="640" decoding="async"/>
          <div className="vision-copy"><h2>Grama Vision</h2><p>Fotografe uma fruta ou um vegetal inteiro e o GRAMA sugere o alimento. Para pratos e preparações, use a busca.</p><button className="button primary" onClick={onVision}><FoodIcon name="vision" size={20}/> Identificar por foto</button></div>
          <button type="button" className="vision-compact" onClick={onVision}><span className="more-icon"><FoodIcon name="vision" size={22}/></span>
            <span><strong>Foto de fruta ou verdura</strong><small>O GRAMA sugere o alimento</small></span><ChevronRight size={18} aria-hidden="true"/></button>
        </section>
        <Water day={day} goal={goal} isToday={date === today} baseline={baseline} onChange={onWater} onSettings={onHydrationSettings}/>
      </aside>
    </div>
  </>;
}

export function History({ simple, today, days, goal, openDay }) {
  const recorded = Object.entries(days).filter(([, value]) => value.entries.length || value.water || value.workouts?.length).sort(([a], [b]) => b.localeCompare(a));
  const lastWeek = Array.from({ length: 7 }, (_, index) => {
    const date = advance(fromKey(today), index - 6);
    const key = toKey(date);
    return { key, date, energy: totals(days[key]?.entries || []).kcal };
  });
  const max = Math.max(goal.kcal, ...lastWeek.map((day) => day.energy));
  return <><header className="intro section-intro"><div><h1>Histórico</h1><p>Consulte seus registros e acompanhe sua evolução.</p></div></header>
    {recorded.length ? <>
      {simple ? <Garden days={days} goal={goal} today={today} openDay={openDay}/> : <>
      <section className="panel chart" aria-labelledby="chart-title"><h2 id="chart-title">Consumo nos últimos sete dias</h2>
        <div className="chart-bars">{lastWeek.map(({ key, date, energy }) => <button key={key} className="chart-bar" onClick={() => openDay(key)}>
          <span className="chart-value">{integer.format(energy)}<span className="sr-only"> kcal</span></span><span className="bar-space" aria-hidden="true"><i style={{ '--bar': `${energy / max * 100}%` }}/></span><span><span aria-hidden="true">{clean(dayName.format(date))}</span><span className="sr-only">{longDate.format(date)}</span></span>
        </button>)}</div>
      </section>
      <WeeklyAverages days={days} goal={goal} today={today}/>
      </>}
      <section className="record-list"><h2>Dias registrados</h2>{recorded.map(([key, day]) => <button key={key} className="record panel" onClick={() => openDay(key)}><span><strong>{capitalize(longDate.format(fromKey(key)))}</strong><small>{day.entries.length} {day.entries.length === 1 ? 'alimento' : 'alimentos'} · {day.water} {day.water === 1 ? 'copo' : 'copos'}{day.workouts?.length ? ` · ${day.workouts.length} ${day.workouts.length === 1 ? 'treino' : 'treinos'}` : ''}</small></span><span>{simple ? null : `${integer.format(totals(day.entries).kcal)} kcal`} <ChevronRight size={17}/></span></button>)}</section>
    </> : <div className="empty panel"><FoodIcon name="history" size={38}/><h2>Seu histórico começa aqui</h2><p>Os registros do diário aparecem aqui conforme você adiciona refeições, água ou treinos.</p><button className="button primary" onClick={() => openDay(today)}><RotateCcw size={17}/> Abrir diário de hoje</button></div>}
  </>;
}
