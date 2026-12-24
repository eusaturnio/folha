# Folha: cadernos de desenho

**Abrir o aplicativo: https://eusaturnio.github.io/folha/**

![Biblioteca de cadernos do Folha](icons/capa.jpg)

Cadernos 3D que abrem e folheiam com páginas que se curvam. São 12 instrumentos de desenho, cada um com o próprio traço, além de borracha, esfuminho, tesoura, formas, régua, imagens, papéis e linhas. Cada caderno pode ter um de nove acabamentos de papel, do fosco ao vegetal, com intensidade ajustável. As páginas aceitam camadas com opacidade, grupos e mesclagem. Dá para escrever textos com 22 fontes, nove delas com jeito de caneta, suavizar a escrita à mão e copiar objetos entre páginas, colar textos e imagens de outros aplicativos. A tesoura recorta o objeto selecionado, à mão livre ou em retângulo e faz adesivos com contorno. Guias com ímã mostram o meio da página e de cada folha, e o menu Alinhar iguala tamanhos e espaços. Dá para juntar as pontas de um traço, bloquear objetos, exportar em PNG e PDF e usar sem internet.

Aplicativo web estático: não há servidor nem etapa de compilação. Os cadernos ficam no navegador de quem usa e não é preciso ter conta.

## Google Drive

Quem quiser pode ligar o Folha ao próprio Google Drive, em **Armazenamento e sincronização**, para ter os mesmos cadernos em vários aparelhos. O Folha pede só a permissão `drive.file`, que alcança apenas os arquivos criados por ele. Basta tocar em **Entrar com Google** em cada aparelho, com a mesma conta. O ID de cliente deste site já vem no código (`CLIENT`, em `js/google.js`); ele não é secreto. Para publicar o Folha em outro endereço, troque pelo seu.

Arquitetura, limites e resultados dos testes: [docs/SINCRONIZACAO.md](docs/SINCRONIZACAO.md).

## Publicação

Este repositório é publicado pelo GitHub Pages a partir da branch `main`: cada envio atualiza o site.

### Em outra hospedagem

Envie **o conteúdo desta pasta** para qualquer hospedagem de arquivos estáticos com HTTPS (Netlify, Cloudflare Pages, Vercel, GitHub Pages ou a sua). Os caminhos são relativos, então funciona também em subpasta. Com HTTPS o Folha pode ser instalado como aplicativo e abre sem internet depois da primeira visita.

Nesse caso, troque o endereço em `og:image`, no `index.html`, pelo do seu site.

Ao publicar uma alteração, aumente o número em `const V = 'folha-30'` no `sw.js`: quem já usa recebe o aviso "Há uma versão nova".

## Usar sem hospedar

Abra `index.html` com dois cliques. Tudo funciona, menos a instalação e a sincronização com o Google Drive.

## Arquivos

| Arquivo | Função |
|---|---|
| `js/scene.js` | Cena 3D: cadernos, abertura, leque de folhas, virada com curvatura |
| `js/brushes.js` | Instrumentos. Cada um é registrado com `F.brush.add(id, {...})` |
| `js/render.js` | Composição da página: borracha, recorte, mistura, preenchimento, formas |
| `js/editor.js` | Gestos, seleção, zoom, histórico, salvamento automático |
| `js/theme.js` | Aparência clara, escura ou automática e cor de destaque da capa |
| `js/tray.js` | Barra e painel de instrumentos, propriedades, cores e paletas |
| `js/library.js` | Biblioteca, busca, capas, papéis, exportação |
| `js/web.js`, `sw.js`, `manifest.webmanifest` | Endereços, botão Voltar, instalação, uso sem internet, aviso de duas abas |
| `js/store.js` | IndexedDB, projeto `.json`, PDF |
| `js/mescla.js`, `js/local.js`, `js/cofre.js`, `js/drive.js`, `js/google.js`, `js/sinc.js`, `js/copias.js`, `js/nuvem.js` | Lixeira, versões, backups e sincronização com o Google Drive |
| `google.html`, `js/google-base.js`, `js/google-volta.js` | Página de volta da entrada no Google |
| `js/finish.js` | Estilo de papel: os nove acabamentos |
| `js/smooth.js` | Escrita suave |
| `js/papers.js`, `js/covers.js` | Papéis e estampas de capa |
| `js/demo.js` | Cadernos de exemplo do primeiro acesso |
| `vendor/` | Three.js 0.159 (MIT) e fonte Schibsted Grotesk e Inter (OFL), locais. Licenças em `vendor/LICENCAS.txt` |

## Criar um instrumento novo

Registre-o em `brushes.js` com `motor: 'tinta'` (vetorial) ou `motor: 'campo'` (simulação por pixel), `gap`, `stamp` e, no segundo caso, `shade`. Acrescente o desenho dele em `ART`, no `tray.js`. Os demais instrumentos não são afetados.
