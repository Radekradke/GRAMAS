# GRAMA

PWA de diário alimentar em português, com iPhone como plataforma principal. A navegação inferior dá acesso ao diário, ao histórico, às receitas, à captura e à pesagem. Em telas largas, a visão do diário tem duas colunas e navegação lateral.

## Executar

Instale o Node.js 22 ou posterior. Use `npm ci`, `npm run build` e `npm run preview`. A build estática é escrita em `dist/` e pode ser publicada na raiz de um domínio HTTPS. Para desenvolvimento, use `npm run dev`. O service worker é gerado na build de produção.

No iPhone, abra o endereço HTTPS no Safari, use o menu de compartilhar e selecione **Adicionar à Tela de Início**. Abra o app instalado com internet uma vez para preparar o cache. A câmera e a galeria usam o seletor nativo. A primeira análise carrega cerca de 16 MB de modelo e runtime. Os arquivos passam a ficar disponíveis offline enquanto o navegador preservar o cache. O diário começa vazio e usa armazenamento local. A conta é opcional: quem entra com Google ou com e-mail e senha ganha uma cópia na nuvem e o mesmo diário em vários aparelhos. Em **Configurações → Seus dados**, **Exportar backup** gera um arquivo JSON com o diário, as receitas, as preferências e a dieta com os anexos. No iPhone, o arquivo abre a folha de compartilhamento para salvar em Arquivos ou no iCloud Drive. **Restaurar backup** substitui os dados do dispositivo depois de uma confirmação. Após o primeiro registro, o app pede ao navegador armazenamento persistente (`navigator.storage.persist()`) para reduzir o risco de limpeza automática.

O registro reúne busca, itens recentes e Grama Vision. Informe os gramas com vírgula ou ponto, selecione uma porção rápida ou fotografe o visor da balança em gramas. A leitura do visor é feita no dispositivo e exige revisão do valor antes de preencher a porção. O primeiro uso requer conexão para carregar o leitor e o modelo.

O Grama Vision reconhece frutas e vegetais inteiros, um de cada vez, no dispositivo. Pratos montados e preparações não são identificados, e a interface orienta a usar a busca nesses casos. Sugestões surgem apenas quando uma categoria é compatível com o catálogo local. Confirme o nome e informe o peso. O modelo não estima porções e não decompõe pratos. O Grama Scale oferece tara cumulativa e entrada manual no iPhone. A leitura automática depende de um navegador com Web Bluetooth e de uma balança com o serviço GATT Weight Scale (0x181D). Veja os créditos no diretório `public/licencas`.

## Primeiro acesso e modos de acompanhamento

No primeiro acesso, o GRAMA pergunta como a pessoa prefere acompanhar o dia, qual é o objetivo e, opcionalmente, sexo biológico, idade, altura, peso e rotina. A referência de energia usa Mifflin-St Jeor multiplicada pelo fator da rotina sem treinos (1,2, 1,375 ou 1,55), porque os treinos registrados já entram no saldo. Para perder peso aplica-se 85% desse valor e para ganhar massa 110%, nunca abaixo do gasto em repouso. A proteína usa 1,2 g/kg para manter e 1,6 g/kg para os outros objetivos. Acima de IMC 30, o cálculo usa o peso correspondente ao IMC 25. Menores de 18 anos não recebem cálculo. Tudo pode ser refeito em **Configurações → Recalcular minhas referências**.

- **Modo Simples:** a tela inicial mostra a **nota do dia**, formada por hábitos: três refeições registradas, água na meta, duas porções de frutas ou verduras, proteína suficiente, um treino e energia na medida. A energia só conta depois de três refeições e dentro de 85% a 115% da referência, para que comer muito pouco nunca seja recompensado. O Histórico mostra um **gramado** da semana, em que cada dia cresce conforme os hábitos cuidados, e a sequência de dias bons (metade ou mais dos hábitos). As calorias saem da tela inicial e da lista de refeições.
- **Modo Detalhado:** mostra calorias, macronutrientes com a meta de proteína, a distribuição da energia entre os macronutrientes, o saldo de energia e, no Histórico, as médias dos últimos sete dias com registro.

## Conta e sincronização

O app é local-first: funciona sem conta e offline. Em **Mais → Conta e sincronização**, a pessoa pode entrar com Google ou com e-mail e senha. O diário passa a ser sincronizado com o Supabase (plano gratuito), com uma linha por dia e por configuração, e em caso de conflito vale a alteração mais recente. No primeiro login, o que já estava no aparelho é unido ao que está na conta. Antes de criar a conta, o app pede consentimento específico para dados de saúde (LGPD). A conta pode ser excluída no próprio app, e a política fica em `/privacidade.html`. Configuração passo a passo em [`supabase/README.md`](supabase/README.md). Sem as variáveis `VITE_SUPABASE_*` na build, a opção não aparece.

## Código de barras

No registro, a aba **Código** abre a câmera e lê códigos EAN-13, EAN-8 e UPC. No iPhone, a leitura usa ZXing compilado em WebAssembly (`public/vision/barcode/`), que roda no aparelho e fica em cache para uso offline. No Android e no Chrome, usa o leitor nativo do navegador. Também é possível fotografar o código ou digitar os números. Os dados do rótulo vêm do [Open Food Facts](https://world.openfoodfacts.org), uma base aberta com muitos produtos brasileiros. A porção da embalagem já vem preenchida. Quando o produto não existe na base, a pessoa cadastra os valores da tabela nutricional. Todo produto registrado fica salvo pelo código, sincroniza com a conta e funciona offline na próxima leitura.

## Repetir refeições e favoritas

Uma refeição vazia mostra atalhos de um toque: **Igual a ontem** (o que foi comido na mesma refeição do dia anterior) e as favoritas daquela refeição. Uma refeição com alimentos pode ser marcada como **Favorita** e, num dia passado, **Copiada para hoje**. Toda cópia pode ser desfeita no aviso. As favoritas também aparecem em Receitas.

## Peso e tendência

No Histórico, **Peso** registra pesagens por dia e mostra 12 semanas com a média móvel de 7 dias e, no modo detalhado, a energia média de cada semana. A tendência em kg por semana é uma regressão linear das últimas 4 semanas e só aparece com pelo menos 3 pesagens em 10 dias. Ela é comparada com o objetivo do perfil. A pesagem mais recente atualiza o peso usado nos treinos e no perfil.

## Relatório para o nutricionista

Em **Histórico → Relatório para o nutricionista** (ou em Mais), a pessoa escolhe 7, 14 ou 30 dias. O relatório traz: médias de energia, macronutrientes e fibras com as metas, a distribuição da energia, água e dias na meta, treinos, peso e tendência, a adesão ao plano, uma tabela dia a dia e os alimentos mais frequentes. A adesão conta as refeições registradas pelas opções da dieta. Ele pode ser compartilhado como PDF (gerado no aparelho com jsPDF) ou como texto pronto para WhatsApp.

## Lembretes

Em **Configurações → Lembretes**, a pessoa escolhe os horários do café da manhã, do almoço e do jantar, e recebe lembretes de água a cada duas horas dentro da janela de hidratação. As notificações usam Web Push e um servidor gratuito no Cloudflare Workers, descrito em [`push/README.md`](push/README.md). Sem esse servidor configurado na build, a seção não aparece.

## Catálogo de alimentos

O catálogo reúne cerca de 2.300 alimentos: os 593 itens analisados da TACO (4ª edição, NEPA/Unicamp) e os alimentos e preparações da POF 2008–2009 do IBGE, como cuscuz, tapioca, leite de vaca e pratos prontos. Cerca de 1.900 itens trazem medidas caseiras (colher de sopa, concha, unidade…) da Tabela de Medidas Referidas do IBGE. A busca ignora acentos e aceita nomes regionais (aipim, macaxeira, cacetinho, mexerica). Os alimentos mais consumidos no Brasil aparecem primeiro. Cada resultado indica a fonte dos valores. Para regenerar `src/catalog-data.js` a partir dos PDFs oficiais, veja [scripts/CATALOGO.md](scripts/CATALOGO.md).

## Atualizações e armazenamento

Ao abrir, uma tela de abertura animada (ícone com as folhas brotando e o nome **grama.** surgindo letra a letra) fica no ar enquanto o diário é lido do IndexedDB, desenhado e as fontes carregam. Ela é HTML e CSS dentro do `index.html`, então aparece antes de qualquer JavaScript. Dura no mínimo 1,5 s na primeira abertura da sessão e 0,5 s ao recarregar. Com "reduzir movimento" ativado, só faz o fade. As imagens `splash-1170x2532-*.png` reproduzem o primeiro quadro, para a passagem do splash nativo do iPhone ser contínua.

O diário fica no IndexedDB. Dados de versões anteriores, gravados no `localStorage`, são migrados automaticamente na primeira abertura. Quando uma nova versão é publicada, o app procura atualizações ao voltar ao primeiro plano e mostra o aviso **Nova versão do GRAMA disponível**. Tocar em **Atualizar** ativa a versão nova e recarrega o app.

## Design system

| Elemento | Uso |
| --- | --- |
| Paleta | Girassol e grama. Pétala dourada (`--sun`, gradiente de `#ffe27a` a `#e6a600`) nas ações principais e no botão Registrar, sempre com texto no castanho do miolo `#2b1d0e`. Folha verde (`#2f5f1c`) para a marca, a seleção e o resumo do dia. |
| Cores no tema claro | Papel `#f9f6ea`, superfície `#fffdf4`, texto `#1e2616`, marca `#2f5f1c`, seleção `#e3efc8`, perigo `#a3261f` |
| Cores no tema escuro | Papel `#12160e`, superfície `#1b2115`, texto `#f4f1de`, marca `#b5dc7f`, seleção `#2e4220`, foco `#ffd23f` |
| Cores de apoio | Água em azul-petróleo. Proteína em dourado, carboidrato em creme e gordura em verde-claro no resumo. Texto e controles passam do contraste AA (4,5:1). |
| Tema | Segue o claro ou escuro do iPhone por padrão. Em Configurações dá para fixar Claro ou Escuro. |
| Tipografia | Fraunces para títulos e números de destaque. DM Sans para controles, informações nutricionais e leitura. Fontes variáveis locais, com números tabulares onde disponíveis. |
| Espaçamento | Escala de 4, 8, 12, 16, 20, 24 e 32 px. Controles principais com pelo menos 44 px de altura. |
| Forma e material | Contornos semânticos de 1 px, raios de 8 a 17 px, sombreamento nos elementos sobrepostos, granulação leve sobre o papel e gravura botânica no resumo. |
| Ícones | Lucide para navegação e controles. Ícones lineares próprios para captura, pesagem, energia, macros, refeições, água, receitas e histórico. |
| Navegação | Barra inferior em telas menores e lateral no desktop. No celular são 5 itens: Diário, Histórico, Registrar (central), Atividade e Mais. Painéis inferiores fecham arrastando para baixo. Áreas seguras do iPhone respeitadas. |
| Componentes | Calendário semanal, formulário nativo, seleção de catálogo, resumo e gráfico nutricional, lista de refeições, modal responsivo, estado vazio e aviso com ação de desfazer. |
| Estados | Foco visível, seleção, pressão, desativação, modo offline, carregamento do modelo e recuperação de falhas de imagem. Transições curtas e suporte a movimento reduzido. |

As cores, medidas e fontes estão em `src/styles.css`. A família de símbolos vetoriais está em `src/Icons.jsx`. A marca, a gravura, a textura, o favicon e as variantes vetoriais estão em `public/`. As telas foram desenhadas com a mesma composição editorial em celular e desktop, concentrando fotografia no módulo Vision e preservando a leitura do diário.

## Atividade e saldo de energia

A aba Atividade registra spinning, musculação, corrida e jump por data. A duração, o peso corporal e a intensidade produzem uma estimativa em calorias ativas, com base em referências MET para adultos. A fórmula usa `(MET − 1) × 3,5 × peso em kg × duração em minutos ÷ 200`. O termo de repouso é subtraído para evitar contá-lo duas vezes no saldo. O Jump usa a referência para trampolim recreativo na intensidade moderada e analogias de aeróbica para as demais intensidades. O peso mais recente preenche novos registros, enquanto cada registro histórico conserva o peso usado no cálculo. [2024 Adult Compendium of Physical Activities](https://pacompendium.com/)

O saldo soma os treinos ao gasto diário de referência informado pela pessoa e compara o resultado com a energia dos alimentos registrados. A meta alimentar continua independente. Sem consumo conhecido ou gasto de referência, o saldo fica indisponível. Sem os valores nutricionais de todos os alimentos registrados, o saldo aparece como parcial.

## Minha dieta

No Diário, abra **Minha dieta** e escolha **Anexar do Wediet**. O plano pode conter texto ou link copiado e até oito anexos PDF, PNG, JPG ou WebP, com 30 MB somados. Os arquivos e o texto são armazenados localmente em IndexedDB. O leitor de PDF trabalha com os arquivos locais e permite navegar entre páginas offline. Para abrir um link original é necessária conexão. Os anexos ficam separados das refeições do Diário.

No iPhone, a transferência usa o campo de colagem ou o seletor Arquivos. O WebKit ainda não recebe compartilhamentos de outros aplicativos em PWAs. [Acompanhamento no WebKit](https://bugs.webkit.org/show_bug.cgi?id=194593)

### Opções da dieta e hidratação

Em **Minha dieta**, a ação **Organizar refeições** separa o plano por cabeçalhos de refeição, dias da semana e opções. A leitura usa texto colado, texto selecionável em PDF ou OCR em português nas imagens. O texto original permanece disponível. Revise os alimentos e os dias antes de salvar os cartões no Diário. Ao usar um cartão, confirme os itens e os gramas consumidos. Um alimento só recebe valores do catálogo quando corresponde exatamente a um nome dele. Porções em unidades e substituições precisam de revisão. A primeira leitura de imagens em português requer internet para baixar o modelo.

O cartão **Água** registra volume e horário usando a configuração do copo no momento do registro. A referência por horário distribui a meta em partes iguais na janela configurada. Os padrões são 250 mL por copo e uma janela das 08:00 às 22:00. Copos antigos ficam sem horário e usam a estimativa inicial de 250 mL. A visão detalhada mostra o volume por período, os treinos, as calorias ativas e o gasto total quando há referência diária de energia.
