"""Builds the IBGE (POF 2008-2009) composition and household measure data used to extend TACO.

Usage: python3 -I scripts/parse-ibge.py composicao.txt medidas.txt ibge.json
Inputs are `pdftotext -layout` outputs of the IBGE publications liv50002 (composition) and liv50000 (measures).
"""
import json
import re
import sys

composition_path, measures_path, target = sys.argv[1:4]
composition = open(composition_path, encoding='utf-8').read().replace('\f', '').split('\n')
measures_text = open(measures_path, encoding='utf-8').read().replace('\f', '').split('\n')

NUM = r'(-|\d+(?:,\d+)?)'
HEAD = r'^(\d{7})\s+(\S.*?)\s{2,}(\d{1,2})\s+(\S.*?)\s{2,}'


def number(token):
    return None if token in (None, '-') else float(token.replace(',', '.'))


def section(title):
    start = next(index for index, line in enumerate(composition) if line.strip().startswith(title) and index > 1300)
    following = [index for index, line in enumerate(composition) if index > start and re.match(r'\s*Tabela \d - ', line) and not line.strip().startswith(title)]
    return composition[start:following[0] if following else len(composition)]


def rows(lines, count):
    pattern = re.compile(HEAD + r'\s+'.join([NUM] * count) + r'\s*$')
    found = {}
    pending = None
    for line in lines:
        match = pattern.match(line)
        if match:
            code, name, prep_code, prep, *values = match.groups()
            pending = (code, int(prep_code))
            found[pending] = {'name': re.sub(r'\s+', ' ', name), 'prep': prep.strip(), 'values': [number(value) for value in values]}
        elif pending and re.match(r'^\s{2,}[a-zà-ú(]', line) and not re.search(r'\d', line) and len(line.strip()) < 50:
            # Wrapped description continues on the next line.
            found[pending]['name'] += ' ' + line.strip()
            pending = None
        elif line.strip():
            pending = None
    return found


energy = rows(section('Tabela 1 - Energia'), 5)
minerals = rows(section('Tabela 3 - Minerais'), 11)

sources = {}
group = None
for line in section('Tabela 5 - Código'):
    match = re.match(HEAD + r'(\d{1,2})\s+(\S.*)$', line)
    if match:
        sources[(match.group(1), int(match.group(3)))] = {'source': int(match.group(5)), 'reference': match.group(6).strip()}

groups = {}
group = None
for line in section('Tabela 1 - Energia'):
    stripped = line.strip()
    match = re.match(r'^(\d{7})\s', line)
    if match:
        groups.setdefault(match.group(1), group)
    elif stripped and not re.search(r'\d', stripped) and 3 < len(stripped) < 45 and line.startswith(' ' * 10) and stripped[0].isupper() and 'Código' not in stripped and 'Energia' not in stripped:
        group = stripped

foods = []
for key, item in energy.items():
    kcal, protein, fat, carbs, fiber = item['values']
    mineral = minerals.get(key, {}).get('values')
    sodium = None
    if mineral and mineral[5] is not None:
        sodium = mineral[5] + (mineral[6] or 0)
    source = sources.get(key, {})
    foods.append({'ibge': key[0], 'prep': key[1], 'name': item['name'], 'prepName': item['prep'], 'group': groups.get(key[0]),
                  'kcal': kcal, 'protein': protein, 'carbs': carbs, 'fat': fat, 'fiber': fiber, 'sodium': sodium,
                  'source': source.get('source'), 'reference': source.get('reference')})

MEASURE = re.compile(r'^(\d{7})\s+(\S.*?)\s{2,}(\d{1,2})\s+(\S.*?)\s{2,}(\d{1,3})\s+(\S.*?)\s{2,}(\d{1,3})\s+(\S.*?)\s{2,}(\d+(?:,\d+)?)\s')
measures = {}
for index, line in enumerate(measures_text):
    match = MEASURE.match(line)
    if not match:
        continue
    code, _, prep, _, _, reported, _, _, grams = match.groups()[:9]
    start, end = match.start(6), match.start(7)
    # Long measure names wrap onto the following lines, aligned under the same column.
    for following in measures_text[index + 1:index + 3]:
        if re.match(r'^\d{7}', following):
            break
        fragment = following[start - 2:end].strip() if len(following) > start - 2 else ''
        if fragment and following[:start - 2].strip() == '':
            reported += ' ' + fragment
    reported = re.sub(r'\s+', ' ', reported).strip()
    measures.setdefault(f'{code}-{int(prep)}', {})[reported] = number(grams)

json.dump({'foods': foods, 'measures': measures}, open(target, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(foods), 'linhas de composição;', sum(1 for item in foods if item['sodium'] is None), 'sem sódio;', sum(1 for item in foods if item['source'] is None), 'sem fonte')
print(len(measures), 'alimentos com medidas;', sum(len(value) for value in measures.values()), 'medidas')
print('grupos:', sorted({item['group'] for item in foods}, key=str)[:40])
