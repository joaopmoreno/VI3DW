# Segurança

O VI3DW lê arquivos de origem desconhecida, então falhas nos leitores importam: um modelo que execute código na página, por exemplo.

**Não abra uma Issue pública.** Use [Relatar uma vulnerabilidade](https://github.com/joaopmoreno/VI3DW/security/advisories/new), que é visível só para quem mantém o projeto. Conte como repetir o problema e, se puder, anexe o menor arquivo que o provoque.

Só a versão publicada no site recebe correções.

## Como os arquivos são tratados

- Tudo é lido dentro do navegador. O site não envia modelos para nenhum servidor.
- Scripts dentro de um `.blend` nunca são executados.
- Expressões Molang passam por um interpretador próprio, sem `eval`.
- Nomes vindos dos arquivos entram na página como texto, nunca como HTML.
- A cópia que permite reabrir os modelos fica só no seu navegador e pode ser apagada na janela Sobre.
