import { meals, normalize } from './data.js';
import { entryFields, foodByName } from './catalog.js';
import { parseGrams } from './weight.js';

export const weekdays = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado',
];
const weekdaysPattern = /^(?:dia\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?(?=$|[\s:–—-])/;
const headingPattern = /^(cafe da manha|desjejum|almoco|jantar|ceia|lanche(?: da manha| da tarde| da noite)?|colacao|pre-treino|pos-treino)(?=$|[\s:–—-])/;
const typeByTitle = { 'cafe da manha': 'breakfast', desjejum: 'breakfast', almoco: 'lunch', jantar: 'dinner', ceia: 'dinner' };
const amount = '(\\d+(?:[.,]\\d+)?)\\s*(?:gramas?|g)\\b';
const optionPattern = /^(opcao\s*(?:\d+|[a-z]))(?=$|\s*[:–—-])/;
const onlyGrams = new RegExp('^' + amount + '$', 'i');
const amountFirst = new RegExp('^' + amount + '\\s*(?:(?:de)\\s+)?[:–—-]?\\s*(.+)$', 'i');
const amountLast = new RegExp('^(.+?)\\s*[:(–—-]?\\s*' + amount + '\\s*\\)?[.;]?$', 'i');

export function parsePlannedFood(value) {
  const source = value.trim().replace(/^(?:[•●▪*]|[-–—])\s*/, '');
  if (!source) return null;
  if (/\bou\b|\s\/\s|\bsubstitu/i.test(source)) return { name: source, grams: null, alternative: true };
  const first = amountFirst.exec(source);
  const last = first ? null : amountLast.exec(source);
  const rawName = first?.[2] || last?.[1];
  const grams = first || last ? parseGrams(first ? first[1] : last[2]) : null;
  if (!rawName || grams === null) return { name: source, grams: null };
  return { name: rawName.replace(/^[\s:–—-]+|[\s.;:(–—-]+$/g, ''), grams };
}

export function menuItems(text) {
  return text.split(/\n|\s[+]\s|;\s*/).map(parsePlannedFood).filter((item) => item?.name);
}

export function extractDietOptions(text) {
  const options = [];
  let day = null;
  let heading = null;
  let current = null;
  const seen = new Set();

  function flush() {
    if (!current?.items.length) return;
    const key = JSON.stringify([current.name, current.meal, current.day, current.items.map(({ name, grams }) => [normalize(name), grams])]);
    if (!seen.has(key)) {
      options.push(current);
      seen.add(key);
    }
    current = null;
  }

  for (const value of text.split(/\r?\n/)) {
    const raw = value.trim().replace(/^#{1,6}\s+/, '').replace(/\*{2}/g, '')
      .replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ' : ');
    if (!raw) continue;
    const line = raw.replace(/^\d{1,2}[:h]\d{2}\s*[-–—:]?\s*/, '');
    const normalized = normalize(line);
    const weekday = weekdaysPattern.exec(normalized);
    if (weekday) {
      flush();
      day = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].indexOf(weekday[1]);
      heading = null;
    }
    const body = weekday ? line.slice(weekday[0].length).replace(/^[\s:–—-]+/, '') : line;
    const match = headingPattern.exec(normalize(body));
    if (match) {
      flush();
      const name = body.slice(0, match[0].length);
      const meal = typeByTitle[match[1]] || 'snack';
      heading = { name, meal, day };
      current = { ...heading, items: [] };
      const rest = body.slice(match[0].length).replace(/^\s*\(?\d{1,2}[:h]\d{0,2}\)?/, '').replace(/^[\s:–—-]+/, '');
      const inlineOption = optionPattern.exec(normalize(rest));
      if (inlineOption) {
        current.name += ' · ' + rest.slice(0, inlineOption[0].length);
        current.items.push(...menuItems(rest.slice(inlineOption[0].length).replace(/^[\s:–—-]+/, '')));
      } else if (rest) current.items.push(...menuItems(rest));
      continue;
    }
    if (weekday || !heading) continue;
    if (/^(?:observacoes|recomendacoes|orientacoes|modo de preparo|totais|substituicoes)(?:\s*[:.]|$)/.test(normalized)) {
      flush();
      heading = null;
      continue;
    }
    const option = optionPattern.exec(normalized);
    if (option) {
      flush();
      current = { ...heading, name: heading.name + ' · ' + line.slice(0, option[0].length), items: [] };
      const rest = line.slice(option[0].length).replace(/^[\s:–—-]+/, '');
      if (rest) current.items.push(...menuItems(rest));
    } else if (current) {
      const previous = current.items.at(-1);
      const quantity = onlyGrams.exec(line);
      if (quantity && previous && previous.grams === null && !previous.alternative) previous.grams = parseGrams(quantity[1]);
      else current.items.push(...menuItems(line));
    }
  }
  flush();
  return options;
}

export function knownPlannedFood(name) {
  const food = foodByName(name);
  return food ? entryFields(food) : null;
}

export function defaultOption() {
  return { name: meals[0].name, meal: meals[0].id, day: null, items: [] };
}
