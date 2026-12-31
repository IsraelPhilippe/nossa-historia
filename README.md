# Nossa História ❤️

Site romântico interativo feito em **HTML5, CSS3, JavaScript puro e JSON** — extremamente leve, 100% editável no seu computador (`localhost`), com fotos e música locais, pronto para subir completo ao **GitHub Pages** sem precisar importar nada separado.

---

## Estrutura do projeto

```text
├── index.html             # Experiência principal (mobile-first)
├── qrcode.html            # Gerador offline de QR Code + cartão pronto para o buquê
├── abrir-local.bat        # Duplo clique para rodar em http://localhost:8000
├── data/
│   └── historia.json      # ÚNICO arquivo para editar todos os textos, datas e fotos
├── assets/
│   ├── fotos/             # Coloque aqui suas fotos (.webp, .jpg ou .png)
│   └── musica/            # Opcional: coloque aqui sua música local (nossa-musica.mp3)
├── css/
│   ├── style.css          # Visual vinho, creme, rosa queimado e tipografia manuscrita
│   └── qrcode.css         # Estilo do cartão imprimível do buquê
└── js/
    ├── app.js             # Interatividade (envelope, capítulos, contador, polaroids, potinho, carta)
    ├── qrcode-lib.js      # Gerador de QR Code offline em JS puro
    └── qrcode-page.js     # Controles de exportação PNG/SVG e impressão
```

---

## 1. Como montar e testar no `localhost`

1. Dê um duplo clique em **`abrir-local.bat`** (ou rode `python -m http.server 8000` na pasta).
2. Abra **`http://localhost:8000`** no navegador (dica: aperte `F12` → modo celular para ver exatamente como sua esposa verá ao ler o QR Code).
3. Para colocar suas **fotos locais**:
   - Copie suas fotos (de preferência em `.webp` para carregar instantaneamente no 4G — você pode converter de graça em [squoosh.app](https://squoosh.app)) para dentro da pasta **`assets/fotos/`**.
   - Abra **`data/historia.json`** e atualize os caminhos das fotos (ex.: `"assets/fotos/cap-01.webp"`), as datas, os 8 capítulos, as 6 Polaroids, os bilhetes do potinho e a carta final.
4. Para colocar a **música de fundo local** (opcional):
   - Salve um arquivo MP3 leve em **`assets/musica/nossa-musica.mp3`** (ou ajuste o nome em `data/historia.json`).
   - Quando ela tocar em **"Abrir nosso presente ❤️"**, a música começa automaticamente!

---

## 2. Como subir tudo pronto para o GitHub Pages

Como todas as fotos e caminhos são relativos (`assets/fotos/...`), basta subir esta pasta pronta — **você não precisa importar fotos no GitHub separadamente**:

1. Crie um repositório no [GitHub](https://github.com/new) (ex.: `nossa-historia`).
2. Na pasta do projeto, conecte e envie seus arquivos já prontos:
   ```powershell
   git add .
   git commit -m "feat: adiciona nossas fotos e história personalizada"
   git remote add origin https://github.com/SEU-USUARIO/nossa-historia.git
   git push -u origin main
   ```
3. No GitHub, abra **Settings → Pages**:
   - Em **Branch**, selecione `main` e pasta `/ (root)`.
   - Clique em **Save**.
4. Em cerca de 1 minuto o site estará online em:
   `https://SEU-USUARIO.github.io/nossa-historia/`

---

## 3. Como gerar o QR Code e imprimir o cartão do buquê

1. Com o servidor local aberto, acesse **`http://localhost:8000/qrcode.html`**.
2. Cole o link publicado do GitHub Pages (ex.: `https://SEU-USUARIO.github.io/nossa-historia/`).
3. Teste apontando a câmera do seu celular para a tela para confirmar que abre direitinho.
4. Clique em **Imprimir Cartão do Buquê** (ou baixe o QR Code em **PNG** / **SVG**).

---

## Nota sobre privacidade

O projeto já inclui `robots.txt` (`Disallow: /`) e `<meta name="robots" content="noindex, nofollow">` para evitar que o site apareça em buscas do Google. Ainda assim, lembre-se de que repositórios gratuitos do GitHub Pages ficam acessíveis para quem tiver o link exato (ou encontrar o repositório). Se desejar, podemos adicionar futuramente uma proteção simples com senha/data especial antes de exibir as fotos.
