"""Merges TACO (base) and IBGE POF 2008-2009 (complement) into src/catalog-data.js.

Usage: python3 -I scripts/build-catalog.py taco.json ibge.json src/catalog-data.js
Run scripts/parse-taco.py and scripts/parse-ibge.py first. See scripts/CATALOGO.md.
"""
import json
import re
import sys
import unicodedata

taco_path, ibge_path, target = sys.argv[1:4]
taco = json.load(open(taco_path, encoding='utf-8'))
ibge = json.load(open(ibge_path, encoding='utf-8'))


def plain(text):
    text = unicodedata.normalize('NFD', text)
    text = ''.join(char for char in text if unicodedata.category(char) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', ' ', text).strip()


# Units that add nothing to typing grams directly.
SKIP_MEASURES = {'Grama', 'Quilo', 'Mililitro', 'Litro', 'Miligrama'}


def clean_measures(raw):
    result = {}
    for label, grams in raw.items():
        if label in SKIP_MEASURES or not grams or grams <= 0 or grams > 3000:
            continue
        label = 'Porção média' if label == 'Porção' else label
        grams = round(grams, 1 if grams >= 1 else 2)
        if grams > 0:
            result[label] = grams
    return result


# IBGE rows built on a TACO item lend it their household measures: the portion of cooked rice is the same
# with or without the oil the IBGE adds. Links are made through the cited source or an identical name.
taco_by_name = {plain(item['name']): item for item in taco}
taco_measures = {}
taco_mentions = {}


def link(code, row):
    measures = clean_measures(ibge['measures'].get(f"{row['ibge']}-{row['prep']}", {}))
    if measures:
        taco_measures.setdefault(code, {}).update(measures)
    taco_mentions[code] = taco_mentions.get(code, 0) + 1


for row in ibge['foods']:
    first = re.split(r'\s*\(|\s+\+', row.get('reference') or '')[0]
    match = taco_by_name.get(plain(first))
    if match:
        link(match['code'], row)

# Curated links for everyday foods whose IBGE entry uses a generic name (e.g. "Banana (ouro, prata, ...)").
# Only pairs with the same preparation and an equivalent portion are listed.
CURATED = {
    'Feijão, carioca, cozido': '6303102-99', 'Feijão, preto, cozido': '6303102-99',
    'Banana, prata, crua': '6801101-1', 'Banana, nanica, crua': '6801101-1',
    'Ovo, de galinha, inteiro, cozido/10minutos': '7803301-2', 'Ovo, de galinha, inteiro, frito': '7803301-5', 'Ovo, de galinha, inteiro, cru': '7803301-1',
    'Frango, peito, sem pele, grelhado': '7800402-3', 'Frango, peito, sem pele, cozido': '7800402-2', 'Frango, peito, com pele, assado': '7800402-4',
    'Café, infusão 10%': '8501302-99', 'Pão, trigo, francês': '8000105-99',
    'Batata, doce, cozida': '6400401-2', 'Batata, inglesa, cozida': '6400101-2', 'Batata, inglesa, frita': '6400101-5',
    'Mandioca, cozida': '6400601-2', 'Mandioca, frita': '6400601-5',
    'Alface, crespa, crua': '6700101-99', 'Alface, lisa, crua': '6700101-99', 'Alface, americana, crua': '6700101-99', 'Alface, roxa, crua': '6700101-99',
    'Tomate, com semente, cru': '6705101-99', 'Cenoura, crua': '6401201-1', 'Cenoura, cozida': '6401201-2',
    'Manteiga, com sal': '7901501-99', 'Manteiga, sem sal': '7901501-99',
    'Margarina, com óleo hidrogenado, com sal (65% de lipídeos)': '7901602-99', 'Margarina, com óleo interesterificado, com sal (65%de lipídeos)': '7901602-99',
    'Açúcar, cristal': '6906602-99', 'Açúcar, refinado': '6906602-99', 'Açúcar, mascavo': '6900304-99',
    'Abacate, cru': '6802701-99', 'Abacaxi, cru': '6802601-99', 'Laranja, pêra, crua': '6801801-99',
    'Maçã, Fuji, com casca, crua': '6803001-99', 'Maçã, Argentina, com casca, crua': '6803001-99',
    'Mamão, Formosa, cru': '6803101-99', 'Mamão, Papaia, cru': '6803101-99', 'Uva, Itália, crua': '6803901-99', 'Uva, Rubi, crua': '6803901-99',
    'Manga, Palmer, crua': '6803201-99', 'Manga, Tommy Atkins, crua': '6803201-99', 'Morango, cru': '6805201-99',
    'Aveia, flocos, crua': '6500401-99', 'Iogurte, natural': '7901204-99', 'Iogurte, natural, desnatado': '7901203-99',
    'Iogurte, sabor morango': '7901201-99', 'Iogurte, sabor pêssego': '7901201-99',
    'Laranja, pêra, suco': '8500407-99', 'Laranja, baía, suco': '8500407-99',
    'Azeite, de oliva, extra virgem': '8400101-99', 'Óleo, de soja': '8400301-99', 'Sardinha, conserva em óleo': '7703002-99',
    'Arroz, integral, cozido': '6300201-99', 'Pão, de queijo, assado': '8000801-99', 'Queijo, requeijão, cremoso': '7902901-99', 'Queijo, ricota': '7902201-99', 'Queijo, prato': '7901701-99',
    'Queijo, minas, frescal': '7902001-99',
    'Carne, bovina, patinho, sem gordura, grelhado': '7109101-3', 'Carne, bovina, contra-filé, sem gordura, grelhado': '7109101-3',
    'Carne, bovina, contra-filé, com gordura, grelhado': '7109101-3', 'Carne, bovina, músculo, sem gordura, cozido': '7109101-2',
}
ibge_rows = {f"{row['ibge']}-{row['prep']}": row for row in ibge['foods']}
staple_taco = set()
unmatched = []
for name, key in CURATED.items():
    item = taco_by_name.get(plain(name))
    if not item or key not in ibge_rows:
        unmatched.append(name)
        continue
    link(item['code'], ibge_rows[key])
    staple_taco.add(item['code'])
# Foods linked through their IBGE reference rather than the curated list, but just as common.
for name in ('Arroz, tipo 1, cozido', 'Feijão, carioca, cozido', 'Pão, trigo, francês', 'Ovo, de galinha, inteiro, cozido/10minutos'):
    staple_taco.add(taco_by_name[plain(name)]['code'])

STATE = {'cru': {1, 99}, 'crua': {1, 99}, 'cozido': {2}, 'cozida': {2}, 'grelhado': {3}, 'grelhada': {3}, 'assado': {4}, 'assada': {4},
         'frito': {5}, 'frita': {5}, 'refogado': {7}, 'refogada': {7}, 'empanado': {6}, 'empanada': {6}}
ibge_by_words = {}
for row in ibge['foods']:
    ibge_by_words.setdefault(frozenset(plain(row['name']).split()), []).append(row)
for item in taco:
    words = plain(item['name']).split()
    states = [word for word in words if word in STATE]
    base = frozenset(word for word in words if word not in STATE)
    allowed = set().union(*(STATE[word] for word in states)) if states else {99}
    for row in ibge_by_words.get(base, []):
        if row['prep'] in allowed:
            link(item['code'], row)

STAPLE_BONUS = 20
FEMININE_E = {'carne', 'alface', 'couve', 'pele', 'polenta', 'massa', 'sopa', 'torrada', 'gordura', 'sobremesa', 'salsicha', 'linguica'}
MASCULINE_A = {'guarana', 'acai', 'cha', 'fuba', 'maracuja', 'jilo', 'caqui', 'pequi', 'sushi', 'quibe', 'abacaxi', 'kiwi'}


def feminine(name):
    first = plain(re.split(r'[\s,(-]', name.strip())[0])
    if first in MASCULINE_A:
        return False
    if first in FEMININE_E:
        return True
    return first.endswith(('a', 'cao', 'gem', 'dade', 'ade')) or name.strip().lower().split()[0].endswith('ã')


PREP = {
    1: ('cru', 'crua'), 2: ('cozido', 'cozida'), 3: ('grelhado', 'grelhada'), 4: ('assado', 'assada'), 5: ('frito', 'frita'),
    6: ('empanado', 'empanada'), 7: ('refogado', 'refogada'), 8: ('ao molho vermelho',) * 2, 9: ('ao molho branco',) * 2,
    10: ('ao alho e óleo',) * 2, 11: ('com manteiga ou óleo',) * 2, 12: ('ao vinagrete',) * 2, 13: ('ensopado', 'ensopada'),
    14: ('em mingau',) * 2, 15: ('em sopa',) * 2,
}


def ibge_name(row):
    name = re.sub(r'\s+de qualquer (marca|tipo)\b', '', row['name']).strip()
    name = name.replace('´', "'").replace(' c/ ', ' com ').replace(' s/ ', ' sem ')
    name = re.sub(r'\s+', ' ', name)
    if row['prep'] == 99:
        return name
    forms = PREP.get(row['prep'])
    return f"{name}, {forms[1] if feminine(name) else forms[0]}" if forms else name


# Whole fruits and vegetables count toward the habit; juices, sweets and starchy roots do not.
PLANT_GROUPS = {'Frutas e derivados', 'Verduras, hortaliças e derivados', 'Frutas', 'Hortaliças folhosas, frutosas e outras'}
NOT_PLANT = re.compile(r'\b(suco|doce|geleia|compota|nectar|calda|cristalizad|polpa congelada|batata|mandioca|aipim|inhame|cara|mandioquinha|farinha|fecula|polvilho|chips|frit|empanad|picles|desidratad|refresco|bolo|torta|sorvete|vitamina)')


def is_plant(name, group):
    return group in PLANT_GROUPS and not NOT_PLANT.search(plain(name))


foods = []
for item in taco:
    if item['kcal'] is None:
        if item['code'] in (516, 517):
            # Salt has no energy; TACO lists it as not analysed.
            item.update(kcal=0, protein=0, carbs=0, fat=0)
        else:
            continue
    # NA (not applicable) in TACO means the nutrient is absent, as with protein in oils.
    for key in ('protein', 'carbs', 'fat'):
        if item[key] is None:
            item[key] = 0.0
    measures = taco_measures.get(item['code'], {})
    foods.append({'id': f"taco-{item['code']}", 'name': item['name'], 'group': item['group'], 'source': 'TACO',
                  'kcal': item['kcal'], 'protein': item['protein'], 'carbs': item['carbs'], 'fat': item['fat'], 'fiber': item['fiber'], 'sodium': item['sodium'],
                  'measures': measures, 'rank': len(measures) + min(taco_mentions.get(item['code'], 0), 6) + (STAPLE_BONUS if item['code'] in staple_taco else 0)})

# Everyday foods without a TACO entry that should surface first, and IBGE duplicates of another row.
STAPLE_IBGE = {'Leite de vaca integral', 'Leite de vaca desnatado', 'Leite de vaca semidesnatado', 'Café com leite', 'Tapioca de goma',
               'Cuscuz', 'Macarrão, cozido', 'Carne bovina, grelhada', 'Carne moída, refogada', 'Filé de frango, grelhado', 'Pão de forma industrializado',
               'Suco de laranja', 'Granola', 'Queijo de coalho', 'Açaí'}
SKIP_IBGE = {'Leite de vaca fresco'}
seen = {plain(food['name']) for food in foods}
for row in ibge['foods']:
    reference = row.get('reference') or ''
    if row['kcal'] is None or re.search(r'org[aâ]nic', row['name'], re.I):
        continue
    if row.get('source') == 2 and '+' not in reference:
        continue
    name = ibge_name(row)
    if name in SKIP_IBGE:
        continue
    key = plain(name)
    if key in seen:
        continue
    seen.add(key)
    # The IBGE tables leave a cell blank when the nutrient is absent from the food.
    for nutrient in ('protein', 'carbs', 'fat'):
        if row[nutrient] is None:
            row[nutrient] = 0.0
    measures = clean_measures(ibge['measures'].get(f"{row['ibge']}-{row['prep']}", {}))
    foods.append({'id': f"ibge-{row['ibge']}-{row['prep']}", 'name': name, 'group': row['group'], 'source': 'IBGE',
                  'kcal': row['kcal'], 'protein': row['protein'], 'carbs': row['carbs'], 'fat': row['fat'], 'fiber': row['fiber'], 'sodium': row['sodium'],
                  'measures': measures, 'rank': len(measures) + (STAPLE_BONUS if name in STAPLE_IBGE else 0)})

# Labels from the on-device image model, mapped to whole fruits and vegetables.
VISION = {'banana': 'Banana, prata, crua', 'orange': 'Laranja, pêra, crua', 'pineapple': 'Abacaxi, cru', 'broccoli': 'Brócolis, cru',
          'cucumber': 'Pepino, cru', 'strawberry': 'Morango, cru', 'cauliflower': 'Couve-flor, crua', 'zucchini': 'Abobrinha, italiana, crua',
          'head cabbage': 'Repolho, branco, cru', 'bell pepper': 'Pimentão, verde, cru', 'fig': 'Figo, cru', 'jackfruit': 'Jaca, crua',
          'pomegranate': 'Romã, crua', 'lemon': 'Limão, tahiti, cru', 'granny smith': 'Maçã, Fuji, com casca, crua', 'artichoke': 'Alcachofra',
          'mushroom': 'Cogumelo in natura', 'corn': 'Milho, verde, cru'}
by_name = {plain(food['name']): food for food in foods}
missing = []
for label, name in VISION.items():
    food = by_name.get(plain(name))
    if food:
        food['label'] = label
    else:
        missing.append(name)

groups = sorted({food['group'] or '' for food in foods})
measure_names = sorted({label for food in foods for label in food['measures']})


def compact(value):
    if value is None:
        return None
    rounded = round(value, 2)
    return int(rounded) if rounded == int(rounded) else rounded


rows = []
for food in foods:
    measures = []
    for label, grams in sorted(food['measures'].items(), key=lambda pair: pair[1]):
        measures += [measure_names.index(label), compact(grams)]
    rows.append([food['id'], food['name'], groups.index(food['group'] or ''), 0 if food['source'] == 'TACO' else 1,
                 compact(food['kcal']), compact(food['protein']), compact(food['carbs']), compact(food['fat']), compact(food['fiber']), compact(food['sodium']),
                 food['rank'], 1 if is_plant(food['name'], food['group']) else 0, food.get('label'), measures])

with open(target, 'w', encoding='utf-8') as output:
    output.write('// Generated by scripts/build-catalog.py from TACO 4th edition (NEPA/Unicamp) and IBGE POF 2008-2009. Do not edit.\n')
    output.write('// Row: id, name, group, source (0 TACO, 1 IBGE), kcal, protein, carbs, fat, fiber, sodium, rank, plant, vision label, [measure, grams, ...]\n')
    output.write('export const groups = ' + json.dumps(groups, ensure_ascii=False) + ';\n')
    output.write('export const measureNames = ' + json.dumps(measure_names, ensure_ascii=False) + ';\n')
    output.write('export default ' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')

taco_count = sum(1 for food in foods if food['source'] == 'TACO')
print(f'{len(foods)} alimentos ({taco_count} TACO, {len(foods) - taco_count} IBGE)')
print(f"com medidas caseiras: {sum(1 for food in foods if food['measures'])} ({sum(1 for food in foods if food['source'] == 'TACO' and food['measures'])} da TACO)")
print('frutas e verduras:', sum(1 for row in rows if row[11]))
print('rótulos do Vision sem alimento:', missing)
print('correspondências sem par:', unmatched)
missing_staples = STAPLE_IBGE - {food['name'] for food in foods}
print('básicos do IBGE sem par:', sorted(missing_staples))
