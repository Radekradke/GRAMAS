import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { integer, meals, number, totals } from './data.js';
import { entryFields, searchCatalog } from './catalog.js';
import { FoodIcon } from './Icons.jsx';

export function Recipes({ recipes, onEdit, onAdd, onUse }) {
  return <><header className="intro section-intro"><div><h1>Receitas</h1><p>Guarde combinações que você costuma preparar. Refeições marcadas como favoritas no diário também ficam aqui.</p></div><button className="button primary" onClick={onAdd}><Plus size={19}/> Nova receita</button></header>
    {recipes.length ? <div className="record-list">{recipes.map((recipe) => <article key={recipe.id} className="panel recipe-row"><FoodIcon name="recipe" size={30}/>
      <div><h2>{recipe.name}</h2><p>{recipe.meal ? 'Refeição favorita · ' : ''}{recipe.ingredients.length} {recipe.ingredients.length === 1 ? 'ingrediente' : 'ingredientes'} · {integer.format(totals(recipe.ingredients).kcal)} kcal</p></div>
      <div className="actions wrap"><button className="button secondary" onClick={() => onEdit(recipe)}>Editar</button><button className="button primary" onClick={() => onUse(recipe)}>Registrar</button></div>
    </article>)}</div> : <div className="empty panel"><FoodIcon name="recipe" size={40}/><h2>Suas receitas, sempre à mão</h2><p>Adicione os ingredientes de uma receita para registrá-los juntos no diário.</p><button className="button secondary" onClick={onAdd}><Plus size={18}/> Criar primeira receita</button></div>}
  </>;
}

export function RecipeForm({ recipe, onSave, onDelete }) {
  const [name, setName] = useState(recipe?.name || '');
  const [ingredients, setIngredients] = useState(recipe?.ingredients || []);
  const [query, setQuery] = useState('');
  const [food, setFood] = useState(null);
  const matches = food ? [] : searchCatalog(query, 6);
  const [grams, setGrams] = useState(100);
  const [deleting, setDeleting] = useState(false);
  return <div className="editor">
    <label>Nome da receita<input maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: meu café da manhã"/></label>
    <form className="recipe-fields" onSubmit={(event) => {
      event.preventDefault();
      if (!food) return;
      setIngredients([...ingredients, { ...entryFields(food), grams: Number(grams), ingredientId: crypto.randomUUID() }]);
      setFood(null);
      setQuery('');
      setGrams(100);
    }}>
      {food ? <div className="chosen-ingredient"><span>{food.name}<small>{integer.format(food.kcal)} kcal por 100 g</small></span>
        <button type="button" className="button text-button" onClick={() => setFood(null)}>Trocar</button></div> :
        <div className="ingredient-search"><label>Alimento<input type="search" value={query} placeholder="Buscar no catálogo" onChange={(event) => setQuery(event.target.value)}/></label>
          {matches.length > 0 && <ul className="ingredient-results" aria-label="Alimentos encontrados">{matches.map((item) => <li key={item.id}>
            <button type="button" className="food-option" onClick={() => { setFood(item); if (item.measures[0]) setGrams(item.measures[0].grams); }}><span>{item.name}<small>{integer.format(item.kcal)} kcal por 100 g</small></span><Plus size={18}/></button></li>)}</ul>}
          {query.trim() && !matches.length && <p className="feedback">Nenhum alimento encontrado.</p>}
        </div>}
      <label>Quantidade (g)<input required type="number" min="0.1" max="100000" step="any" inputMode="decimal" value={grams} onChange={(event) => setGrams(event.target.value)}/></label>
      <button className="button secondary" type="submit" disabled={!food}><Plus size={18}/> Adicionar ingrediente</button>
    </form>
    {ingredients.length > 0 && <ul className="ingredient-list">{ingredients.map((item) => <li key={item.ingredientId}>
      <span>{item.name} <small>{number.format(item.grams)} g</small></span><button className="icon-button remove" aria-label={`Remover ${item.name}`} onClick={() => setIngredients(ingredients.filter((row) => row.ingredientId !== item.ingredientId))}><Trash2 size={17}/></button>
    </li>)}</ul>}
    <p className="small muted">Total da receita: {integer.format(totals(ingredients).kcal)} kcal</p>
    {deleting ? <div className="actions wrap"><p className="small">Excluir esta receita?</p><button className="button secondary" onClick={() => setDeleting(false)}>Manter receita</button><button className="button secondary danger" onClick={onDelete}>Excluir receita</button></div> :
      <div className="actions wrap">{recipe && <button className="button secondary danger" onClick={() => setDeleting(true)}><Trash2 size={17}/> Excluir</button>}
      <button className="button primary" disabled={!name.trim() || !ingredients.length} onClick={() => onSave({ ...recipe, id: recipe?.id || crypto.randomUUID(), name: name.trim(), ingredients })}>Salvar receita</button></div>}
  </div>;
}

export function UseRecipe({ recipe, onSave }) {
  const [meal, setMeal] = useState(recipe.meal || 'breakfast');
  return <form className="editor" onSubmit={(event) => { event.preventDefault(); onSave(recipe, meal); }}>
    <p>{recipe.name} · {integer.format(totals(recipe.ingredients).kcal)} kcal</p>
    <label>Refeição<select value={meal} onChange={(event) => setMeal(event.target.value)}>{meals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <button className="button primary" type="submit">Registrar receita</button>
  </form>;
}
