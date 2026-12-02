import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { foods } from './catalog.js';
import { defaultOption, knownPlannedFood, menuItems, weekdays } from './diet-menu.js';

// Most consumed first, so the browser suggests the common foods before rare ones.
const catalogNames = [...foods].sort((a, b) => b.rank - a.rank).map((food) => food.name);
import { fromKey, longDate, meals, normalize, number, quantityFields } from './data.js';
import { gramText, parseGrams } from './weight.js';

function editableOption(option) {
  return {
    ...option,
    id: option.id || crypto.randomUUID(),
    lines: option.items.map(({ name, grams }) => grams == null ? name : `${name} — ${gramText(grams)} g`).join('\n'),
  };
}

export function DietMenuReview({ options, missed, missingOcr, saving, error, onSave, onCancel }) {
  const [drafts, setDrafts] = useState(() => options.map(editableOption));
  const [formError, setFormError] = useState('');
  const heading = useRef(null);

  useEffect(() => { heading.current?.focus(); }, []);

  function edit(index, changes) {
    setFormError('');
    setDrafts((current) => current.map((entry, position) => position === index ? { ...entry, ...changes } : entry));
  }

  function save(event) {
    event.preventDefault();
    const revised = drafts.map(({ id, name, day, meal, lines }) => ({ id, name: name.trim(), day, meal, items: menuItems(lines) }));
    if (revised.some((item) => !item.name || !item.items.length)) {
      setFormError('Preencha o nome e ao menos um alimento de cada opção.');
      return;
    }
    onSave(revised);
  }

  return <form className="panel diet-menu-review" onSubmit={save} aria-labelledby="diet-menu-review-title">
    <h2 id="diet-menu-review-title" ref={heading} tabIndex={-1}>Revisar opções da dieta</h2>
    <p className="muted">Confira o dia, a refeição e os alimentos do plano. Coloque um alimento por linha. Se a porção estiver em gramas, use um formato como Arroz — 100 g.</p>
    {missed > 0 && <p className="feedback" role="status">{missingOcr
      ? 'A primeira leitura de imagens em português precisa de internet. Confira o plano e adicione o que faltou na revisão.'
      : 'Parte dos anexos ficou sem texto legível. Confira os originais e adicione o que faltou na revisão.'}</p>}
    {!drafts.length && <p className="small muted">Adicione uma opção e transcreva os alimentos como aparecem no plano.</p>}
    {drafts.map((item, index) => <fieldset className="diet-option-fields" key={item.id}>
      <legend>{item.name.trim() || 'Nova opção'}</legend>
      <label>Nome da opção<input value={item.name} maxLength={100} required onChange={(event) => edit(index, { name: event.target.value })}/></label>
      <div className="diet-option-calendar">
        <label>Dia da semana<select value={item.day ?? ''} onChange={(event) => edit(index, { day: event.target.value === '' ? null : Number(event.target.value) })}>
          <option value="">Qualquer dia</option>
          {weekdays.map((name, day) => <option value={day} key={name}>{name}</option>)}
        </select></label>
        <label>Refeição<select value={item.meal} onChange={(event) => edit(index, { meal: event.target.value })}>
          {meals.map((meal) => <option value={meal.id} key={meal.id}>{meal.name}</option>)}
        </select></label>
      </div>
      <label>Alimentos da opção<textarea rows={Math.min(7, Math.max(3, item.lines.split('\n').length))} maxLength={4000} required value={item.lines}
        onChange={(event) => edit(index, { lines: event.target.value })}/></label>
      <button className="button text-button danger" type="button" onClick={() => setDrafts((current) => current.filter(({ id }) => id !== item.id))}>
        <Trash2 size={17} aria-hidden="true"/> Tirar esta opção
      </button>
    </fieldset>)}
    <button className="button secondary" type="button" onClick={() => setDrafts((current) => [...current, editableOption(defaultOption())])}><Plus size={18} aria-hidden="true"/> Adicionar opção</button>
    {(formError || error) && <p className="feedback" role="alert">{formError || error}</p>}
    <div className="actions wrap">
      <button className="button secondary" type="button" disabled={saving} onClick={onCancel}>Cancelar revisão</button>
      <button className="button primary" type="submit" disabled={saving || (!drafts.length && !options.length)}>{saving ? 'Salvando…' : 'Salvar opções no Diário'}</button>
    </div>
  </form>;
}

export function DietChoices({ options, date, onChoose, onDiet }) {
  if (!options.length) return null;
  const dayOfWeek = fromKey(date).getDay();
  const available = options.filter((option) => option.day === null || option.day === dayOfWeek);
  return <section className="diet-choices" aria-labelledby="diet-choices-title">
    <header><h2 id="diet-choices-title"><BookOpen size={22} aria-hidden="true"/> Opções da dieta</h2>
      <button className="button text-button" type="button" onClick={onDiet}>Ver plano</button></header>
    {available.length ? <div className="diet-choice-grid">{available.map((option) => {
      const mealTitle = meals.find((meal) => meal.id === option.meal)?.name;
      return <article className="panel diet-choice" key={option.id}>
      <div>{mealTitle && normalize(mealTitle) !== normalize(option.name) && <span className="small muted">{mealTitle}</span>}<h3>{option.name}</h3></div>
      <ul>{option.items.slice(0, 4).map((item, index) => <li key={index}>{item.name}{item.grams != null && <small> · {number.format(item.grams)} g</small>}</li>)}</ul>
      {option.items.length > 4 && <p className="small muted">Mais {option.items.length - 4} {option.items.length === 5 ? 'item' : 'itens'}</p>}
      <button className="button secondary" type="button" aria-label={'Usar esta opção ' + option.name} onClick={() => onChoose(option)}>
        Usar esta opção <ChevronRight size={17} aria-hidden="true"/>
      </button>
    </article>;
    })}</div> : <p className="small muted">A dieta tem opções para outros dias da semana.</p>}
  </section>;
}

export function PlannedMealForm({ option, date, onSave }) {
  const [meal, setMeal] = useState(option.meal);
  const [items, setItems] = useState(() => option.items.map((item) => ({
    name: item.name, original: item.alternative ? item.name : null, grams: gramText(item.grams), selected: !item.alternative,
  })));
  const [error, setError] = useState('');

  function edit(index, change) {
    setError('');
    setItems((current) => current.map((item, position) => position === index ? { ...item, ...change } : item));
  }

  function save(event) {
    event.preventDefault();
    const selected = items.filter((item) => item.selected);
    if (!selected.length) {
      setError('Selecione ao menos um alimento que você comeu.');
      return;
    }
    if (selected.some(({ name, grams, original }) => !name.trim() || parseGrams(grams) === null || (original && name.trim() === original))) {
      setError('Confira o nome e os gramas de cada item marcado. Nas alternativas, deixe apenas o alimento que você comeu.');
      return;
    }
    onSave(selected.map(({ name, grams }) => {
      const food = knownPlannedFood(name);
      return food ? { ...food, meal, grams: parseGrams(grams) } : {
        ...Object.fromEntries(quantityFields.map((key) => [key, 0])),
        name: name.trim(), meal, grams: parseGrams(grams), nutritionMissing: quantityFields,
      };
    }));
  }

  return <form className="editor planned-meal" onSubmit={save}>
    <p className="small muted">{longDate.format(fromKey(date))}</p>
    <p>Marque o que você comeu e confirme o peso de cada item.</p>
    <label>Refeição<select value={meal} onChange={(event) => setMeal(event.target.value)}>
      {meals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <datalist id="planned-diet-foods">{catalogNames.map((name) => <option key={name} value={name}/>)}</datalist>
    {items.map((item, index) => <fieldset className="planned-food" key={index}>
      <legend>Item {index + 1}</legend>
      <label className="planned-food-check"><input type="checkbox" checked={item.selected} onChange={(event) => edit(index, { selected: event.target.checked })}/>
        <span>{item.original || item.name}</span></label>
      {item.selected && <>
        <div className="diet-option-calendar">
          <label>Alimento<input list="planned-diet-foods" maxLength={220} value={item.name} onChange={(event) => edit(index, { name: event.target.value })}/></label>
          <label>Quantidade (g)<input type="text" inputMode="decimal" maxLength={12} value={item.grams} onChange={(event) => edit(index, { grams: event.target.value })}/></label>
        </div>
        <p className="small muted">{item.original && item.name === item.original ? 'Edite o nome e deixe só a alternativa escolhida.' :
          knownPlannedFood(item.name) ? `Informação nutricional: ${knownPlannedFood(item.name).source}.` : 'Sem valores confirmados no catálogo. Os totais podem ficar parciais.'}</p>
      </>}
    </fieldset>)}
    {error && <p className="feedback" role="alert">{error}</p>}
    <div className="planned-meal-footer"><button className="button primary" type="submit">Registrar alimentos selecionados</button></div>
  </form>;
}
