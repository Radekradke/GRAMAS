import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Activity as ActivityIcon, BookOpen, CalendarDays, ChevronRight, CircleHelp, Cloud, FileText, Download, LayoutGrid, Moon, Plus, Settings, Sun, SunMoon, Upload, WifiOff, X } from 'lucide-react';
import { defaults, emptyDay, mealForTime, toKey } from './data.js';
import { loadState, loadSyncMeta, onExternalChange, saveState, saveSyncMeta } from './storage.js';
import { createSync } from './sync.js';
import { copyableItems, newFavorite, previousDay } from './meals.js';
import { WeightForm, WeightPanel } from './Body.jsx';
import { weightPoints } from './body.js';
import Report from './Report.jsx';
import { cloudAvailable, maybeSignedIn, onAuthChange, recordConsent, remote, signOut } from './cloud.js';
import Account, { clearPendingConsent, consentVersion, pendingConsent } from './Account.jsx';
import { FoodIcon, Mark } from './Icons.jsx';
import { Diary, History } from './Diary.jsx';
import { ActivityPage, BaselineForm, EnergyBalance, WorkoutForm } from './Activity.jsx';
import { RecipeForm, Recipes, UseRecipe } from './Editor.jsx';
import Registration from './Registration.jsx';
import DietPage from './Diet.jsx';
import { DietChoices, PlannedMealForm } from './DietMenu.jsx';
import { readDiet, readDietMenu, restoreDiet } from './diet.js';
import { backupFileName, backupSummary, createBackup, parseBackup } from './backup.js';
import { clockMinute, hydrationDefaults, timeToMinute, updateHydration } from './hydration.js';
import { Scale } from './Tools.jsx';
import { applyUpdate, onUpdateReady } from './updates.js';
import Onboarding from './Onboarding.jsx';
import Reminders from './Reminders.jsx';

const sections = [
  { id: 'diary', label: 'Diário', icon: CalendarDays },
  { id: 'history', label: 'Histórico', art: 'history' },
  { id: 'recipes', label: 'Receitas', art: 'recipe' },
  { id: 'activity', label: 'Atividade', icon: ActivityIcon },
  { id: 'vision', label: 'Grama Vision', mobile: 'Capturar', art: 'vision' },
  { id: 'scale', label: 'Grama Scale', mobile: 'Balança', art: 'scale' },
];
// On the phone the bar keeps five targets: the register action sits in the middle, the tools live under Mais.
const mobileSections = [
  sections[0], sections[1],
  { id: 'register', label: 'Registrar', icon: Plus },
  sections[3],
  { id: 'more', label: 'Mais', icon: LayoutGrid },
];
const morePages = ['recipes', 'scale', 'diet'];
const backupDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
let persistenceRequested = false;

function requestPersistence() {
  if (persistenceRequested || !navigator.storage?.persist) return;
  persistenceRequested = true;
  navigator.storage.persisted().then((done) => done || navigator.storage.persist()).catch(() => {});
}

function readLastBackup() {
  try {
    const value = Number(localStorage.getItem('grama-last-backup'));
    return value ? new Date(value) : null;
  } catch {
    return null;
  }
}

async function deliverBackup(text, name) {
  const file = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup do GRAMA' });
      return true;
    } catch (cause) {
      if (cause?.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

function DataBackup({ onExport, onRestore, synced }) {
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(null);
  const [lastBackup, setLastBackup] = useState(readLastBackup);
  const [persisted, setPersisted] = useState(null);
  const fileInput = useRef(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  }, []);

  async function exportData() {
    setBusy('export');
    setMessage('');
    try {
      if (await onExport()) setLastBackup(readLastBackup());
    } catch {
      setMessage('Não consegui gerar o backup. Tente novamente.');
    } finally {
      setBusy('');
    }
  }

  async function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMessage('');
    setPending(null);
    try {
      setPending(parseBackup(await file.text()));
    } catch (cause) {
      setMessage(cause?.message === 'backup-newer' ? 'Este backup foi criado por uma versão mais nova do GRAMA. Atualize o app e tente de novo.' :
        'Este arquivo não é um backup válido do GRAMA.');
    }
  }

  async function confirmRestore() {
    setBusy('restore');
    setMessage('');
    try {
      await onRestore(pending);
    } catch {
      setMessage('Não consegui restaurar o backup. Verifique o espaço disponível e tente novamente.');
      setBusy('');
    }
  }

  const summary = pending && backupSummary(pending.state);
  return <section className="data-backup" aria-labelledby="data-backup-title">
    <h3 id="data-backup-title">Seus dados</h3>
    <p className="small muted">{synced ? 'Sua conta mantém uma cópia na nuvem. O backup em arquivo é uma garantia extra.' : 'Seus registros ficam só neste dispositivo.'} Salve um backup para trocar de aparelho ou não perder o diário. {lastBackup ? `Último backup: ${backupDate.format(lastBackup)}.` : 'Nenhum backup salvo ainda.'}</p>
    {persisted === false && <p className="small muted">Instale o GRAMA na Tela de Início para que o navegador preserve seus registros.</p>}
    {!pending && <div className="actions wrap">
      <button type="button" className="button secondary" disabled={!!busy} onClick={() => fileInput.current.click()}><Upload size={17}/> Restaurar backup</button>
      <button type="button" className="button primary" disabled={!!busy} onClick={exportData}><Download size={17}/> {busy === 'export' ? 'Gerando…' : 'Exportar backup'}</button>
    </div>}
    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={chooseFile}/>
    {pending && <div className="feedback backup-confirm" role="alert">
      <p>Substituir os registros deste dispositivo pelo backup{pending.exportedAt ? ` de ${backupDate.format(pending.exportedAt)}` : ''}? Ele tem {summary.days} {summary.days === 1 ? 'dia registrado' : 'dias registrados'}{pending.diet ? ', ' : ' e '}{summary.recipes} {summary.recipes === 1 ? 'receita' : 'receitas'}{pending.diet ? ' e a sua dieta' : ''}. Os dados atuais serão apagados.</p>
      <div className="actions wrap">
        <button type="button" className="button secondary" disabled={!!busy} onClick={() => setPending(null)}>Cancelar</button>
        <button type="button" className="button primary" disabled={!!busy} onClick={confirmRestore}>{busy === 'restore' ? 'Restaurando…' : 'Substituir dados'}</button>
      </div>
    </div>}
    {message && <p className="feedback" role="alert">{message}</p>}
  </section>;
}

const titles = { diary: 'Meu diário', history: 'Histórico alimentar', recipes: 'Minhas receitas', scale: 'Ferramentas', activity: 'Minha atividade', diet: 'Minha dieta' };

function productRecord(food, measures) {
  const { meal, grams, nutritionMissing, entryId, updatedAt, ...product } = food;
  for (const key of nutritionMissing || []) product[key] = '';
  return measures?.length ? { ...product, measures } : product;
}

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
  const current = page === item.id || (mobile && item.id === 'more' && morePages.includes(page));
  return <button type="button" className={'nav-item nav-' + item.id} aria-current={current ? 'page' : undefined} aria-haspopup={['vision', 'register', 'more'].includes(item.id) ? 'dialog' : undefined} onClick={() => onNavigate(item.id)}>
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

// Bottom sheets on the phone close with a downward drag from the top edge, as in iOS.
function useSheetDrag(dialog, onClose) {
  const drag = useRef(null);
  const start = (event) => {
    const element = dialog.current;
    if (!matchMedia('(max-width:590px)').matches || element.scrollTop > 0 || event.target.closest('button,input,select,textarea,a')) return;
    drag.current = { y: event.touches[0].clientY, dy: 0 };
    element.style.transition = 'none';
  };
  const move = (event) => {
    if (!drag.current) return;
    drag.current.dy = Math.max(0, event.touches[0].clientY - drag.current.y);
    dialog.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const end = () => {
    if (!drag.current) return;
    const { dy } = drag.current;
    drag.current = null;
    const element = dialog.current;
    element.style.transition = 'transform 200ms ease-out';
    if (dy > 110) {
      element.style.transform = 'translateY(100%)';
      setTimeout(onClose, 160);
    } else element.style.transform = '';
  };
  return { onTouchStart: start, onTouchMove: move, onTouchEnd: end, onTouchCancel: end };
}

function Modal({ title, children, onClose, variant }) {
  const dialog = useRef(null);
  const drag = useSheetDrag(dialog, onClose);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className={variant ? 'dialog ' + variant : 'dialog'} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <div className="dialog-inner">
      <header {...drag}><span className="sheet-grabber" aria-hidden="true"/><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Fechar" autoFocus onClick={onClose}><X size={23}/></button></header>
      {children}
    </div>
  </dialog>;
}

function SettingsForm({ goal, mode: initialMode, themePreference, onTheme, onSave, onHelp, onProfile, hydrationOpen }) {
  const [mode, setMode] = useState(initialMode);
  const [kcal, setKcal] = useState(goal.kcal);
  const [protein, setProtein] = useState(goal.protein ?? '');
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
    onSave({ ...goal, kcal: Number(kcal), protein: protein === '' ? undefined : Number(protein), water: Number(water), waterMl: Number(waterMl), hydrationStart, hydrationEnd }, mode);
  }}>
    <fieldset className="segmented segmented-3"><legend>Aparência <small>(muda na hora)</small></legend>
      {[['system', 'Automático', SunMoon], ['light', 'Claro', Sun], ['dark', 'Escuro', Moon]].map(([id, label, Icon]) => <label key={id} className={themePreference === id ? 'selected' : undefined}>
        <input type="radio" name="theme" value={id} checked={themePreference === id} onChange={() => onTheme(id)}/><Icon size={16} aria-hidden="true"/>{label}</label>)}
    </fieldset>
    <fieldset className="segmented"><legend>Modo de acompanhamento</legend>
      {[['simple', 'Simples'], ['detailed', 'Detalhado']].map(([id, label]) => <label key={id} className={mode === id ? 'selected' : undefined}>
        <input type="radio" name="mode" value={id} checked={mode === id} onChange={() => setMode(id)}/>{label}</label>)}
    </fieldset>
    <p className="small muted">{mode === 'simple' ? 'A tela inicial mostra a nota do dia e o gramado, sem contar calorias.' : 'A tela inicial mostra calorias, macronutrientes, metas e saldo de energia.'}</p>
    <button type="button" className="button secondary" onClick={onProfile}>Recalcular minhas referências</button>
    <label>Referência de energia (kcal/dia)<input type="number" inputMode="numeric" min="1" max="20000" step="1" required value={kcal} onChange={(event) => setKcal(event.target.value)}/></label>
    <label>Meta de proteína (g/dia)<input type="number" inputMode="numeric" min="10" max="400" step="1" value={protein} placeholder="Opcional" onChange={(event) => setProtein(event.target.value)}/></label>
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
    <p className="small muted">As referências são editáveis. Seus registros ficam neste dispositivo.</p>
    <button type="button" className="button text-button settings-help" onClick={onHelp}><CircleHelp size={18}/> Ajuda e instalação</button>
    <div className="sheet-footer"><button className="button primary">Salvar metas e modo</button></div>
  </form>;
}

const accountItem = { id: 'account', label: 'Conta e sincronização', icon: Cloud };

const moreItems = [
  { id: 'recipes', label: 'Receitas', hint: 'Combinações que você costuma preparar', art: 'recipe' },
  { id: 'diet', label: 'Minha dieta', hint: 'Plano do nutricionista e cardápio', icon: BookOpen },
  { id: 'report', label: 'Relatório para o nutricionista', hint: 'PDF ou texto com a sua semana', icon: FileText },
  { id: 'vision', label: 'Foto do alimento', hint: 'Frutas e verduras inteiras', art: 'vision' },
  { id: 'scale', label: 'Balança', hint: 'Pese vários ingredientes no mesmo pote', art: 'scale' },
  { id: 'settings', label: 'Configurações', hint: 'Metas, aparência, lembretes e backup', icon: Settings },
  { id: 'help', label: 'Ajuda e instalação', hint: 'Instalar no iPhone e usar offline', icon: CircleHelp },
];

function MoreMenu({ onPick, accountHint }) {
  const items = cloudAvailable ? [{ ...accountItem, hint: accountHint }, ...moreItems] : moreItems;
  return <ul className="more-menu">{items.map((item) => {
    const Icon = item.icon;
    return <li key={item.id}><button type="button" onClick={() => onPick(item.id)}>
      <span className="more-icon">{Icon ? <Icon size={22} strokeWidth={1.6}/> : <FoodIcon name={item.art} size={24}/>}</span>
      <span><strong>{item.label}</strong><small>{item.hint}</small></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </button></li>;
  })}</ul>;
}

function Help() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return <div className="help-content">
    {!installed && <section><h3>Instalar no iPhone</h3><p>Abra o GRAMA no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início. Se aparecer a opção Abrir como App Web, mantenha-a ativada e confirme em Adicionar.</p></section>}
    <section><h3>Seu primeiro registro</h3><p>Escolha uma refeição e busque o alimento ou use uma foto. Digite os gramas ou leia o visor da balança. Confira os dados antes de confirmar.</p></section>
    <section><h3>Usar sem internet</h3><p>Abra o app com internet uma vez para preparar o diário, o catálogo e as receitas. Para usar a análise de fotos offline, conclua uma análise com internet primeiro.</p></section>
    <section><h3>Onde ficam seus registros</h3><p>Seus dados ficam no dispositivo, no contexto em que você usa o app. Limpar os dados do site ou remover a instalação pode apagar os registros.{cloudAvailable ? ' Entre na sua conta em Mais, Conta e sincronização, para manter uma cópia na nuvem e usar o mesmo diário em outros aparelhos.' : ''} Em Configurações, use Exportar backup para guardar uma cópia em arquivo.</p></section>
  </div>;
}

export default function App({ initialState }) {
  const [state, setState] = useState(initialState);
  const [today, setToday] = useState(() => toKey(new Date()));
  const [date, setDate] = useState(today);
  const [page, setPage] = useState('diary');
  const [modal, setModal] = useState(null);
  const [dietMenu, setDietMenu] = useState([]);
  const [themePreference, setThemePreference] = useState(() => {
    try { return localStorage.getItem('grama-theme') || 'system'; } catch { return 'system'; }
  });
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const theme = themePreference === 'system' ? (systemDark ? 'dark' : 'light') : themePreference;
  const [online, setOnline] = useState(navigator.onLine);
  const [notice, setNotice] = useState(null);
  const [storageError, setStorageError] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const noticeTimeout = useRef(null);
  const dialogTrigger = useRef(null);
  const stateRef = useRef(state);
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const [recovery, setRecovery] = useState(false);
  const userRef = useRef(null);
  const authStarted = useRef(false);
  const syncRef = useRef(null);
  syncRef.current ||= createSync({
    remote,
    loadMeta: loadSyncMeta,
    saveMeta: saveSyncMeta,
    getState: () => stateRef.current,
    // Changes that arrive from the cloud are saved here without being queued to go back up.
    applyState: async (next) => {
      stateRef.current = next;
      setState(next);
      await saveState(next);
    },
    onStatus: setSyncStatus,
  });
  const day = state.days[date] || emptyDay();
  const baseline = state.activitySettings?.baselineKcal ?? null;
  const simple = state.profile?.mode === 'simple';

  useEffect(() => onUpdateReady(setUpdateReady), []);

  function syncNow() {
    if (!userRef.current) return Promise.resolve();
    return syncRef.current.sync(userRef.current.id).catch(() => {});
  }

  // Loads the account library and starts listening, once; only people who use an account pay for it.
  function connectCloud() {
    if (!cloudAvailable || authStarted.current) return;
    authStarted.current = true;
    onAuthChange(async (event, next) => {
      const before = userRef.current?.id;
      userRef.current = next;
      setUser(next);
      if (event === 'PASSWORD_RECOVERY') {
        setRecovery(true);
        showModal({ type: 'account' });
      }
      if (event === 'SIGNED_OUT') {
        setSyncStatus(null);
        await syncRef.current.reset();
      }
      if (next && next.id !== before) {
        const consent = pendingConsent();
        if (consent && !next.user_metadata?.health_consent) {
          recordConsent(consent, consentVersion).then(clearPendingConsent, () => {});
        } else if (consent) clearPendingConsent();
        syncNow();
      }
      // Removes the sign-in code from the address so a reload does not try to use it again.
      if (/[?&](code|error)=/.test(location.search)) history.replaceState(null, '', location.pathname);
    });
  }

  useEffect(() => {
    if (!cloudAvailable) return;
    if (maybeSignedIn()) connectCloud();
    const visible = () => { if (document.visibilityState === 'visible') syncNow(); };
    const every = setInterval(syncNow, 5 * 60 * 1000);
    window.addEventListener('online', syncNow);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearInterval(every);
      window.removeEventListener('online', syncNow);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);
  useEffect(() => {
    // Dialogs open above everything, so the welcome waits for the opening screen to leave.
    if (!initialState.profile) Promise.resolve(window.gramaLaunched).then(() => setModal((current) => current || { type: 'onboarding' }));
  }, []);

  useEffect(() => {
    const status = () => setOnline(navigator.onLine);
    const stopSync = onExternalChange(() => loadState().then((loaded) => {
      stateRef.current = loaded;
      setState(loaded);
    }).catch(() => {}));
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
    window.addEventListener('focus', refreshToday);
    return () => {
      clearTimeout(noticeTimeout.current);
      clearInterval(midnightCheck);
      window.removeEventListener('online', status);
      window.removeEventListener('offline', status);
      stopSync();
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
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#12160e' : '#f9f6ea';
    try { localStorage.setItem('grama-theme', themePreference); } catch {}
  }, [theme, themePreference]);

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)');
    const change = (event) => setSystemDark(event.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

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
    const previous = stateRef.current;
    const updated = mutate(previous);
    stateRef.current = updated;
    if (userRef.current) syncRef.current.track(previous, updated, userRef.current.id).catch(() => {});
    setState(updated);
    saveState(updated).then(() => {
      setStorageError(false);
      requestPersistence();
    }, () => setStorageError(true));
  }

  async function exportBackup() {
    const text = createBackup({ state: stateRef.current, diet: await readDiet(), theme });
    const delivered = await deliverBackup(text, backupFileName());
    if (delivered) {
      try { localStorage.setItem('grama-last-backup', String(Date.now())); } catch {}
      requestPersistence();
    }
    return delivered;
  }

  async function restoreBackup(backup) {
    // Push subscriptions belong to one device, so restored reminders start switched off here.
    const restored = backup.state.reminders ? { ...backup.state, reminders: { ...backup.state.reminders, active: false } } : backup.state;
    await saveState(restored);
    await restoreDiet(backup.diet);
    if (userRef.current) syncRef.current.track(stateRef.current, restored, userRef.current.id).catch(() => {});
    stateRef.current = restored;
    setState(restored);
    setStorageError(false);
    setDietMenu(backup.diet?.menu || []);
    setTheme(backup.theme);
    requestPersistence();
    close();
    notify('Backup restaurado.');
  }

  function finishOnboarding({ profile, goal, activity }) {
    commit((current) => ({
      ...current,
      profile,
      goal,
      activitySettings: activity ? { ...current.activitySettings, ...activity } : current.activitySettings,
    }));
    setModal(null);
    notify(activity ? 'Referências calculadas. Toque em Registrar para começar.' : 'Tudo pronto. Toque em Registrar para começar.');
  }

  function closeModal() {
    if (modal?.type === 'onboarding' && !stateRef.current.profile) {
      commit((current) => ({ ...current, profile: { mode: 'detailed', objective: null } }));
    }
    if (modal?.type === 'account') setRecovery(false);
    setModal(null);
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
      editFood({ initialMode: 'photo', meal: date === today ? mealForTime() : undefined });
      return;
    }
    if (route === 'register') {
      editFood({ meal: date === today ? mealForTime() : undefined });
      return;
    }
    if (route === 'more') {
      showModal({ type: 'more' });
      return;
    }
    if (modal?.type === 'more') setModal(null);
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

  function saveFood(food, keepOpen = false, measures) {
    const entryId = modal.entry?.entryId || crypto.randomUUID();
    const stamped = { ...food, entryId, updatedAt: Date.now() };
    const key = modal.date;
    commit((current) => {
      const logged = current.days[key] || emptyDay();
      const entries = modal.entry ? logged.entries.map((item) => item.entryId === entryId ? stamped : item) :
        [...logged.entries, stamped];
      const next = { ...current, days: { ...current.days, [key]: { ...logged, entries } } };
      // A packaged product is remembered by its barcode, with any value completed from the label.
      return food.barcode ? { ...next, products: { ...current.products, [food.barcode]: productRecord(food, measures) } } : next;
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

  // Adds copies of entries to a day, with an undo that removes exactly those copies.
  function addCopies(key, mealId, items, message) {
    const updatedAt = Date.now();
    const copies = copyableItems(items).map((item) => ({ ...item, meal: mealId, entryId: crypto.randomUUID(), updatedAt }));
    const ids = new Set(copies.map((item) => item.entryId));
    updateDay(key, (current) => ({ ...current, entries: [...current.entries, ...copies] }));
    notify(message, () => updateDay(key, (current) => ({ ...current, entries: current.entries.filter((item) => !ids.has(item.entryId)) })));
  }

  const quick = {
    previous: state.days[previousDay(date)],
    previousLabel: date === today ? 'Igual a ontem' : 'Igual ao dia anterior',
    recipes: state.recipes,
    canCopy: date !== today,
    onRepeat: (mealId, items, kind) => addCopies(date, mealId, items,
      `${items.length} ${items.length === 1 ? 'alimento registrado' : 'alimentos registrados'}${kind === 'favorite' ? ' da favorita' : ''}.`),
    onCopyToToday: (mealId, items) => addCopies(today, mealId, items, `${items.length} ${items.length === 1 ? 'alimento copiado' : 'alimentos copiados'} para hoje.`),
    onFavorite: (mealId, items, existing) => {
      if (existing) {
        commit((current) => ({ ...current, recipes: current.recipes.filter((recipe) => recipe.id !== existing.id) }));
        notify('Removida das favoritas.', () => commit((current) => ({ ...current, recipes: [...current.recipes, existing] })));
        return;
      }
      const favorite = newFavorite(mealId, items);
      commit((current) => ({ ...current, recipes: [...current.recipes, favorite] }));
      notify('Salva nas favoritas. Ela aparece como atalho nesta refeição.');
    },
  };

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

  function saveWeight(key, kg) {
    commit((current) => {
      const logged = { ...(current.days[key] || emptyDay()) };
      if (kg === null) delete logged.bodyWeight;
      else logged.bodyWeight = kg;
      const next = { ...current, days: { ...current.days, [key]: logged } };
      // The newest weighing also feeds the workout estimates and the profile.
      const latest = weightPoints(next.days).at(-1);
      if (!latest || latest.key !== key || kg === null) return next;
      return { ...next, activitySettings: { ...next.activitySettings, weightKg: kg }, profile: next.profile ? { ...next.profile, weightKg: kg } : next.profile };
    });
    setModal(null);
    notify(kg === null ? 'Pesagem apagada.' : 'Peso registrado.');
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
  const close = closeModal;
  const toggleTheme = () => setThemePreference(theme === 'dark' ? 'light' : 'dark');
  const recent = modal?.type === 'editor' ? recentFoods(state.days) : [];
  const modalTitles = {
    editor: modal?.entry ? 'Corrigir registro' : 'Registrar alimento',
    recipe: modal?.recipe ? 'Editar receita' : 'Nova receita',
    useRecipe: 'Registrar receita',
    settings: 'Configurações',
    help: 'Ajuda e instalação',
    workout: modal?.activity?.label,
    baseline: 'Gasto de referência',
    weight: 'Registrar peso',
    report: 'Relatório para o nutricionista',
    plannedMeal: modal?.option?.name,
    onboarding: state.profile ? 'Perfil e referências' : 'Boas-vindas ao GRAMA',
    more: 'Mais opções',
    account: recovery ? 'Nova senha' : 'Conta e sincronização',
  };

  return <>
    <Shell page={page} theme={theme} online={online} onNavigate={navigate} toggleTheme={toggleTheme} onSettings={() => showModal({ type: 'settings' })} onHelp={() => showModal({ type: 'help' })}>
      {storageError && <p className="feedback" role="alert">O navegador não conseguiu gravar os dados. Os registros desta sessão podem ser perdidos ao fechar o app.</p>}
      {page === 'diary' && <Diary quick={quick} simple={simple} date={date} today={today} day={day} goal={state.goal || defaults.goal} onDate={setDate} onDiet={() => navigate('diet')} onAdd={(meal) => editFood({ meal })} onEdit={(entry) => editFood({ entry })} onRemove={removeFood} onVision={() => navigate('vision')} onWater={logWater} baseline={baseline} onHydrationSettings={() => showModal({ type: 'settings', hydrationOpen: true })}
        dietChoices={<DietChoices options={dietMenu} date={date} onDiet={() => navigate('diet')}
          onChoose={(option) => showModal({ type: 'plannedMeal', date, option })}/>}
        energyPanel={!simple && (day.workouts?.length || baseline) ? <EnergyBalance day={day} baseline={baseline} onSettings={openBaseline} onActivity={() => navigate('activity')}/> : null}/>}
      {page === 'diet' && <DietPage onBack={() => navigate('diary')} onNotice={notify} online={online}/>}
      {page === 'history' && <History simple={simple} today={today} days={state.days} goal={state.goal} openDay={openDay} onReport={() => showModal({ type: 'report' })}
        weightPanel={<WeightPanel days={state.days} today={today} simple={simple} goal={state.goal} objective={state.profile?.objective} onLog={(key) => showModal({ type: 'weight', date: key })}/>}/>}
      {page === 'recipes' && <Recipes recipes={state.recipes} onAdd={() => showModal({ type: 'recipe' })} onEdit={(recipe) => showModal({ type: 'recipe', recipe })} onUse={(recipe) => showModal({ type: 'useRecipe', recipe, date })}/>}
      {page === 'activity' && <ActivityPage date={date} today={today} day={day} baseline={baseline} onDate={setDate}
        onAdd={(activity) => showModal({ type: 'workout', activity, date })}
        onEdit={(activity, workout) => showModal({ type: 'workout', activity, workout, date })}
        onRemove={removeWorkout} onSettings={openBaseline}/>}
      {page === 'scale' && <Scale onFood={(prefilled, grams, afterSave) => editFood({ prefilled, grams, afterSave })}/>}
    </Shell>
    {updateReady && <div className="update-banner" role="status"><span>Nova versão do GRAMA disponível.</span><button type="button" className="button primary" onClick={applyUpdate}>Atualizar</button><button type="button" className="icon-button" aria-label="Atualizar depois" onClick={() => setUpdateReady(false)}><X size={17}/></button></div>}
    {notice && <div className="toast"><span role="status">{notice.message}</span>{notice.undo && <button onClick={() => { notice.undo(); notify('Registro restaurado.'); }}>Desfazer</button>}<button className="icon-button" aria-label="Dispensar aviso" onClick={() => setNotice(null)}><X size={17}/></button></div>}
    {modal && <Modal key={modal.type} title={modalTitles[modal.type]} onClose={close} variant={modal.type === 'editor' ? 'registration-dialog' : modal.type === 'plannedMeal' ? 'planned-meal-dialog' : null}>
      {modal.type === 'editor' && <Registration date={modal.date} meal={modal.meal} entry={modal.entry} prefilled={modal.prefilled} grams={modal.grams}
        initialMode={modal.initialMode} recent={recent} recipes={state.recipes} products={state.products} onSave={saveFood} onSaveRecipe={saveRecipeToDay} allowAnother={!modal.entry && !modal.afterSave}/>}
      {modal.type === 'recipe' && <RecipeForm recipe={modal.recipe} onSave={(recipe) => {
        commit((current) => ({ ...current, recipes: modal.recipe ? current.recipes.map((item) => item.id === recipe.id ? recipe : item) : [...current.recipes, recipe] }));
        close();
        notify('Receita salva.');
      }} onDelete={() => { commit((current) => ({ ...current, recipes: current.recipes.filter((item) => item.id !== modal.recipe.id) })); close(); notify('Receita excluída.'); }}/>}
      {modal.type === 'useRecipe' && <UseRecipe recipe={modal.recipe} onSave={saveRecipeToDay}/>}
      {modal.type === 'settings' && <SettingsForm goal={state.goal} mode={simple ? 'simple' : 'detailed'} hydrationOpen={modal.hydrationOpen} themePreference={themePreference} onTheme={setThemePreference} onHelp={() => showModal({ type: 'help' })} onProfile={() => showModal({ type: 'onboarding' })}
        onSave={(goal, mode) => { commit((current) => ({ ...current, goal, profile: { ...current.profile, mode } })); close(); notify('Preferências salvas.'); }}/>}
      {modal.type === 'onboarding' && <Onboarding profile={state.profile} goal={state.goal} onFinish={finishOnboarding}/>}
      {modal.type === 'settings' && <Reminders settings={state.reminders} goal={{ ...hydrationDefaults, ...state.goal }} onChange={(reminders) => { commit((current) => ({ ...current, reminders })); notify(reminders.active ? 'Lembretes salvos.' : 'Lembretes desativados.'); }}/>}
      {modal.type === 'settings' && <DataBackup synced={!!user} onExport={exportBackup} onRestore={restoreBackup}/>}
      {modal.type === 'help' && <Help/>}
      {modal.type === 'account' && <Account user={user} status={syncStatus} recovery={recovery} onConnect={connectCloud}
        onSignedIn={(next, text) => { if (next) notify(text || 'Conta conectada. Sincronizando seu diário.'); }}
        onSync={syncNow}
        onSignOut={async () => { await signOut(); close(); notify('Você saiu da conta. O diário continua neste aparelho.'); }}
        onDeleted={() => { close(); notify('Conta excluída. Os registros deste aparelho foram mantidos.'); }}
        onPasswordSaved={() => { setRecovery(false); notify('Nova senha salva.'); }}/>}
      {modal.type === 'more' && <MoreMenu accountHint={user ? user.email : 'Guarde o diário na nuvem e use em outros aparelhos'} onPick={(route) => {
        if (['settings', 'help', 'account', 'report'].includes(route)) showModal({ type: route });
        else navigate(route);
      }}/>}
      {modal.type === 'plannedMeal' && <PlannedMealForm option={modal.option} date={modal.date}
        onSave={(items) => saveEntriesToDay(items.map((item) => ({ ...item, fromPlan: true })), 'Alimentos da dieta registrados.')}/>}
      {modal.type === 'workout' && <WorkoutForm activity={modal.activity} workout={modal.workout} date={modal.date}
        weightKg={state.activitySettings?.weightKg} onSave={saveWorkout}/>}
      {modal.type === 'report' && <Report state={state} today={today}/>}
      {modal.type === 'weight' && <WeightForm date={modal.date} today={today} days={state.days} onSave={saveWeight}/>}
      {modal.type === 'baseline' && <BaselineForm baseline={baseline} onSave={(baselineKcal) => {
        commit((current) => ({ ...current, activitySettings: { ...current.activitySettings, baselineKcal } }));
        close();
        notify(baselineKcal === null ? 'Referência removida.' : 'Referência salva.');
      }}/>}
    </Modal>}
  </>;
}
