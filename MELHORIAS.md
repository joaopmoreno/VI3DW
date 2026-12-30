# Melhorias do VI3DW

Plano de melhorias do visualizador e do repositório, com base na análise do site publicado e na comparação com Mixamo, Sketchfab e Blender.

**Situação em 30 de dezembro de 2026:** os itens marcados estão prontos, e os do site saíram na versão 1.0.0. O que está sem marca depende da conta de quem mantém o projeto ou de algo que não dá para testar daqui.

- [O que corrigir](#o-que-corrigir)
- [O que adicionar](#o-que-adicionar)
- [Profissionalizar o GitHub](#profissionalizar-o-github)
- [O que deixar de fora](#o-que-deixar-de-fora-por-enquanto)
- [Próximos passos](#próximos-passos)

Esforço: **baixo** (mudança pequena), **médio** (recurso novo isolado), **alto** (várias partes do site mudam).

Viabilidade, anotada nos itens em que ela pesa na decisão:

- **Testado:** um protótipo funcionou no navegador.
- **Com limite:** dá para fazer, mas não cobre todos os casos.

Os itens sem anotação são viáveis com o que o site já usa, mas não foram testados. Tudo roda no GitHub Pages, sem servidor, a menos que o item diga o contrário.

## O que corrigir

### Urgente

- [x] **A página não rola no celular.** Em telas de até 620 px de largura, tudo abaixo da lista de animações fica fora de alcance: Modelo, Ossos, Materiais, Verificação, Câmera e Cenário. Esforço baixo.
  - Causa provável: `html` e `body` estão com `overflow: hidden` no CSS, e a regra para telas pequenas só libera o `body`.
  - Pronto quando: der para chegar a todas as abas do painel em um celular.
- [x] **A tela inicial anuncia `.blend` na versão online**, que não abre esse formato. Esforço baixo.
  - Pronto quando: a tela inicial não listar `.blend` e explicar como exportar para `.glb`, antes de a pessoa tentar. Vale até a [solução para `.blend`](#abrir-blend-no-site) ficar pronta.
- [x] **O repositório está público sem licença, e parte do código segue o Blockbench.** O leitor de `.bbmodel` reproduz de perto regras do Blockbench, como a cinemática inversa e a ordem dos vértices. O Blockbench usa a licença GPL 3.0. Esforço baixo.
  - Solução mais simples: publicar o VI3DW também com a **GPL 3.0** e dar crédito ao Blockbench.
  - Alternativa: reescrever esses trechos do zero, a partir da documentação do formato, para poder usar uma licença mais livre, como a MIT.
  - Pronto quando: houver um arquivo `LICENSE` e o crédito estiver no repositório.

### Importante

- [x] **A lista de modelos se perde ao recarregar a página.** Guardar os arquivos abertos no próprio navegador, com um botão para limpar. Esforço médio.
  - Viabilidade: com limite. O navegador reserva bastante espaço (104 GB no teste), mas pode apagar tudo se o disco encher.
  - Usabilidade: perguntar "Reabrir os modelos da última vez?" em vez de abrir sozinho.
- [x] **O link não tem prévia.** Faltam a descrição para o Google e a imagem que aparece ao compartilhar no WhatsApp ou Discord. Esforço baixo.
- [x] **No celular, os botões ocupam muito da cena.** A barra de modos usa cerca de 100 px dos 357 px de altura da área do modelo. Reunir os modos em um único botão. Esforço baixo.
- [x] **O × de tirar um modelo da lista é pequeno para o dedo** (23 × 20 px). Esforço baixo.
- [x] **Atualizações demoram a aparecer.** O navegador pode guardar a versão antiga por até 10 minutos. Mostrar um aviso quando houver versão nova. Esforço médio.
- [ ] **Conferir em Safari e celular de verdade.** Os testes automáticos já cobrem Chromium, Firefox e WebKit, que é a base do Safari, e uma tela do tamanho de celular. Falta um iPhone e um Android reais. Esforço baixo.
- [x] **Sem suporte a 3D, a página quebra sem explicar.** Se o navegador ou a placa de vídeo não oferecer WebGL, mostrar uma mensagem com o que fazer. Esforço baixo.
- [x] **O início baixa leitores de textura que quase ninguém usa** (EXR, TIFF e DDS). Carregar só quando um arquivo pedir. Esforço baixo.
- [x] **O contador escreve "1 quadros por segundo".** Acertar o singular. Esforço baixo.

### Formatos

- [x] **`.md3` abre parado.** Ler a animação por quadros desse formato. Esforço médio.
- [x] **`.bbmodel`: billboard, texture mesh e spline não são desenhados.** Esforço médio.
- [x] **`.bbmodel`: partículas e sons** aparecem só como marcas na linha do tempo. Esforço alto.
- [x] **Portas e cercas do Minecraft** que herdam modelos do jogo não abrem. Os cubos, escadas, lajes e plantas já abrem. Esforço baixo.
- [x] **`.fbx` com animação em camadas** mostrava só a primeira camada. Agora elas são juntadas. Texturas em camadas continuam mostrando só a primeira, e o site avisa. Esforço alto.
- [x] **`.lwo` tem prazo para acabar.** O three.js avisa que vai remover esse leitor na versão r195. Guardar uma cópia ou passar o formato para o assimp antes de atualizar. Esforço baixo.

### Abrir `.blend` no site

O site roda o próprio Blender dentro do navegador, sem servidor e sem enviar o arquivo para a internet.

| Caminho | Abre ossos e animações? | Arquivo sai do computador? | Conclusão |
| --- | --- | --- | --- |
| **Blender compilado para o navegador** ([blender-web](https://github.com/knervous/blender-wasm)) | Sim | Não | **Em uso** |
| Leitor direto do arquivo ([PlugBlend](https://github.com/HighlyK/plugblend)) | Sim, segundo a documentação | Não | Dispensado: os três navegadores rodam o Blender |
| Leitor assimp, que o site já usa | Não | Não | Testado: abriu só a forma de arquivos 2.76 e 2.93 e recusou um do 5.3 |
| Blender em um servidor | Sim | Sim | Tem custo e tira a privacidade |
| Conversão pelo GitHub Actions | Sim | Sim | O `.blend` ficaria público no repositório |

- [x] **Converter `.blend` com o Blender no navegador.** Esforço alto.
  - Resultado: um arquivo com rig, IK, shape keys e várias animações saiu igual ao convertido pelo Blender instalado, com as mesmas poses. Funcionou em Chromium, Firefox e WebKit.
  - Peso: 33 MB na primeira vez, só para quem abre um `.blend`. O site pergunta antes e mostra o progresso.
  - Limites: essa versão do Blender vem sem Alembic, então `.abc` continua só no computador. O modificador Subdivision precisou de um cálculo próprio, que ficou igual ao do Blender instalado; Multires não tem o mesmo cálculo e gera um aviso.
  - Risco: o projeto é novo (versão 0.0.5). A cópia usada fica guardada no repositório, então uma mudança lá fora não quebra o site.

## O que adicionar

### Animação

- [x] **Transição suave entre animações.** Ao trocar de "idle" para "andar", misturar as duas por um tempo ajustável, como no jogo. Esforço baixo.
  - Usabilidade: deixar desligada por padrão. Quem está conferindo uma animação precisa vê-la exatamente como foi feita.
- [x] **Manter no lugar.** Prender o modelo no centro em corridas e caminhadas que saem da tela. Referência: Mixamo. Esforço baixo.
  - Viabilidade: com limite. Funciona quando o deslocamento está no osso raiz ou no quadril; em rigs fora do padrão, a pessoa escolhe o osso.
- [x] **Repetir só um trecho.** Marcar início e fim na linha do tempo. Referência: Blender. Esforço baixo.
- [x] **Sequência de animações.** Montar, por exemplo, parado → andando → ataque e ver em ordem. Esforço médio.
- [x] **Espelhar a animação**, trocando o lado esquerdo pelo direito. Referência: Mixamo. Esforço médio.
  - Viabilidade: com limite. Depende de os ossos terem nomes em pares, como `arm_l` e `arm_r`.

### Análise

- [x] **Ver cada mapa isolado:** cor, metal, rugosidade, relevo e brilho. Referência: Sketchfab. Esforço baixo.
- [x] **Lado a lado.** Dois modelos ou duas animações em sincronia. Esforço médio.
- [x] **Rastro do osso.** Desenhar o caminho que um osso faz durante a animação. Referência: Blender. Esforço médio.
- [x] **Quadros-fantasma.** Mostrar poses anteriores e seguintes em transparência. Referência: Blender. Esforço médio.
- [x] **Medir distâncias** entre dois pontos do modelo. Esforço médio.
- [x] **Gráfico de curvas** de rotação, posição e escala por osso. Referência: Blender. Esforço alto.

### Exportar e compartilhar

- [x] **Imagem com fundo transparente.** Esforço baixo.
- [x] **Exportar `.gif`** da animação, pronto para Discord, README e redes sociais. Esforço médio.
  - Viabilidade: testado, com uma biblioteca gratuita (gifenc, licença MIT) e sem enviar nada para a internet. Resultados em 480 × 270, a 20 quadros por segundo:

    | Animação | Duração | Tempo para gerar | Tamanho |
    | --- | --- | --- | --- |
    | Robô, "Idle" | 3,33 s | 0,6 s | 1,1 MB |
    | Robô, "Idle", sem a grade | 3,33 s | 0,4 s | 0,7 MB |
    | Dragão, "walk" | 1,8 s | 0,5 s | 0,8 MB |
    | Dragão, "idle" | 6 s | 1,5 s | 2,6 MB |

  - Limite: o formato aceita só 256 cores por quadro, e a transparência não tem meio-termo (bordas ficam serrilhadas).
  - Usabilidade: exportar exatamente uma volta, para o loop não dar salto. Oferecer três tamanhos, a opção de esconder a grade e o tamanho aproximado antes de gerar.
- [x] **Gravar vídeo** da animação, com opção de girar a câmera em volta do modelo. Esforço médio.
  - Viabilidade: com limite. O navegador testado (Chromium) informa suporte a MP4 e WebM, mas nenhum arquivo foi gerado ainda. Falta conferir no Firefox e no Safari.
  - Usabilidade: para a mesma qualidade, o arquivo costuma ficar bem menor que o do GIF. Vale ter os dois no mesmo botão "Exportar".
- [x] **Exportar `.glb`** com as animações adicionadas ao modelo. Esforço médio.
  - Viabilidade: testado com o dragão `.bbmodel`. O arquivo saiu com as 22 animações e os mesmos 7.130 triângulos. Reaberto no site, a pose conferida bateu com a original.
  - Limite: ficou com 14,7 MB, contra 2,9 MB do original, porque as fórmulas Molang viram quadros gravados. Falta reduzir as chaves repetidas. O brilho da glowmask pode ficar diferente em outros programas.
- [x] **Link que já abre um modelo** hospedado na internet, para incorporar em outros sites. Esforço médio.
  - Viabilidade: com limite. O site onde o modelo está precisa permitir o acesso. Arquivos em repositórios públicos do GitHub funcionam; Google Drive, em geral, não.
- [x] **Anotações** presas a pontos do modelo. Referência: Sketchfab. Esforço alto.

### Minecraft

- [x] **Trocar entre várias texturas** do mesmo modelo com um clique. Esforço baixo.
- [x] **Boneco do tamanho do jogador ao lado do modelo**, para comparar a escala. Esforço baixo.
  - Usar um boneco neutro. A skin do Steve pertence à Mojang e não deve ir no repositório.
- [x] **Posições de item:** ver o item na mão, no inventário e no chão, usando os dados do próprio arquivo. Esforço médio.

### Uso no dia a dia

- [x] **Painéis laterais redimensionáveis.** Aumentar e diminuir as laterais puxando a borda com o ponteiro. Esforço baixo.
  - Viabilidade: testado mudando as larguras. Com a lateral esquerda em 200 px, textos já ficam cortados; com a direita em 220 px, também.
  - Limites sugeridos: esquerda de 230 a 480 px, direita de 270 a 560 px, sempre deixando pelo menos 320 px para o modelo.
  - Usabilidade: área de puxar de 8 px, com o cursor ↔ e destaque ao passar o mouse. Duplo clique volta ao tamanho original, e o site lembra a largura escolhida. Também deve funcionar pelas setas do teclado. No celular fica desligado, porque lá os painéis ficam um embaixo do outro.
- [x] **Miniatura de cada modelo** na lista. Esforço médio.
- [x] **Versão em inglês**, para alcançar mais pessoas. Esforço médio.

### Conexão com IA (WebMCP)

O WebMCP permite que um site ofereça ferramentas à IA do navegador. A ideia é a IA abrir um modelo, tocar uma animação, **ver** o resultado e apontar problemas, tudo no próprio site.

- [x] **Relatório para IA.** Um botão que copia tudo sobre o modelo em texto: ossos, animações, medidas, materiais e problemas encontrados. Esforço baixo.
  - Funciona com **qualquer IA**, porque basta colar na conversa. É o melhor ponto de partida.
- [x] **Comandos estáveis e documentados na página.** Esforço baixo.
  - Ficam em `window.VI3DW` e estão descritos em [docs/comandos.md](docs/comandos.md).
- [x] **WebMCP no site.** Esforço médio.
  - Ferramentas: listar modelos, animações e ossos, tocar, ir para um instante, girar a câmera, capturar imagem, rodar a verificação e exportar.
  - Está pronto e só liga onde o navegador oferecer. Em outubro de 2026 [nenhum oferecia a todos os usuários](https://www.mcpbundles.com/guides/webmcp-browser-support), então foi testado com uma simulação da proposta, e não com uma IA de verdade.

**Dá para funcionar com qualquer IA?** Com o relatório em texto, sim. O WebMCP só serve para IAs que trabalham dentro de um navegador compatível.

**Segurança:**

- A IA só vê os modelos que você abriu na página.
- Nenhuma ferramenta salva arquivos no computador nem lê arquivos que não estejam abertos.
- Nomes e textos dentro dos modelos são tratados como dados, nunca como ordens para a IA.

## Profissionalizar o GitHub

O repositório tem código organizado e publicação automática, mas faltava quase tudo o que alguém procura para confiar em um projeto. O GitHub mede isso em uma [lista de itens recomendados](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/about-community-profiles-for-public-repositories), e o VI3DW tinha 14% antes da versão 1.0.0.

### Primeira impressão

- [x] **Preencher a descrição, o link do site e os tópicos.** É o que aparece nas buscas e no topo da página. Esforço baixo. Textos usados:
  - Descrição: `Visualizador 3D online para modelos e animações de jogos. Abre bbmodel, GeckoLib, blend, glTF, FBX, IQM e outros direto no navegador, sem enviar arquivos.`
  - Site: `https://joaopmoreno.github.io/VI3DW/`
  - Tópicos: `threejs` `webgl` `3d-viewer` `model-viewer` `animation` `skeletal-animation` `gamedev` `gltf` `fbx` `blockbench` `bbmodel` `geckolib` `minecraft` `javascript`
- [x] **Refazer o README para convencer em 10 segundos.** Esforço médio. Ordem sugerida:
  1. Nome, uma frase e um GIF do visualizador em uso.
  2. Botão grande "Abrir o visualizador".
  3. Três ou quatro capturas: ossos, pesos, verificação e linha do tempo.
  4. Tabela de formatos, dizendo o que cada um traz: malha, textura, ossos e animação.
  5. Privacidade: os arquivos não saem do navegador.
  6. Limites conhecidos, como rodar o projeto, como contribuir, licença e créditos.
- [x] **Criar a imagem de prévia do repositório**, que aparece ao compartilhar o link. Pode ser a mesma da prévia do site. Esforço baixo.
- [x] **Decidir um nome só.** O repositório se chama VI3DW e o site, "Visualizador 3D". Usar "VI3DW" nos dois, com "Visualizador 3D" como subtítulo. Esforço baixo.
- [x] **Criar um logotipo simples**, usado no site, no ícone da aba e no README. Esforço médio.
- [x] **README em inglês** (`README.en.md`), com link entre as duas versões. Esforço baixo.

### Licença e créditos

- [x] **Adicionar o arquivo `LICENSE`.** Ver o item urgente em [O que corrigir](#urgente).
- [x] **Criar `CREDITOS.md`** com tudo o que veio de terceiros, a versão e a licença de cada um. Esforço baixo.
  - Incluir: three.js (r188), assimpjs (0.0.10), as bibliotecas em `web/vendor/three/addons/libs`, a fonte Archivo, o Blockbench e o modelo RobotExpressive, de Tomás Laulhé, com alterações de Don McCurdy (CC0).
  - Conferir a licença de cada biblioteca de `libs`: algumas não trazem o texto dentro do próprio arquivo.
- [x] **Avisar que o projeto não é oficial.** Uma linha dizendo que o VI3DW não tem ligação com Mojang, Microsoft, Blender, Blockbench ou GeckoLib. Esforço baixo.

### Contribuições e contato

- [x] **Formulários de problema**, em vez de texto livre. Esforço baixo. Três bastam:
  - "Um modelo não abre": formato, programa que gerou, mensagem de erro e, se possível, o arquivo.
  - "Algo está errado no site": navegador, passos e imagem.
  - "Sugestão".
- [x] **`CONTRIBUTING.md`:** como rodar o projeto, como as pastas se dividem, como adicionar um formato novo e como escrever os commits. Esforço baixo.
- [x] **`SECURITY.md`:** como avisar sobre uma falha de segurança em particular. Vale a pena porque o site lê arquivos de desconhecidos. Esforço baixo.
- [x] **Modelo de pull request**, com uma lista curta: o que mudou, como foi testado e imagem. Esforço baixo.
- [x] **`CODE_OF_CONDUCT.md`.** Usar o texto padrão do GitHub quando surgirem os primeiros colaboradores. Esforço baixo.
- [x] **Desligar a Wiki e os Projetos** enquanto estiverem vazios. Abas vazias passam a impressão de abandono. Esforço baixo.

### Qualidade e segurança

- [x] **Testes automáticos a cada envio**, que abram um modelo pequeno de cada formato em um navegador de verdade e confiram triângulos, ossos e animações. Esforço médio.
  - Usar só modelos próprios ou de licença livre. É o item mais importante desta parte: antes, um erro ia direto para o site.
- [x] **Só publicar se os testes passarem.** Esforço baixo, depois dos testes.
- [x] **Atualizar as ações da publicação**, que estão em versões antigas. Esforço baixo.

  | Ação | Antes | Agora |
  | --- | --- | --- |
  | `checkout` | v4 | v7 |
  | `configure-pages` | v5 | v6 |
  | `upload-pages-artifact` | v3 | v5 |
  | `deploy-pages` | v4 | v5 |

- [x] **Tentar de novo quando a publicação falhar.** Já aconteceu uma falha por instabilidade do GitHub. Esforço baixo.
- [x] **Ligar o Dependabot** para avisar sobre versões novas das ações. Esforço baixo.
- [x] **Registrar de onde veio cada biblioteca** de `web/vendor` e ter um script que atualize tudo. Esforço médio.
- [x] **Remover leitores que o site não usa** de `web/vendor`. Esforço baixo.
- [x] **Proteger a `main`:** impedir apagar ou reescrever o histórico. Exigir pull request só quando houver mais gente. Esforço baixo.
- [ ] **Proteger a conta:** verificação em duas etapas, e-mail privado e bloqueio de envios que revelem o e-mail. Só a própria pessoa pode fazer. Esforço baixo.

### Versões

- [x] **Numerar as versões** (`v1.0.0`, `v1.1.0`, `v1.1.1`): o primeiro número para mudanças grandes, o segundo para recursos novos e o terceiro para correções. Esforço baixo.
- [x] **Publicar cada versão em Releases**, com um resumo do que mudou e um GIF. Esforço baixo.
- [x] **`CHANGELOG.md`** com o histórico, escrito para quem usa e não para quem programa. Esforço baixo.
- [x] **Mostrar a versão no site**, para a pessoa informar ao relatar um problema. Esforço baixo.
- [ ] **Transformar esta lista em Issues**, agrupadas por marco (`v1.0`, `v1.1`), e deixar aqui só a visão geral. Esforço médio.

### Tornar oficial

- [x] **Página "Sobre" no site:** o que é, quem fez, privacidade, licença, créditos e link para relatar problemas. Esforço baixo.
- [ ] **Aparecer no Google:** a descrição e o mapa do site já existem. Falta cadastrar o site no Google Search Console, com a conta de quem mantém o projeto. Esforço baixo.
- [x] **Páginas que as buscas entendam:** uma por formato, em português e inglês, com passo a passo, limites e um exemplo que abre no visualizador. Esforço médio.
- [ ] **Domínio próprio**, como `vi3dw.com`. O GitHub Pages aceita, mas o domínio tem custo anual. Verificar antes se está livre. Esforço baixo.
- [ ] **Divulgar onde o público está,** depois da v1.0: comunidades de Blockbench, GeckoLib e criação de mods. Respeitar as regras de cada uma. Esforço baixo.

**O que não vale a pena agora:** criar uma organização no GitHub, encher o README de selos ou abrir um servidor no Discord. Sem colaboradores, isso só dá manutenção.

## O que deixar de fora por enquanto

- **Rig automático como o do Mixamo:** é complexo e precisaria de um servidor.
- **Edição completa de modelos:** Blender e Blockbench já fazem isso melhor.
- **Contas e galeria pública:** exigem servidor, custos e moderação. O GitHub Pages não atende.

## Próximos passos

1. Conferir em um iPhone e em um Android de verdade.
2. Cadastrar no Google Search Console e divulgar nas comunidades.
4. Decidir o que entra na 1.1 a partir dos problemas e ideias que chegarem pelas Issues.
