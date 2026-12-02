"""Builds src/taco.json from the text of the official TACO 4th edition PDF.

Usage: pdftotext -layout taco.pdf taco.txt && python3 -I scripts/parse-taco.py taco.txt src/taco.json
Columns are matched by their position under the header units, because empty cells would shift a plain split.
"""
import json
import re
import sys

source, target = sys.argv[1], sys.argv[2]
lines = open(source, encoding='utf-8').read().replace('\f', '').split('\n')

UNIT = re.compile(r'\((?:%|kcal|kJ|g|mg|µg)\)')
ROW = re.compile(r'^\s{0,6}(\d{1,3})\s{2,}(\S.*?)(?=\s{2,}[\d*]|\s{2,}(?:NA|Tr)\b|$)')
NUMBER = re.compile(r'^\s{1,10}(\d{1,3})(\s{3,}.*)$')


def value(token):
    if token is None:
        return None
    if token == 'Tr':
        return 0.0
    try:
        return float(token.replace(',', '.'))
    except ValueError:
        return None


def assign(text, start, centers):
    cells = [None] * len(centers)
    for match in re.finditer(r'\S+', text[start:]):
        middle = start + (match.start() + match.end()) / 2
        index = min(range(len(centers)), key=lambda item: abs(centers[item] - middle))
        cells[index] = match.group()
    return cells


foods = {}
sodium = {}
mode = None
centers = []
category = None
in_table = False
for number, line in enumerate(lines):
    if line.startswith('Tabela 1. Composição'):
        in_table = True
        mode = None
        continue
    if line.startswith('Tabela 2. Composição'):
        break
    if not in_table:
        continue
    if 'Umidade' in line:
        mode = 'main'
        continue
    if 'Manganês' in line:
        mode = 'minerals'
        continue
    units = list(UNIT.finditer(line))
    if len(units) >= 8 and mode:
        centers = [(item.start() + item.end()) / 2 for item in units]
        continue
    if mode == 'main':
        row = ROW.match(line)
        if row:
            code = int(row.group(1))
            name = re.sub(r'\s+', ' ', row.group(2)).strip()
            cells = assign(line, row.end(2), centers)
            moisture, kcal, kj, protein, fat, cholesterol, carbs, fiber = (value(cell) for cell in cells[:8])
            foods[code] = {'code': code, 'name': name, 'group': category, 'kcal': kcal, 'protein': protein, 'carbs': carbs, 'fat': fat, 'fiber': fiber}
            continue
        stripped = line.strip()
        if stripped and not re.search(r'\d', stripped) and len(stripped) < 60 and not stripped.startswith('('):
            if re.match(r'^\s{0,4}\S', line) and stripped[0].isupper():
                category = stripped
            elif foods:
                last = foods[max(foods)]
                last['name'] = (last['name'] + ' ' + stripped).strip()
    elif mode == 'minerals':
        row = NUMBER.match(line)
        if row:
            cells = assign(line, len(row.group(0)) - len(row.group(2)), centers)
            sodium[int(row.group(1))] = value(cells[3])

result = []
for code in sorted(foods):
    item = foods[code]
    item['sodium'] = sodium.get(code)
    result.append(item)
json.dump(result, open(target, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(result), 'alimentos;', sum(1 for item in result if item['kcal'] is None), 'sem energia;', sum(1 for item in result if item['sodium'] is None), 'sem sódio')
missing = [code for code in range(1, max(foods) + 1) if code not in foods]
print('faltando:', missing[:40])
print('grupos:', sorted({item['group'] for item in result}, key=str))
