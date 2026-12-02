# Catálogo de alimentos

`src/catalog-data.js` é gerado a partir de três publicações oficiais. Não edite o arquivo à mão.

| Fonte | Arquivo | Uso |
| --- | --- | --- |
| TACO, 4ª edição revisada e ampliada (NEPA/Unicamp, 2011) | [taco_4_edicao_ampliada_e_revisada.pdf](https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/) | Composição de 593 alimentos (Tabela 1) |
| IBGE, POF 2008–2009: Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil | [liv50002.pdf](https://biblioteca.ibge.gov.br/visualizacao/livros/liv50002.pdf) | Composição de alimentos e preparações (Tabelas 1, 3 e 5) |
| IBGE, POF 2008–2009: Tabela de Medidas Referidas para os Alimentos Consumidos no Brasil | [liv50000.pdf](https://biblioteca.ibge.gov.br/visualizacao/livros/liv50000.pdf) | Medidas caseiras em gramas |

Ambas as instituições permitem a reprodução com citação da fonte. Os créditos estão em `public/licencas/LEIA-ME.txt`.

## Gerar

Requer `pdftotext` (poppler-utils) e Python 3.

```bash
pdftotext -layout taco.pdf taco.txt
pdftotext -layout liv50002.pdf liv50002.txt
pdftotext -layout liv50000.pdf liv50000.txt
python3 -I scripts/parse-taco.py taco.txt taco.json
python3 -I scripts/parse-ibge.py liv50002.txt liv50000.txt ibge.json
python3 -I scripts/build-catalog.py taco.json ibge.json src/catalog-data.js
npm test
```

O último passo imprime a cobertura e lista correspondências manuais sem par. Essas listas devem sair vazias.

## Regras

- Valores por 100 g da parte comestível. Energia em kcal, nutrientes em g e sódio em mg.
- TACO: "Tr" (traços) vira 0. "NA" (não se aplica) em proteína, carboidrato ou gordura vira 0. Itens com energia não analisada ("*") ficam de fora, exceto o sal.
- IBGE: entram as preparações com composição própria. Linhas que apenas copiam um item da TACO, alimentos orgânicos e nomes repetidos ficam de fora. A fonte do sódio soma o sódio do alimento e o sal de adição.
- Medidas caseiras: as medidas do IBGE passam para o item da TACO correspondente pela referência citada na Tabela 5, por nome idêntico com o mesmo modo de preparo ou pela lista `CURATED` em `build-catalog.py`.
- Ordem da busca: número de medidas referidas (indicador de consumo na POF), menções como ingrediente e um bônus para alimentos básicos (`STAPLE_*`).
- `plant` marca frutas, verduras e legumes in natura ou cozidos, usados no hábito "Frutas e verduras" da nota do dia.
- `label` liga um rótulo do classificador de imagens local ao alimento sugerido pela câmera.
