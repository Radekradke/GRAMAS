// Energy and protein references for adults, from Mifflin-St Jeor and the person's routine.
// Workouts are logged separately, so the routine factor describes the day without training.

export const routines = [
  { id: 'sedentary', label: 'Pouco movimento', hint: 'Maior parte do dia em cadeira: escritório, estudo, home office', factor: 1.2 },
  { id: 'light', label: 'Movimento moderado', hint: 'Parte do dia em pé ou caminhando: comércio, sala de aula, casa', factor: 1.375 },
  { id: 'active', label: 'Trabalho físico', hint: 'Esforço durante o dia: obra, entregas a pé, carregar peso', factor: 1.55 },
];

export const objectives = [
  { id: 'lose', label: 'Perder peso', hint: 'Um déficit moderado, sem dietas extremas', energy: 0.85, protein: 1.6 },
  { id: 'maintain', label: 'Manter o peso', hint: 'Comer bem e manter a rotina', energy: 1, protein: 1.2 },
  { id: 'gain', label: 'Ganhar massa', hint: 'Um pequeno superávit para acompanhar o treino', energy: 1.1, protein: 1.6 },
];

export const profileLimits = { age: [18, 100], heightCm: [120, 230], weightKg: [30, 300] };

const round10 = (value) => Math.round(value / 10) * 10;

export function validProfile(profile) {
  return ['female', 'male'].includes(profile.sex)
    && routines.some((item) => item.id === profile.routine)
    && objectives.some((item) => item.id === profile.objective)
    && Object.entries(profileLimits).every(([key, [min, max]]) => Number.isFinite(profile[key]) && profile[key] >= min && profile[key] <= max);
}

export function calculateTargets(profile) {
  if (!validProfile(profile)) return null;
  const { sex, age, heightCm, weightKg } = profile;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  const routine = routines.find((item) => item.id === profile.routine);
  const objective = objectives.find((item) => item.id === profile.objective);
  const baselineKcal = round10(bmr * routine.factor);
  // Never suggest eating below the resting expenditure.
  const kcal = Math.max(round10(bmr), round10(baselineKcal * objective.energy));
  // Above a BMI of 30, protein is based on the weight at a BMI of 25 to avoid inflated targets.
  const meters = heightCm / 100;
  const referenceWeight = weightKg / (meters * meters) > 30 ? 25 * meters * meters : weightKg;
  const protein = Math.round(referenceWeight * objective.protein / 5) * 5;
  return { bmr: Math.round(bmr), baselineKcal, kcal, protein, referenceWeight: Math.round(referenceWeight) };
}
