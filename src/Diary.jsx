import React, { useRef } from 'react';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, CopyPlus, FileText, Plus, Repeat, Star, Trash2, RotateCcw } from 'lucide-react';
import { FoodIcon } from './Icons.jsx';
import Water from './Hydration.jsx';
import { DayScore, Garden, MacroSplit, WeeklyAverages } from './Progress.jsx';
import { favoritesFor, matchingFavorite, mealEntries } from './meals.js';
import { advance, clean, dayName, displayName, fromKey, integer, longDate, meals, number, nutrients, shortDate, toKey, totals } from './data.js';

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
    <div className="energy"><strong>{integer.format(values.kcal)}<span className="unit"> kcal</span></strong><span>de {integer.format(goal)} kcal</span></div>
    <progress aria-label="Progresso da meta de energia" value={Math.min(100, progress)} max={100}/>
    <p className="percentage"><span>{integer.format(progress)}% da referência</span><span>{values.kcal <= goal ? `faltam ${integer.format(goal - values.kcal)} kcal` : `${integer.format(values.kcal - goal)} kcal acima`}</span></p>
    <dl className="macros">
      {nutrients.map(({ key, label, tone }) => <div key={key}><dt><i className={tone}/>{label}</dt><dd>{number.format(values[key])}<span className="unit"> g</span>
        {key === 'protein' && proteinGoal ? <span className="macro-goal"><span className="macro-goal-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, values.protein / proteinGoal * 100)}%` }}/></span>meta {integer.format(proteinGoal)} g</span> : null}</dd></div>)}
    </dl>
    <MacroSplit values={values}/>
    {entries.some((entry) => entry.nutritionMissing?.length) && <p className="summary-note">Totais parciais. Há alimentos sem todos os dados nutricionais.</p>}
  </section>;
}

const kcalOf = (items) => integer.format(totals(items).kcal);

// One-tap shortcuts for an empty meal: what was eaten the day before and the favorites saved for this meal.
function QuickRepeat({ meal, quick, simple }) {
  const yesterday = mealEntries(quick.previous, meal.id);
  const favorites = favoritesFor(quick.recipes, meal.id).slice(0, 3);
  if (!yesterday.length && !favorites.length) return null;
  const detail = (items) => `${items.length} ${items.length === 1 ? 'item' : 'itens'}${simple ? '' : ` · ${kcalOf(items)} kcal`}`;
  return <div className="meal-quick" role="group" aria-label={`Atalhos para ${meal.name}`}>
    {yesterday.length > 0 && <button type="button" className="quick-chip" onClick={() => quick.onRepeat(meal.id, yesterday, 'yesterday')}>
      <Repeat size={16} aria-hidden="true"/><span><strong>{quick.previousLabel}</strong><small>{detail(yesterday)}</small></span></button>}
    {favorites.map((recipe) => <button type="button" key={recipe.id} className="quick-chip" onClick={() => quick.onRepeat(meal.id, recipe.ingredients, 'favorite')}>
      <Star size={16} aria-hidden="true"/><span><strong>{recipe.name.replace(/^[^:]+:\s*/, '')}</strong><small>{detail(recipe.ingredients)}</small></span></button>)}
  </div>;
}

function MealActions({ meal, items, quick }) {
  const favorite = matchingFavorite(quick.recipes, meal.id, items);
  return <div className="meal-actions">
    <button type="button" className="meal-action" aria-pressed={Boolean(favorite)} onClick={() => quick.onFavorite(meal.id, items, favorite)}>
      <Star size={16} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'}/>{favorite ? 'Favorita' : 'Favoritar'}</button>
    {quick.canCopy && <button type="button" className="meal-action" onClick={() => quick.onCopyToToday(meal.id, items)}><CopyPlus size={16} aria-hidden="true"/>Copiar para hoje</button>}
  </div>;
}

function MealList({ entries, onAdd, onEdit, onRemove, simple, quick }) {
  return <section className="meals" aria-labelledby="meal-title"><h2 id="meal-title">Refeições</h2>
    <div className="meal-list">{meals.map((meal) => {
      const items = entries.filter((entry) => entry.meal === meal.id);
      return <article className="meal panel" key={meal.id}>
        <button className="meal-main" onClick={() => onAdd(meal.id)} aria-describedby={items.length ? `add-${meal.id}` : undefined}>
          <span className="meal-icon"><FoodIcon name={meal.icon} size={28}/></span>
          <span><strong>{meal.name}</strong><small>{items.length ? `${items.length} ${items.length === 1 ? 'alimento' : 'alimentos'}` : 'Adicionar alimentos'}</small></span>
          {items.length > 0 && !simple && <span className="meal-total">{integer.format(totals(items).kcal)}<small> kcal</small></span>}
          <Plus size={24} className="meal-plus"/>
          {items.length > 0 && <span className="sr-only" id={`add-${meal.id}`}>Adicionar alimentos</span>}
        </button>
        {items.length > 0 && <ul>{items.map((entry) => {
          const { title, detail } = displayName(entry.name);
          return <li key={entry.entryId}>
            <button className="entry-title" onClick={() => onEdit(entry)}>
              <span className="entry-name"><span className="sr-only">Corrigir </span><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
              <span className="entry-amount"><strong>{number.format(entry.grams)} g</strong>{!simple && !entry.nutritionMissing?.includes('kcal') && <small>{integer.format(entry.kcal * entry.grams / 100)} kcal</small>}{entry.nutritionMissing?.length ? <small className="entry-warning">incompleto</small> : null}</span>
            </button>
            <button className="icon-button remove" onClick={() => onRemove(entry)} aria-label={`Remover ${entry.name}`}><Trash2 size={16}/></button>
          </li>;
        })}</ul>}
        {quick && (items.length ? <MealActions meal={meal} items={items} quick={quick}/> : <QuickRepeat meal={meal} quick={quick} simple={simple}/>)}
      </article>;
    })}</div>
  </section>;
}

// "Quarta, 2 de dezembro": fits one line next to the day total on a phone.
const shortDay = (key) => capitalize(`${weekdayName.format(fromKey(key)).replace('-feira', '')}, ${dayMonth.format(fromKey(key))}`);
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

export function Diary({ simple, date, today, day, goal, onDate, onAdd, onEdit, onRemove, onVision, onWater, onDiet, energyPanel, dietChoices, baseline, onHydrationSettings, quick }) {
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
        <MealList entries={day.entries} onAdd={onAdd} onEdit={onEdit} onRemove={onRemove} simple={simple} quick={quick}/>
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

export function History({ simple, today, days, goal, openDay, weightPanel, onReport }) {
  const recorded = Object.entries(days).filter(([, value]) => value.entries.length || value.water || value.workouts?.length).sort(([a], [b]) => b.localeCompare(a));
  const lastWeek = Array.from({ length: 7 }, (_, index) => {
    const date = advance(fromKey(today), index - 6);
    const key = toKey(date);
    return { key, date, energy: totals(days[key]?.entries || []).kcal };
  });
  // Headroom above the reference keeps its line inside the chart.
  const max = Math.max(goal.kcal * 1.25, ...lastWeek.map((day) => day.energy));
  return <><header className="intro section-intro"><div><h1>Histórico</h1><p>Consulte seus registros e acompanhe sua evolução.</p></div>
    <button type="button" className="button secondary" onClick={onReport}><FileText size={18} aria-hidden="true"/> Relatório para o nutricionista</button></header>
    {recorded.length ? <>
      {simple ? <Garden days={days} goal={goal} today={today} openDay={openDay}/> : <>
      <section className="panel chart" aria-labelledby="chart-title">
        <header className="chart-head"><h2 id="chart-title">Energia na semana</h2><p className="chart-legend"><i aria-hidden="true"/>Referência {integer.format(goal.kcal)} kcal</p></header>
        <div className="chart-bars" style={{ '--goal': `${goal.kcal / max * 100}%` }}>{lastWeek.map(({ key, date, energy }) => {
          const ratio = goal.kcal ? energy / goal.kcal : 0;
          const tone = !energy ? 'no-data' : ratio >= 0.85 && ratio <= 1.15 ? 'near' : ratio > 1.15 ? 'over' : 'under';
          return <button key={key} className={`chart-bar ${tone}${key === today ? ' today' : ''}`} onClick={() => openDay(key)}>
            <span className="chart-value">{energy ? integer.format(energy) : '–'}<span className="sr-only">{energy ? ' kcal' : 'sem registro'}</span></span>
            <span className="bar-space" aria-hidden="true"><i style={{ '--bar': `${energy / max * 100}%` }}/></span>
            <span className="chart-day"><span aria-hidden="true">{key === today ? 'hoje' : clean(dayName.format(date))}</span><span className="sr-only">{longDate.format(date)}</span></span>
          </button>;
        })}</div>
      </section>
      <WeeklyAverages days={days} goal={goal} today={today}/>
      </>}
      {weightPanel}
      <section className="record-list"><h2>Dias registrados</h2>{recorded.map(([key, day]) => <button key={key} className="record panel" onClick={() => openDay(key)}>
        <span className="record-main"><strong>{shortDay(key)}</strong><small>{day.entries.length} {day.entries.length === 1 ? 'alimento' : 'alimentos'} · {day.water} {day.water === 1 ? 'copo' : 'copos'}{day.workouts?.length ? ` · ${day.workouts.length} ${day.workouts.length === 1 ? 'treino' : 'treinos'}` : ''}</small>
          {!simple && goal.kcal ? <span className="record-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, totals(day.entries).kcal / goal.kcal * 100)}%` }}/></span> : null}</span>
        <span className="record-value">{simple ? null : <>{integer.format(totals(day.entries).kcal)}<small> kcal</small></>}<ChevronRight size={17} aria-hidden="true"/></span></button>)}</section>
    </> : <div className="empty panel"><FoodIcon name="history" size={38}/><h2>Seu histórico começa aqui</h2><p>Os registros do diário aparecem aqui conforme você adiciona refeições, água ou treinos.</p><button className="button primary" onClick={() => openDay(today)}><RotateCcw size={17}/> Abrir diário de hoje</button></div>}
    {!recorded.length && weightPanel}
  </>;
}
