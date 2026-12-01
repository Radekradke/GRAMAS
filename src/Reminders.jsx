import React, { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { disableReminders, enableReminders, needsInstall, reminderDefaults, reminderList, remindersAvailable, waterTimes } from './reminders.js';

const errors = {
  permission: 'As notificações estão bloqueadas. Permita as notificações do GRAMA nos ajustes do aparelho e tente de novo.',
  server: 'Não consegui falar com o servidor de lembretes. Verifique a conexão e tente de novo.',
};

export default function Reminders({ settings, goal, onChange }) {
  const [draft, setDraft] = useState(settings?.config || reminderDefaults);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!remindersAvailable()) return null;
  const active = Boolean(settings?.active);
  const water = waterTimes(goal.hydrationStart, goal.hydrationEnd);

  async function save() {
    setBusy(true);
    setMessage('');
    try {
      const list = reminderList(draft, goal);
      if (!list.length) {
        await disableReminders();
        onChange({ active: false, config: draft });
      } else {
        await enableReminders(list);
        onChange({ active: true, config: draft });
      }
    } catch (cause) {
      setMessage(errors[cause?.message] || errors.server);
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage('');
    try {
      await disableReminders();
      onChange({ active: false, config: draft });
    } catch {
      setMessage(errors.server);
    } finally {
      setBusy(false);
    }
  }

  const setMealTime = (index, value) => setDraft({ ...draft, meal: { ...draft.meal, times: draft.meal.times.map((item, position) => position === index ? value : item) } });

  return <section className="data-backup reminders" aria-labelledby="reminders-title">
    <h3 id="reminders-title">Lembretes</h3>
    {needsInstall() ? <p className="small muted">No iPhone, os lembretes funcionam com o GRAMA instalado. Toque em Compartilhar, escolha Adicionar à Tela de Início e abra o app pelo ícone.</p> : <>
      <p className="small muted">{active ? 'Lembretes ativos neste aparelho.' : 'Receba um aviso na hora de registrar refeições e beber água.'}</p>
      <label className="switch-row"><input type="checkbox" checked={draft.meal.on} onChange={(event) => setDraft({ ...draft, meal: { ...draft.meal, on: event.target.checked } })}/>Refeições</label>
      {draft.meal.on && <div className="reminder-times">{draft.meal.times.map((time, index) => <label key={index}>{['Café da manhã', 'Almoço', 'Jantar'][index]}
        <input type="time" step="900" value={time} required onChange={(event) => setMealTime(index, event.target.value)}/></label>)}</div>}
      <label className="switch-row"><input type="checkbox" checked={draft.water.on} onChange={(event) => setDraft({ ...draft, water: { on: event.target.checked } })}/>Água</label>
      {draft.water.on && <p className="small muted">A cada duas horas na sua janela de hidratação: {water.join(', ') || 'ajuste a janela em Volume e horários da hidratação'}.</p>}
      <p className="small muted">Os horários de refeição usam intervalos de 15 minutos.</p>
      <div className="actions wrap">
        {active && <button type="button" className="button secondary" disabled={busy} onClick={turnOff}><BellOff size={17}/> Desativar</button>}
        <button type="button" className="button primary" disabled={busy} onClick={save}><Bell size={17}/> {busy ? 'Salvando…' : active ? 'Salvar lembretes' : 'Ativar lembretes'}</button>
      </div>
    </>}
    {message && <p className="feedback" role="alert">{message}</p>}
  </section>;
}
