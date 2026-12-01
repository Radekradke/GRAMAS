import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Activity as ActivityIcon, CalendarDays, CircleHelp, Moon, Settings, Sun, WifiOff, X } from 'lucide-react';
import { defaults, emptyDay, readState, toKey } from './data.js';
import { FoodIcon, Mark } from './Icons.jsx';
import { Diary, History } from './Diary.jsx';
import { ActivityPage, BaselineForm, EnergyBalance, WorkoutForm } from './Activity.jsx';
import { RecipeForm, Recipes, UseRecipe } from './Editor.jsx';
import Registration from './Registration.jsx';
import DietPage from './Diet.jsx';
import { DietChoices, PlannedMealForm } from './DietMenu.jsx';
import { readDietMenu } from './diet.js';
import { clockMinute, hydrationDefaults, timeToMinute, updateHydration } from './hydration.js';
import { Scale } from './Tools.jsx';

const sections = [
  { id: 'diary', label: 'Diário', icon: CalendarDays },
  { id: 'history', label: 'Histórico', art: 'history' },
  { id: 'recipes', label: 'Receitas', art: 'recipe' },
  { id: 'activity', label: 'Atividade', icon: ActivityIcon },
  { id: 'vision', label: 'Grama Vision', mobile: 'Capturar', art: 'vision' },
  { id: 'scale', label: 'Grama Scale', mobile: 'Balança', art: 'scale' },
];
const mobileSections = ['diary', 'activity', 'vision', 'history', 'recipes', 'scale'].map((id) => sections.find((section) => section.id === id));
const titles = { diary: 'Meu diário', history: 'Histórico alimentar', recipes: 'Minhas receitas', scale: 'Ferramentas', activity: 'Minha atividade', diet: 'Minha dieta' };

function recentFoods(days) {
  const entries = Object.keys(days).sort().reverse().flatMap((key) => [...days[key].entries].reverse());
  const unique = new Map();
  for (const entry of entries.sort((first, second) => (second.updatedAt || 0) - (first.updatedAt || 0))) {
    if (!unique.has(entry.name)) unique.set(entry.name, entry);
    if (unique.size === 5) break;
  }
  return [...unique.values()];
}

function NavItem({ item, page, onNavigate, mobile = false }) {
  const Icon = item.icon;
  return <button type="button" className={'nav-item nav-' + item.id} aria-current={page === item.id ? 'page' : undefined} aria-haspopup={item.id === 'vision' ? 'dialog' : undefined} onClick={() => onNavigate(item.id)}>
    <span className="nav-symbol">{Icon ? <Icon size={22} strokeWidth={1.55}/> : <FoodIcon name={item.art}/>}</span>
    <span>{mobile ? item.mobile || item.label : item.label}</span>
  </button>;
}

function Brand({ goHome }) {
  return <button type="button" className="brand" onClick={goHome} aria-label="Grama, abrir diário"><Mark/><span>grama.</span></button>;
}

function Shell({ page, onNavigate, theme, toggleTheme, onSettings, onHelp, online, children }) {
  return <>
    <a className="skip-link" href="#main">Ir para o conteúdo</a>
    <aside className="sidebar">
      <Brand goHome={() => onNavigate('diary')}/>
      <nav aria-label="Navegação principal">
        {sections.slice(0, 4).map((item) => <NavItem item={item} key={item.id} page={page} onNavigate={onNavigate}/>)}
        <p className="nav-heading">Ferramentas</p>
        {sections.slice(4).map((item) => <NavItem item={item} key={item.id} page={page} onNavigate={onNavigate}/>)}
      </nav>
      <div className="side-footer">
        <button className="nav-item theme-button" onClick={toggleTheme} role="switch" aria-checked={theme === 'dark'}>{theme === 'dark' ? <Sun size={21}/> : <Moon size={21}/>}<span>Tema escuro</span><i/></button>
        <button className="nav-item" onClick={onSettings}><Settings size={21}/> Configurações</button>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <span className="section-title">{titles[page]}</span>
        <div className="mobile-brand"><Brand goHome={() => onNavigate('diary')}/></div>
        <div className="top-actions">
          {!online && <span className="offline" role="status"><WifiOff size={16}/><span>Offline</span></span>}
          <button className="icon-button help-button" aria-label="Ajuda e instalação" onClick={onHelp}><CircleHelp size={22} strokeWidth={1.5}/></button>
          <button className="icon-button account" aria-label="Abrir configurações" onClick={onSettings}><Settings size={20} strokeWidth={1.6}/></button>
        </div>
      </header>
      <main id="main" tabIndex={-1} key={page}>{children}</main>
    </div>
    <nav className="bottom-nav" aria-label="Navegação principal no celular">
      {mobileSections.map((item) => <NavItem mobile item={item} key={item.id} page={page} onNavigate={onNavigate}/>)}
    </nav>
  </>;
}

function Modal({ title, children, onClose, variant }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className={variant ? 'dialog ' + variant : 'dialog'} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <div className="dialog-inner">
      <header><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Fechar" autoFocus onClick={onClose}><X size={23}/></button></header>
      {children}
    </div>
  </dialog>;
}

function SettingsForm({ goal, theme, toggleTheme, onSave, onHelp, hydrationOpen }) {
  const [kcal, setKcal] = useState(goal.kcal);
  const [water, setWater] = useState(goal.water);
  const hydration = { ...hydrationDefaults, ...goal };
  const [waterMl, setWaterMl] = useState(hydration.waterMl);
  const [hydrationStart, setStart] = useState(hydration.hydrationStart);
  const [hydrationEnd, setEnd] = useState(hydration.hydrationEnd);
  const [error, setError] = useState('');
  return <form className="editor" onInvalidCapture={(event) => {
    const details = event.target.closest('details');
    if (details) details.open = true;
  }} onSubmit={(event) => {
    event.preventDefault();
    const start = timeToMinute(hydrationStart);
    const end = timeToMinute(hydrationEnd);
    if (start === null || end === null || start >= end) {
      setError('Escolha um horário final posterior ao horário inicial.');
      event.currentTarget.querySelector('.hydration-settings').open = true;
      return;
    }
    onSave({ ...goal, kcal: Number(kcal), water: Number(water), waterMl: Number(waterMl), hydrationStart, hydrationEnd });
  }}>
    <div className="settings-theme"><span>Aparência</span><button type="button" className="button secondary" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>} {theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}</button></div>
    <label>Referência de energia (kcal/dia)<input type="number" inputMode="numeric" min="1" max="20000" step="1" required value={kcal} onChange={(event) => setKcal(event.target.value)}/></label>
    <label>Meta de água (copos por dia)<input type="number" inputMode="numeric" min="1" max="24" step="1" required value={water} onChange={(event) => setWater(event.target.value)}/></label>
    <details className="hydration-settings" open={hydrationOpen || undefined}>
      <summary>Volume e horários da hidratação</summary>
      <label>Volume de um copo (mL)<input type="number" inputMode="numeric" min="50" max="1500" step="1" required value={waterMl} onChange={(event) => setWaterMl(event.target.value)}/></label>
      <div className="diet-option-calendar">
        <label>Comparar a partir de<input type="time" required value={hydrationStart} onChange={(event) => { setStart(event.target.value); setError(''); }}/></label>
        <label>Comparar até<input type="time" required value={hydrationEnd} onChange={(event) => { setEnd(event.target.value); setError(''); }}/></label>
      </div>
      <p className="small muted">A janela ajuda a comparar o volume registrado com o ritmo da sua meta ao longo do dia.</p>
    </details>
    {error && <p className="feedback" role="alert">{error}</p>}
    <p className="small muted">Os valores iniciais de 2.000 kcal e 8 copos são referências editáveis. Seus registros ficam neste navegador.</p>
    <div className="actions wrap"><button type="button" className="button secondary" onClick={onHelp}>Ajuda e instalação</button><button className="button primary">Salvar preferências</button></div>
  </form>;
}

function Help() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return <div className="help-content">
    {!installed && <section><h3>Instalar no iPhone</h3><p>Abra o GRAMA no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início. Se aparecer a opção Abrir como App Web, mantenha-a ativada e confirme em Adicionar.</p></section>}
    <section><h3>Seu primeiro registro</h3><p>Escolha uma refeição e busque o alimento ou use uma foto. Digite os gramas ou leia o visor da balança. Confira os dados antes de confirmar.</p></section>
    <section><h3>Usar sem internet</h3><p>Abra o app com internet uma vez para preparar o diário, o catálogo e as receitas. Para usar a análise de fotos offline, conclua uma análise com internet primeiro.</p></section>
    <section><h3>Onde ficam seus registros</h3><p>Seus dados ficam no dispositivo, no contexto em que você usa o app. Limpar os dados do site ou remover a instalação pode apagar os registros.</p></section>
  </div>;
}

export default function App() {
  const [state, setState] = useState(readState);
  const [today, setToday] = useState(() => toKey(new Date()));
  const [date, setDate] = useState(today);
  const [page, setPage] = useState('diary');
  const [modal, setModal] = useState(null);
  const [dietMenu, setDietMenu] = useState([]);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [online, setOnline] = useState(navigator.onLine);
  const [notice, setNotice] = useState(null);
  const [storageError, setStorageError] = useState(false);
  const noticeTimeout = useRef(null);
  const dialogTrigger = useRef(null);
  const stateRef = useRef(state);
  const day = state.days[date] || emptyDay();
  const baseline = state.activitySettings?.baselineKcal ?? null;

  useEffect(() => {
    const status = () => setOnline(navigator.onLine);
    const sync = (event) => {
      if (event.key !== 'grama-v1') return;
      stateRef.current = readState();
      setState(stateRef.current);
    };
    const refreshToday = () => {
      const current = toKey(new Date());
      setToday((previous) => {
        if (previous !== current) setDate((chosen) => chosen === previous ? current : chosen);
        return current;
      });
    };
    const midnightCheck = setInterval(refreshToday, 30000);
    window.addEventListener('online', status);
    window.addEventListener('offline', status);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', refreshToday);
    return () => {
      clearTimeout(noticeTimeout.current);
      clearInterval(midnightCheck);
      window.removeEventListener('online', status);
      window.removeEventListener('offline', status);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', refreshToday);
    };
  }, []);

  useEffect(() => {
    if (page !== 'diary') return;
    let active = true;
    const loadMenu = () => readDietMenu().then((menu) => {
      if (active) setDietMenu(menu || []);
    }).catch(() => { if (active) setDietMenu([]); });
    loadMenu();
    window.addEventListener('focus', loadMenu);
    return () => {
      active = false;
      window.removeEventListener('focus', loadMenu);
    };
  }, [page]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#161d17' : '#f7f4ec';
    try { localStorage.setItem('grama-theme', theme); } catch {}
  }, [theme]);

  useLayoutEffect(() => {
    if (modal || !dialogTrigger.current) return;
    const trigger = dialogTrigger.current;
    dialogTrigger.current = null;
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }, [modal]);

  function showModal(next) {
    if (!modal) dialogTrigger.current = document.activeElement;
    setModal(next);
  }

  function commit(mutate) {
    const seed = storageError ? stateRef.current : readState();
    const updated = mutate(seed);
    try {
      localStorage.setItem('grama-v1', JSON.stringify(updated));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    stateRef.current = updated;
    setState(updated);
  }

  function updateDay(key, update) {
    commit((current) => ({ ...current, days: { ...current.days, [key]: update(current.days[key] || emptyDay()) } }));
  }

  function notify(message, undo) {
    clearTimeout(noticeTimeout.current);
    setNotice({ message, undo });
    noticeTimeout.current = setTimeout(() => setNotice(null), undo ? 10000 : 4200);
  }

  function navigate(route) {
    if (route === 'vision') {
      editFood({ initialMode: 'photo' });
      return;
    }
    setPage(route);
    if (route !== page) {
      window.scrollTo(0, 0);
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    }
  }

  function openDay(key) {
    setDate(key);
    navigate('diary');
    window.scrollTo(0, 0);
  }

  function editFood(options = {}) {
    showModal({ type: 'editor', date, ...options });
  }

  function saveFood(food, keepOpen = false) {
    const entryId = modal.entry?.entryId || crypto.randomUUID();
    const stamped = { ...food, entryId, updatedAt: Date.now() };
    updateDay(modal.date, (current) => {
      const entries = modal.entry ? current.entries.map((item) => item.entryId === entryId ? stamped : item) :
        [...current.entries, stamped];
      return { ...current, entries };
    });
    modal.afterSave?.();
    if (!keepOpen) {
      setModal(null);
      notify(modal.entry ? 'Registro atualizado.' : 'Alimento registrado.');
    }
  }

  function saveEntriesToDay(items, message) {
    const updatedAt = Date.now();
    const entries = items.map((item) => ({ ...item, entryId: crypto.randomUUID(), updatedAt }));
    updateDay(modal.date, (current) => ({ ...current, entries: [...current.entries, ...entries] }));
    setModal(null);
    notify(message);
  }

  function saveRecipeToDay(recipe, meal) {
    saveEntriesToDay(recipe.ingredients.map((item) => ({ ...item, meal })), 'Receita registrada.');
  }

  function logWater({ delta, count }) {
    const now = new Date();
    const minute = date === toKey(now) ? clockMinute(now) : null;
    commit((current) => {
      const logged = current.days[date] || emptyDay();
      const size = current.goal?.waterMl ?? hydrationDefaults.waterMl;
      const next = updateHydration(logged, count ?? ((logged.water || 0) + delta), size, minute);
      return { ...current, days: { ...current.days, [date]: next } };
    });
  }

  function removeFood(entry) {
    const index = day.entries.findIndex((item) => item.entryId === entry.entryId);
    updateDay(date, (current) => ({ ...current, entries: current.entries.filter((item) => item.entryId !== entry.entryId) }));
    notify('Alimento removido.', () => updateDay(date, (current) => {
      const entries = [...current.entries];
      if (!entries.some((item) => item.entryId === entry.entryId)) entries.splice(index, 0, entry);
      return { ...current, entries };
    }));
  }

  function saveWorkout(workout) {
    const previous = modal.workout;
    const saved = { ...workout, id: previous?.id || crypto.randomUUID() };
    const key = modal.date;
    commit((current) => {
      const loggedDay = current.days[key] || emptyDay();
      const workouts = loggedDay.workouts || [];
      return {
        ...current,
        activitySettings: previous ? current.activitySettings : { ...current.activitySettings, weightKg: saved.weightKg },
        days: {
          ...current.days,
          [key]: { ...loggedDay, workouts: previous ? workouts.map((item) => item.id === saved.id ? saved : item) : [...workouts, saved] },
        },
      };
    });
    setModal(null);
    notify(previous ? 'Treino atualizado.' : 'Treino registrado.');
  }

  function removeWorkout(workout) {
    const index = (day.workouts || []).findIndex((item) => item.id === workout.id);
    updateDay(date, (current) => ({ ...current, workouts: (current.workouts || []).filter((item) => item.id !== workout.id) }));
    notify('Treino removido.', () => updateDay(date, (current) => {
      const workouts = [...(current.workouts || [])];
      if (!workouts.some((item) => item.id === workout.id)) workouts.splice(index, 0, workout);
      return { ...current, workouts };
    }));
  }

  const openBaseline = () => showModal({ type: 'baseline' });
  const close = () => setModal(null);
  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark');
  const recent = modal?.type === 'editor' ? recentFoods(state.days) : [];
  const modalTitles = {
    editor: modal?.entry ? 'Corrigir registro' : 'Registrar alimento',
    recipe: modal?.recipe ? 'Editar receita' : 'Nova receita',
    useRecipe: 'Registrar receita',
    settings: 'Configurações',
    help: 'Ajuda e instalação',
    workout: modal?.activity?.label,
    baseline: 'Gasto de referência',
    plannedMeal: modal?.option?.name,
  };

  return <>
    <Shell page={page} theme={theme} online={online} onNavigate={navigate} toggleTheme={toggleTheme} onSettings={() => showModal({ type: 'settings' })} onHelp={() => showModal({ type: 'help' })}>
      {storageError && <p className="feedback" role="alert">O navegador não conseguiu gravar os dados. Os registros desta sessão podem ser perdidos ao fechar o app.</p>}
      {page === 'diary' && <Diary date={date} today={today} day={day} goal={state.goal || defaults.goal} onDate={setDate} onDiet={() => navigate('diet')} onAdd={(meal) => editFood({ meal })} onEdit={(entry) => editFood({ entry })} onRemove={removeFood} onVision={() => navigate('vision')} onWater={logWater} baseline={baseline} onHydrationSettings={() => showModal({ type: 'settings', hydrationOpen: true })}
        dietChoices={<DietChoices options={dietMenu} date={date} onDiet={() => navigate('diet')}
          onChoose={(option) => showModal({ type: 'plannedMeal', date, option })}/>}
        energyPanel={(day.workouts?.length || baseline) ? <EnergyBalance day={day} baseline={baseline} onSettings={openBaseline} onActivity={() => navigate('activity')}/> : null}/>}
      {page === 'diet' && <DietPage onBack={() => navigate('diary')} onNotice={notify} online={online}/>}
      {page === 'history' && <History today={today} days={state.days} goal={state.goal} openDay={openDay}/>}
      {page === 'recipes' && <Recipes recipes={state.recipes} onAdd={() => showModal({ type: 'recipe' })} onEdit={(recipe) => showModal({ type: 'recipe', recipe })} onUse={(recipe) => showModal({ type: 'useRecipe', recipe, date })}/>}
      {page === 'activity' && <ActivityPage date={date} today={today} day={day} baseline={baseline} onDate={setDate}
        onAdd={(activity) => showModal({ type: 'workout', activity, date })}
        onEdit={(activity, workout) => showModal({ type: 'workout', activity, workout, date })}
        onRemove={removeWorkout} onSettings={openBaseline}/>}
      {page === 'scale' && <Scale onFood={(prefilled, grams, afterSave) => editFood({ prefilled, grams, afterSave })}/>}
    </Shell>
    {notice && <div className="toast"><span role="status">{notice.message}</span>{notice.undo && <button onClick={() => { notice.undo(); notify('Registro restaurado.'); }}>Desfazer</button>}<button className="icon-button" aria-label="Dispensar aviso" onClick={() => setNotice(null)}><X size={17}/></button></div>}
    {modal && <Modal key={modal.type} title={modalTitles[modal.type]} onClose={close} variant={modal.type === 'editor' ? 'registration-dialog' : modal.type === 'plannedMeal' ? 'planned-meal-dialog' : null}>
      {modal.type === 'editor' && <Registration date={modal.date} meal={modal.meal} entry={modal.entry} prefilled={modal.prefilled} grams={modal.grams}
        initialMode={modal.initialMode} recent={recent} recipes={state.recipes} onSave={saveFood} onSaveRecipe={saveRecipeToDay} allowAnother={!modal.entry && !modal.afterSave}/>}
      {modal.type === 'recipe' && <RecipeForm recipe={modal.recipe} onSave={(recipe) => {
        commit((current) => ({ ...current, recipes: modal.recipe ? current.recipes.map((item) => item.id === recipe.id ? recipe : item) : [...current.recipes, recipe] }));
        close();
        notify('Receita salva.');
      }} onDelete={() => { commit((current) => ({ ...current, recipes: current.recipes.filter((item) => item.id !== modal.recipe.id) })); close(); notify('Receita excluída.'); }}/>}
      {modal.type === 'useRecipe' && <UseRecipe recipe={modal.recipe} onSave={saveRecipeToDay}/>}
      {modal.type === 'settings' && <SettingsForm goal={state.goal} hydrationOpen={modal.hydrationOpen} theme={theme} toggleTheme={toggleTheme} onHelp={() => showModal({ type: 'help' })} onSave={(goal) => { commit((current) => ({ ...current, goal })); close(); notify('Preferências salvas.'); }}/>}
      {modal.type === 'help' && <Help/>}
      {modal.type === 'plannedMeal' && <PlannedMealForm option={modal.option} date={modal.date}
        onSave={(items) => saveEntriesToDay(items, 'Alimentos da dieta registrados.')}/>}
      {modal.type === 'workout' && <WorkoutForm activity={modal.activity} workout={modal.workout} date={modal.date}
        weightKg={state.activitySettings?.weightKg} onSave={saveWorkout}/>}
      {modal.type === 'baseline' && <BaselineForm baseline={baseline} onSave={(baselineKcal) => {
        commit((current) => ({ ...current, activitySettings: { ...current.activitySettings, baselineKcal } }));
        close();
        notify(baselineKcal === null ? 'Referência removida.' : 'Referência salva.');
      }}/>}
    </Modal>}
  </>;
}
