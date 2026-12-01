# GRAMA

PWA de diário alimentar em português, com iPhone como plataforma principal. A navegação inferior dá acesso ao diário, ao histórico, às receitas, à captura e à pesagem. Em telas largas, a visão do diário tem duas colunas e navegação lateral.

## Executar

Instale o Node.js 22 ou posterior. Use `npm ci`, `npm run build` e `npm run preview`. A build estática é escrita em `dist/` e pode ser publicada na raiz de um domínio HTTPS. Para desenvolvimento, use `npm run dev`. O service worker é gerado na build de produção.

No iPhone, abra o endereço HTTPS no Safari, use o menu de compartilhar e selecione **Adicionar à Tela de Início**. Abra o app instalado com internet uma vez para preparar o cache. A câmera e a galeria usam o seletor nativo. A primeira análise carrega cerca de 16 MB de modelo e runtime. Os arquivos passam a ficar disponíveis offline enquanto o navegador preservar o cache. O diário começa vazio e usa armazenamento local, sem conta própria nem sincronização. Em **Configurações → Seus dados**, **Exportar backup** gera um arquivo JSON com o diário, as receitas, as preferências e a dieta com os anexos. No iPhone, o arquivo abre a folha de compartilhamento para salvar em Arquivos ou no iCloud Drive. **Restaurar backup** substitui os dados do dispositivo depois de uma confirmação. Após o primeiro registro, o app pede ao navegador armazenamento persistente (`navigator.storage.persist()`) para reduzir o risco de limpeza automática.

O registro reúne busca, itens recentes e Grama Vision. Informe os gramas com vírgula ou ponto, selecione uma porção rápida ou fotografe o visor da balança em gramas. A leitura do visor é feita no dispositivo e exige revisão do valor antes de preencher a porção. O primeiro uso requer conexão para carregar o leitor e o modelo.

O Grama Vision analisa um alimento de cada vez no dispositivo. Sugestões surgem apenas quando uma categoria é compatível com o catálogo local. Confirme o nome e informe o peso. O modelo não estima porções e não decompõe pratos. O Grama Scale oferece tara cumulativa e entrada manual no iPhone. A leitura automática depende de um navegador com Web Bluetooth e de uma balança com o serviço GATT Weight Scale (0x181D). Veja os créditos no diretório `public/licencas`.

## Design system

| Elemento | Uso |
| --- | --- |
| Cores no tema claro | Papel `#f7f4ec`, superfície `#faf7f0`, texto `#10251a`, verde `#1c412c`, seleção `#e2e9c3` |
| Cores no tema escuro | Papel `#161d17`, superfície `#1e2820`, texto `#f1eee2`, ação `#cfe4a7` |
| Tipografia | Fraunces para títulos e números de destaque. DM Sans para controles, informações nutricionais e leitura. Fontes variáveis locais, com números tabulares onde disponíveis. |
| Espaçamento | Escala de 4, 8, 12, 16, 20, 24 e 32 px. Controles principais com pelo menos 44 px de altura. |
| Forma e material | Contornos semânticos de 1 px, raios de 8 a 17 px, sombreamento nos elementos sobrepostos, granulação leve sobre o papel e gravura botânica no resumo. |
| Ícones | Lucide para navegação e controles. Ícones lineares próprios para captura, pesagem, energia, macros, refeições, água, receitas e histórico. |
| Navegação | Barra inferior em telas menores e lateral no desktop. Captura central no celular. Áreas seguras do iPhone respeitadas. |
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

Em **Minha dieta**, a ação **Organizar refeições** separa o plano por cabeçalhos de refeição, dias da semana e opções. A leitura usa texto colado, texto selecionável em PDF ou OCR em português nas imagens. O texto original permanece disponível. Revise os alimentos e os dias antes de salvar os cartões no Diário. Ao usar um cartão, confirme os itens e os gramas consumidos. Um alimento só recebe valores da TACO quando corresponde ao nome do catálogo. Porções em unidades e substituições precisam de revisão. A primeira leitura de imagens em português requer internet para baixar o modelo.

O cartão **Água** registra volume e horário usando a configuração do copo no momento do registro. A referência por horário distribui a meta em partes iguais na janela configurada. Os padrões são 250 mL por copo e uma janela das 08:00 às 22:00. Copos antigos ficam sem horário e usam a estimativa inicial de 250 mL. A visão detalhada mostra o volume por período, os treinos, as calorias ativas e o gasto total quando há referência diária de energia.
