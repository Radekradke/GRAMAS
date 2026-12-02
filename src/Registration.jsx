import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Minus, Plus, ScanBarcode, Search } from 'lucide-react';
import { fromKey, integer, longDate, meals, normalize, number, nutrients, quantityFields, totals } from './data.js';
import { commonFoods, entryFields, findFood, searchCatalog, sources } from './catalog.js';
import { FoodIcon } from './Icons.jsx';
import { Vision } from './Tools.jsx';
import ScalePhoto from './ScalePhoto.jsx';
import BarcodeLookup from './Barcode.jsx';
import { gramText, parseGrams } from './weight.js';

const labels = { kcal: 'Energia (kcal)', ...Object.fromEntries(nutrients.map((item) => [item.key, item.short + ' (g)'])) };
const portions = [50, 100, 150, 200];
const modes = [
  { id: 'search', name: 'Buscar', icon: <Search size={18}/> },
  { id: 'barcode', name: 'Código', icon: <ScanBarcode size={18}/> },
  { id: 'photo', name: 'Foto', icon: <FoodIcon name="vision" size={18}/> },
  { id: 'recipes', name: 'Receitas', icon: <FoodIcon name="recipe" size={18}/> },
];

function searchFoods(items, query) {
  const words = query.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const name = normalize(item.name);
    return words.every((word) => name.includes(word));
  }).sort((a, b) => Number(normalize(b.name).startsWith(query)) - Number(normalize(a.name).startsWith(query)));
}

const sourceName = (food) => food.source === 'IBGE' ? 'IBGE' : 'TACO';

function FoodList({ query, rawQuery, recent, onSelect }) {
  const [limit, setLimit] = useState(6);
  const matches = query ? searchCatalog(rawQuery, 40) : commonFoods;
  const shown = query ? matches : matches.slice(0, limit);
  const previous = query ? searchFoods(recent, query).filter((item) => !item.id) : recent;
  return <>
    {previous.length > 0 && <section className="registration-recent" aria-label="Alimentos recentes">
      <h3>Recentes</h3>
      <div className="recent-items">{previous.map((item) => <button type="button" key={item.name} className="recent-food" onClick={() => onSelect(item, item.grams)}>
        <span>{item.name}</span><small>{number.format(item.grams)} g</small>
      </button>)}</div>
    </section>}
    <section aria-label="Catálogo de alimentos">
      <div className="catalog-heading"><h3>{query ? 'Resultados' : 'Mais comuns'}</h3>
        <span className="small">Fontes: <a href={sources.TACO.url} target="_blank" rel="noreferrer" title={sources.TACO.label}>TACO</a> e <a href={sources.IBGE.url} target="_blank" rel="noreferrer" title={sources.IBGE.label}>IBGE</a></span></div>
      {matches.length ? <ul className="registration-results">{shown.map((item) => <li key={item.id}><button type="button" className="food-option" onClick={() => onSelect(item)}>
        <span>{item.name}<small>{integer.format(item.kcal)} kcal por 100 g · {sourceName(item)}{item.measures.length ? ' · medidas caseiras' : ''}</small></span><Plus size={20}/>
      </button></li>)}</ul> : <p className="feedback">Nenhum alimento no catálogo com esse nome. Tente outra palavra ou crie o alimento.</p>}
      {query && matches.length === 40 && <p className="small muted">Mostrando os 40 resultados mais comuns. Digite mais palavras para refinar.</p>}
      {!query && shown.length < matches.length && <button type="button" className="button text-button" onClick={() => setLimit((value) => value + 6)}>Ver mais alimentos</button>}
    </section>
  </>;
}

function Portion({ entry, food, setFood, weight, setWeight, photoSuggestion, onBack, onSave, allowAnother }) {
  const heading = useRef(null);
  const weightInput = useRef(null);
  const [weightError, setWeightError] = useState(false);
  const measures = food.measures || findFood(food.id)?.measures || [];
  const [measure, setMeasure] = useState('');
  const [count, setCount] = useState(1);
  const grams = parseGrams(weight);
  const custom = !food.id;
  const missing = quantityFields.filter((key) => food[key] === '' || food[key] == null);
  const amounts = Object.fromEntries(quantityFields.map((field) => [field, Number(food[field] || 0)]));
  const subtotals = grams === null || missing.length === quantityFields.length ? null : totals([{ ...amounts, grams }]);
  const nameField = <label>Nome do alimento<input name="foodName" value={food.name} required maxLength={100} onChange={(event) => {
    event.target.setCustomValidity('');
    setFood({ ...food, name: event.target.value });
  }}/></label>;

  useEffect(() => {
    const dialog = heading.current?.closest('dialog');
    if (dialog) dialog.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, []);

  function updateWeight(value, keepMeasure = false) {
    setWeight(value);
    setWeightError(false);
    if (!keepMeasure) setMeasure('');
  }

  function useMeasure(index, amount) {
    setMeasure(index);
    setCount(amount);
    if (index !== '') updateWeight(gramText(Math.round(measures[index].grams * amount * 10) / 10), true);
  }

  function confirm(event) {
    event.preventDefault();
    if (!food.name.trim()) {
      const name = event.currentTarget.elements.namedItem('foodName');
      name.setCustomValidity('Digite o nome do alimento.');
      name.reportValidity();
      return;
    }
    if (grams === null) {
      setWeightError(true);
      weightInput.current.focus();
      return;
    }
    const another = event.nativeEvent.submitter?.value === 'another';
    onSave({ ...entryFields(food), ...amounts, name: food.name.trim(), grams, nutritionMissing: missing.length ? missing : undefined }, another);
  }

  return <form className="registration-portion" onInvalidCapture={(event) => {
    const details = event.target.closest('details');
    if (details) details.open = true;
  }} onSubmit={confirm}>
    <div className="chosen-food">
      <div><h3 ref={heading} tabIndex={-1}>{food.name.trim() || 'Alimento próprio'}</h3>
      <p>{photoSuggestion ? 'Sugestão da foto. Confira o alimento.' : food.barcode && custom ? `Código ${food.barcode} · valores do rótulo` : custom ? 'Alimento inserido manualmente'
        : food.source === 'OFF' ? 'Open Food Facts · confira com o rótulo' : food.source === 'label' ? `Código ${food.barcode} · valores do rótulo` : `Informação nutricional: ${food.source === 'IBGE' ? 'IBGE, POF 2008–2009' : 'TACO, 4ª edição'}`}</p></div>
      {onBack && <button type="button" className="button text-button" onClick={onBack}><ChevronLeft size={16}/> Trocar</button>}
    </div>
    {custom && nameField}
    <div className="portion-box">
      {measures.length > 0 && <div className="measure-picker">
        <label>Medida caseira<select value={measure} onChange={(event) => useMeasure(event.target.value === '' ? '' : Number(event.target.value), count)}>
          <option value="">Escolher medida</option>
          {measures.map((item, index) => <option key={item.label} value={index}>{item.label} ({number.format(item.grams)} g)</option>)}
        </select></label>
        {measure !== '' && <div className="measure-count" role="group" aria-label="Quantidade de medidas">
          <span className="measure-count-label" aria-hidden="true">Quantas medidas</span>
          <button type="button" className="icon-button" aria-label="Menos meia medida" disabled={count <= 0.5} onClick={() => useMeasure(measure, count - 0.5)}><Minus size={17}/></button>
          <output aria-live="polite">{number.format(count)}</output>
          <button type="button" className="icon-button" aria-label="Mais meia medida" disabled={count >= 20} onClick={() => useMeasure(measure, count + 0.5)}><Plus size={17}/></button>
        </div>}
      </div>}
      {measures.length > 0 && <p className="small muted measure-note">{food.barcode ? 'Porção informada na embalagem.' : 'Medidas referidas na Pesquisa de Orçamentos Familiares do IBGE. Para mais precisão, pese o alimento.'}</p>}
      <label htmlFor="portion-grams">Quantidade (g)</label>
      <div className="portion-input">
        <input id="portion-grams" ref={weightInput} type="text" inputMode="decimal" value={weight} maxLength={12} placeholder="Ex.: 125,5"
          aria-invalid={weightError || undefined} aria-describedby={weightError ? 'portion-error' : undefined} onChange={(event) => updateWeight(event.target.value)}/>
        <span aria-hidden="true">g</span>
      </div>
      {weightError && <p id="portion-error" role="alert" className="weight-error">Informe um peso entre 0,1 e 100.000 g.</p>}
      <div className="portion-picks" aria-label="Porções rápidas">{portions.map((value) => <button type="button" key={value} aria-pressed={grams === value} onClick={() => updateWeight(String(value))}>{value} g</button>)}</div>
      <ScalePhoto onUse={(value) => { updateWeight(gramText(value)); weightInput.current.focus({ preventScroll: true }); }}/>
    </div>
    {subtotals && <div className="portion-nutrition">
      <div><span>Energia da porção</span><strong>{missing.includes('kcal') ? '—' : `${integer.format(subtotals.kcal)} kcal`}</strong></div>
      <dl>{nutrients.map(({ key, label }) => <div key={key}><dt>{label}</dt><dd>{missing.includes(key) ? '—' : `${number.format(subtotals[key])} g`}</dd></div>)}</dl>
      {!custom && (food.fiber != null || food.sodium != null) && <p className="small muted portion-extra">
        {food.fiber != null && `Fibras ${number.format(food.fiber * grams / 100)} g`}{food.fiber != null && food.sodium != null && ' · '}
        {food.sodium != null && `Sódio ${integer.format(food.sodium * grams / 100)} mg`}</p>}
    </div>}
    <details className="registration-details">
      <summary><ChevronDown size={17} aria-hidden="true"/>{custom ? 'Preencher informação nutricional' : missing.length ? 'Completar valores do rótulo' : 'Editar nome ou valores nutricionais'}</summary>
      {!custom && nameField}
      <p className="small muted">{food.barcode ? 'Valores por 100 g (ou 100 mL), como na coluna “100 g” da tabela nutricional. Campos vazios não entram no total.' : custom ? 'Se souber, preencha os valores por 100 g. Campos vazios não entram no total.' : 'Valores por 100 g. Consulte o rótulo ou sua fonte nutricional.'}</p>
      <div className="nutrition-fields">{quantityFields.map((key) => <label key={key}>{labels[key]}<input type="number" min="0" max={key === 'kcal' ? 1000 : 100}
        required={!custom && !food.barcode} step="any" inputMode="decimal" value={food[key] ?? ''} onChange={(event) => setFood({ ...food, [key]: event.target.value })}/></label>)}</div>
    </details>
    <div className="registration-footer">
      <button className="button primary" type="submit">{entry ? 'Salvar alterações' : 'Confirmar alimento'}</button>
      {allowAnother && <button className="button text-button" type="submit" value="another"><Plus size={18}/> Salvar e adicionar outro</button>}
    </div>
  </form>;
}

// On a phone the keyboard covers half the sheet, so the search field moves up under the header.
function raiseField(event) {
  if (!matchMedia('(max-width:590px)').matches) return;
  const field = event.currentTarget.closest('label');
  const dialog = field.closest('dialog');
  const header = dialog?.querySelector('.dialog-inner > header');
  if (!dialog) return;
  setTimeout(() => dialog.scrollTo({ top: field.offsetTop - (header?.offsetHeight || 0) - 8, behavior: 'smooth' }), 60);
}

function createDraft(item) {
  if (!item) return null;
  const { entryId, updatedAt, meal, grams, nutritionMissing, ...draft } = item;
  const missing = nutritionMissing || [];
  for (const key of missing) draft[key] = '';
  return draft;
}

export default function Registration({ date, meal, entry, prefilled, grams, initialMode, recent, recipes, products, onSave, onSaveRecipe, allowAnother }) {
  const [selectedMeal, setMeal] = useState(entry?.meal || meal || 'breakfast');
  const [mode, setMode] = useState(initialMode || 'search');
  const [food, setFood] = useState(() => createDraft(entry || prefilled));
  const [weight, setWeight] = useState(gramText(entry?.grams ?? grams));
  const [query, setQuery] = useState('');
  const [recipeQuery, setRecipeQuery] = useState('');
  const [captureSession, setCaptureSession] = useState(0);
  const [photoOpened, setPhotoOpened] = useState(initialMode === 'photo');
  const [photoSuggestion, setPhotoSuggestion] = useState(false);
  const [savedLabel, setSavedLabel] = useState('');
  const queryText = normalize(query.trim());
  const focusMode = useRef(false);
  const modeButtons = useRef({});
  const availableRecipes = searchFoods(recipes, normalize(recipeQuery.trim()));

  useEffect(() => {
    if (!food && focusMode.current) {
      const control = modeButtons.current[mode];
      const dialog = control?.closest('dialog');
      if (dialog) dialog.scrollTop = 0;
      control?.focus({ preventScroll: true });
      focusMode.current = false;
    }
  }, [food, mode]);

  function showMode(next) {
    if (next === 'photo') setPhotoOpened(true);
    setMode(next);
  }

  function select(item, amount, fromPhoto = false) {
    setFood(createDraft(item));
    setSavedLabel('');
    setWeight(gramText(amount ?? grams));
    setPhotoSuggestion(fromPhoto);
  }

  function back(next = mode) {
    focusMode.current = true;
    setFood(null);
    showMode(next);
  }

  function save(item, another) {
    onSave({ ...item, meal: selectedMeal }, another, food?.measures);
    if (!another) return;
    setSavedLabel(item.name + ' registrado.');
    setCaptureSession((value) => value + 1);
    setPhotoOpened(false);
    setQuery('');
    back('search');
  }

  return <div className="registration">
    <div className="registration-context">
      <label>Refeição<select value={selectedMeal} onChange={(event) => setMeal(event.target.value)}>{meals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <span>{longDate.format(fromKey(date))}</span>
    </div>
    {food ? <Portion entry={entry} food={food} setFood={setFood} weight={weight} setWeight={setWeight}
      photoSuggestion={photoSuggestion} onBack={entry ? undefined : () => back()} onSave={save} allowAnother={allowAnother}/> :
      <div className="registration-methods" role="group" aria-label="Forma de registrar">
        {modes.filter((item) => item.id !== 'recipes' || recipes.length).map((item) => <button key={item.id} ref={(element) => { modeButtons.current[item.id] = element; }}
          type="button" aria-pressed={mode === item.id} onClick={() => showMode(item.id)}>{item.icon}{item.name}</button>)}
      </div>}
    {!food && savedLabel && <p className="registration-saved" role="status">{savedLabel}</p>}
    {!food && mode === 'search' && <div className="registration-search">
      <label className="registration-query">Buscar alimento<span className="input-icon"><Search size={18}/><input type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={query} placeholder="Ex.: arroz, feijão, pão de queijo"
        onFocus={raiseField} onChange={(event) => setQuery(event.target.value)}/></span></label>
      <FoodList query={queryText} rawQuery={query} recent={recent} onSelect={select}/>
      <button type="button" className="button secondary" onClick={() => select({ name: query.trim() })}><Plus size={18}/> Criar alimento manualmente</button>
    </div>}
    {photoOpened && <div hidden={!!food || mode !== 'photo'}><Vision key={captureSession} onFood={(item) => select(item, undefined, true)}
      onSearch={() => { showMode('search'); requestAnimationFrame(() => modeButtons.current.search?.focus()); }}/></div>}
    {!food && mode === 'barcode' && <BarcodeLookup key={captureSession} products={products}
      onFood={(item) => select(item, item.measures?.[0]?.grams)} onCreate={(code) => select({ name: '', barcode: code, source: 'label' })}/>}
    {!food && mode === 'recipes' && <div className="registration-search">
      <label>Buscar receita<span className="input-icon"><Search size={18}/><input type="search" value={recipeQuery} placeholder="Nome da receita" onChange={(event) => setRecipeQuery(event.target.value)}/></span></label>
      {availableRecipes.length ? availableRecipes.map((recipe) => <button key={recipe.id} className="food-option" onClick={() => onSaveRecipe(recipe, selectedMeal)}>
        <span>{recipe.name}<small>Adicionar ingredientes desta receita</small></span><Plus size={19}/></button>) : <p className="feedback">Nenhuma receita encontrada.</p>}
    </div>}
  </div>;
}
