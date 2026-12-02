import rows, { groups, measureNames } from './catalog-data.js';

export const sources = {
  TACO: { name: 'TACO', label: 'Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/Unicamp', url: 'https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/' },
  IBGE: { name: 'IBGE', label: 'Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil, POF 2008–2009, IBGE', url: 'https://biblioteca.ibge.gov.br/visualizacao/livros/liv50002.pdf' },
};

export const simplify = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Regional and everyday names, added to the search text of foods whose name contains the key.
const aliases = {
  mandioca: 'aipim macaxeira', aipim: 'mandioca macaxeira', abobora: 'jerimum moranga', tangerina: 'mexerica bergamota poncan',
  'pao trigo frances': 'pao frances paozinho cacetinho carioquinha pao de sal', 'pao de sal': 'pao frances paozinho cacetinho',
  refrigerante: 'refri', mandioquinha: 'batata baroa', 'batata doce': 'batata-doce', 'carne bovina': 'carne vermelha boi',
  'feijao': 'feijao', 'cafe infusao': 'cafezinho cafe preto coado', 'queijo mozarela': 'mussarela muçarela', 'leite de vaca integral': 'leite integral',
  'ovo de galinha': 'ovos', 'frango': 'galinha', 'contrafile': 'contra file bife', 'patinho': 'bife carne', 'peito de galinha ou frango': 'peito de frango file',
  'acucar': 'acucar', 'cuscuz': 'cuscuz nordestino', 'tapioca': 'beiju', 'coxinha': 'salgado', 'pastel': 'salgado',
};

function searchText(name) {
  const plain = simplify(name);
  const extra = Object.entries(aliases).filter(([key]) => plain.includes(key)).map(([, value]) => value);
  return ' ' + [plain, ...extra].join(' ') + ' ';
}

export const foods = rows.map(([id, name, group, source, kcal, protein, carbs, fat, fiber, sodium, rank, plant, label, measures]) => ({
  id, name, group: groups[group], source: source ? 'IBGE' : 'TACO', kcal, protein, carbs, fat, fiber, sodium, rank, plant: Boolean(plant), label: label || undefined,
  measures: Array.from({ length: measures.length / 2 }, (_, index) => ({ label: measureNames[measures[index * 2]], grams: measures[index * 2 + 1] })),
}));

const indexed = foods.map((food) => ({ food, text: searchText(food.name), plain: simplify(food.name) }));
const byId = new Map(foods.map((food) => [food.id, food]));

export const findFood = (id) => byId.get(id) || null;

// Every typed word must start a word in the name or its aliases; the best matches start with the query
// and rank higher when the IBGE survey recorded more household measures, a proxy for how often Brazilians eat them.
export function searchCatalog(query, limit = 40) {
  const words = simplify(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const phrase = words.join(' ');
  const scored = [];
  for (const item of indexed) {
    if (!words.every((word) => item.text.includes(' ' + word))) continue;
    let score = item.food.rank;
    if (item.plain.startsWith(phrase)) score += 20;
    else if (item.plain.split(' ')[0].startsWith(words[0])) score += 10;
    if (item.food.source === 'TACO') score += 4;
    score -= item.plain.length / 8;
    scored.push([score, item.food]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, food]) => food);
}


// The plan reader only fills nutrition when a typed name matches a catalog name exactly.
export function foodByName(name) {
  const plain = simplify(name);
  return plain ? indexed.find((item) => item.plain === plain)?.food || null : null;
}

const common = ['Arroz, tipo 1, cozido', 'Feijão, carioca, cozido', 'Pão, trigo, francês', 'Ovo, de galinha, inteiro, cozido/10minutos', 'Banana, prata, crua',
  'Frango, peito, sem pele, grelhado', 'Leite de vaca integral', 'Café, infusão 10%', 'Carne, bovina, patinho, sem gordura, grelhado', 'Alface, crespa, crua',
  'Tomate, com semente, cru', 'Macarrão, cozido', 'Batata, inglesa, cozida', 'Maçã, Fuji, com casca, crua', 'Queijo, minas, frescal', 'Mamão, Formosa, cru',
  'Pão, de queijo, assado', 'Iogurte, natural', 'Aveia, flocos, crua', 'Cuscuz', 'Tapioca de goma', 'Suco de laranja', 'Abacate, cru', 'Batata, doce, cozida'];

// A short list of everyday foods for the empty search.
export const commonFoods = common.map((name) => foodByName(name)).filter(Boolean);

// Catalog fields that describe the food, not the portion, and need not be copied into each diary entry.
export function entryFields(food) {
  const { measures, rank, label, ...fields } = food;
  return fields;
}
