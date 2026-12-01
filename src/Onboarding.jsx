import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Gauge, Sprout } from 'lucide-react';
import { integer } from './data.js';
import { calculateTargets, objectives, profileLimits, routines } from './profile.js';

const modes = [
  { id: 'simple', icon: Sprout, label: 'Simples', title: 'Só me diga se estou indo bem', hint: 'Uma nota do dia feita de hábitos e um gramado que cresce. Sem contar calorias na tela inicial.' },
  { id: 'detailed', icon: Gauge, label: 'Detalhado', title: 'Quero ver os números', hint: 'Calorias, macronutrientes, metas, saldo de energia e médias da semana.' },
];

function Choice({ name, options, value, onChange }) {
  return <div className="choice-list" role="radiogroup">
    {options.map((option) => {
      const Icon = option.icon;
      return <label key={option.id} className={'choice-card' + (value === option.id ? ' selected' : '')}>
        <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)}/>
        {Icon && <span className="choice-icon"><Icon size={22} aria-hidden="true"/></span>}
        <span><strong>{option.title || option.label}</strong><small>{option.hint}</small></span>
      </label>;
    })}
  </div>;
}

const decimal = (value) => Number(String(value).replace(',', '.'));

export default function Onboarding({ profile, goal, onFinish }) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState(profile?.mode || 'simple');
  const [objective, setObjective] = useState(profile?.objective || '');
  const [sex, setSex] = useState(profile?.sex || '');
  const [age, setAge] = useState(profile?.age ?? '');
  const [height, setHeight] = useState(profile?.heightCm ?? '');
  const [weight, setWeight] = useState(String(profile?.weightKg ?? '').replace('.', ','));
  const [routine, setRoutine] = useState(profile?.routine || '');
  const [error, setError] = useState('');
  const heading = useRef(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('dialog')?.scrollTo?.(0, 0);
  }, [step]);

  const body = { sex, age: Number(age), heightCm: Number(height), weightKg: decimal(weight), routine, objective };
  const targets = step === 3 ? calculateTargets(body) : null;

  function next(event) {
    event.preventDefault();
    setError('');
    if (step === 1 && !objective) return setError('Escolha um objetivo ou use a referência padrão.');
    if (step === 2) {
      if (!sex || !routine) return setError('Preencha todos os campos para calcular.');
      if (Number(age) < 18) return setError('O cálculo do GRAMA é feito para adultos. Para menores de 18 anos, siga a orientação de um profissional.');
      if (!calculateTargets(body)) return setError('Confira a idade, a altura e o peso informados.');
    }
    setStep(step + 1);
  }

  function finishWith(result) {
    onFinish({
      profile: result ? { mode, objective, ...body, calculatedAt: Date.now() } : { mode, objective: objective || null },
      goal: result ? { ...goal, kcal: result.kcal, protein: result.protein } : goal,
      activity: result ? { baselineKcal: result.baselineKcal, weightKg: body.weightKg } : null,
    });
  }

  const back = step > 0 && <button type="button" className="button text-button onboarding-back" onClick={() => { setError(''); setStep(step - 1); }}><ChevronLeft size={18}/> Voltar</button>;
  const progress = <ol className="onboarding-steps" aria-label={`Etapa ${step + 1} de 4`}>{[0, 1, 2, 3].map((item) => <li key={item} className={item <= step ? 'active' : undefined}/>)}</ol>;

  return <form className="editor onboarding" onSubmit={next} noValidate={step !== 2}>
    {progress}
    {step === 0 && <>
      <h3 ref={heading} tabIndex={-1}>Como você prefere acompanhar?</h3>
      <p className="small muted">Dá para trocar a qualquer momento em Configurações.</p>
      <Choice name="mode" options={modes} value={mode} onChange={setMode}/>
      <div className="actions"><button className="button primary">Continuar</button></div>
    </>}
    {step === 1 && <>
      <h3 ref={heading} tabIndex={-1}>Qual é o seu objetivo agora?</h3>
      <Choice name="objective" options={objectives} value={objective} onChange={(value) => { setObjective(value); setError(''); }}/>
      {error && <p className="feedback" role="alert">{error}</p>}
      <div className="actions wrap">{back}<button type="button" className="button secondary" onClick={() => finishWith(null)}>Usar referência padrão</button><button className="button primary">Continuar</button></div>
    </>}
    {step === 2 && <>
      <h3 ref={heading} tabIndex={-1}>Sobre você</h3>
      <p className="small muted">Usamos estes dados só para calcular suas referências. Eles ficam neste dispositivo.</p>
      <fieldset className="segmented"><legend>Sexo biológico <small>(usado na fórmula)</small></legend>
        {[['female', 'Feminino'], ['male', 'Masculino']].map(([id, label]) => <label key={id} className={sex === id ? 'selected' : undefined}>
          <input type="radio" name="sex" value={id} checked={sex === id} onChange={() => setSex(id)} required/>{label}</label>)}
      </fieldset>
      <div className="onboarding-body">
        <label>Idade<input type="number" inputMode="numeric" min={profileLimits.age[0]} max={profileLimits.age[1]} step="1" required value={age} onChange={(event) => setAge(event.target.value)}/></label>
        <label>Altura (cm)<input type="number" inputMode="numeric" min={profileLimits.heightCm[0]} max={profileLimits.heightCm[1]} step="1" required value={height} onChange={(event) => setHeight(event.target.value)}/></label>
        <label>Peso (kg)<input type="text" inputMode="decimal" pattern="\d{2,3}([,.]\d)?" required value={weight} onChange={(event) => setWeight(event.target.value)}/></label>
      </div>
      <p className="choice-legend">Como é a sua rotina, sem contar os treinos?</p>
      <Choice name="routine" options={routines} value={routine} onChange={setRoutine}/>
      {error && <p className="feedback" role="alert">{error}</p>}
      <div className="actions wrap">{back}<button className="button primary">Calcular minhas referências</button></div>
    </>}
    {step === 3 && targets && <>
      <h3 ref={heading} tabIndex={-1}>Suas referências diárias</h3>
      <dl className="onboarding-result">
        <div><dt>Energia</dt><dd>{integer.format(targets.kcal)} <small>kcal</small></dd></div>
        <div><dt>Proteína</dt><dd>{integer.format(targets.protein)} <small>g</small></dd></div>
      </dl>
      {mode === 'simple' ? <p className="small muted">Você não precisa acompanhar esses números. Eles alimentam a nota do seu dia: a energia conta quando fica perto da referência, nunca quando fica muito abaixo.</p> :
        <p className="small muted">Gasto em repouso de {integer.format(targets.bmr)} kcal (Mifflin-St Jeor) × rotina = {integer.format(targets.baselineKcal)} kcal por dia sem treinos. Os treinos registrados somam ao gasto no saldo. Proteína calculada sobre {integer.format(targets.referenceWeight)} kg de peso de referência.</p>}
      <p className="small muted onboarding-note">São estimativas de referência e não substituem a orientação de nutricionista ou médico. Gestantes, lactantes e pessoas com condições de saúde devem seguir o plano do seu profissional.</p>
      <div className="actions wrap">{back}<button type="button" className="button primary" onClick={() => finishWith(targets)}>Começar</button></div>
    </>}
  </form>;
}
