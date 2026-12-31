/* ==========================================================================
   NOSSA HISTÓRIA — Interatividade em JavaScript Puro (ES6+)
   Carrega tudo dinamicamente de data/historia.json
   ========================================================================== */

(function () {
  'use strict';

  const DATA_URL = 'data/historia.json';

  const state = {
    data: null,
    audioReady: false,
    audioPlaying: false,
    jarDeck: [],
    jarTotal: 0,
    jarOpened: [],
    counterTimer: null,
    localUploadEnabled: false,
    uploadSlots: new Map()
  };

  /* ------------------------------------------------------------------------
     UTILITÁRIOS
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function setText(id, value) {
    const el = $(id);
    if (el && typeof value === 'string') {
      el.textContent = value;
    }
  }

  function pad2(num) {
    return String(Math.max(0, Math.floor(num))).padStart(2, '0');
  }

  function syncPhotoOrientation(imgEl, containerEl) {
    if (!imgEl || !containerEl) return;
    const apply = () => {
      if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
        containerEl.classList.toggle('is-portrait', imgEl.naturalHeight > imgEl.naturalWidth * 1.05);
      }
    };
    imgEl.addEventListener('load', apply);
    if (imgEl.complete) apply();
  }

  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* ------------------------------------------------------------------------
     PÉTALAS SUAVES NA TELA INICIAL E CORAÇÕES FLUTUANTES
     ------------------------------------------------------------------------ */
  function createIntroPetals() {
    const container = $('introPetals');
    if (!container) return;

    const count = 16;
    for (let i = 0; i < count; i++) {
      const petal = document.createElement('span');
      petal.className = 'petal';
      const size = 8 + Math.random() * 14;
      petal.style.width = `${size}px`;
      petal.style.height = `${size * 1.25}px`;
      petal.style.left = `${Math.random() * 100}%`;
      petal.style.animationDuration = `${8 + Math.random() * 9}s`;
      petal.style.animationDelay = `${Math.random() * 6}s`;
      container.appendChild(petal);
    }
  }

  function launchHeartsBurst(amount = 14) {
    const layer = $('heartsBurstLayer');
    if (!layer) return;

    const symbols = ['♥', '♡', '❤'];
    const colors = ['#631D30', '#C88A8E', '#B36971', '#C49A6C'];

    for (let i = 0; i < amount; i++) {
      const heart = document.createElement('span');
      heart.className = 'burst-heart';
      heart.textContent = symbols[i % symbols.length];
      heart.style.left = `${8 + Math.random() * 84}%`;
      heart.style.fontSize = `${14 + Math.random() * 16}px`;
      heart.style.color = colors[i % colors.length];
      heart.style.animationDuration = `${2.2 + Math.random() * 1.8}s`;
      heart.style.animationDelay = `${Math.random() * 0.45}s`;
      layer.appendChild(heart);

      setTimeout(() => heart.remove(), 4500);
    }
  }

  /* ------------------------------------------------------------------------
     MÚSICA LOCAL OPCIONAL (assets/musica/)
     ------------------------------------------------------------------------ */
  function setupAudio(musica) {
    if (!musica || !musica.arquivo) return;

    const audio = $('bgAudio');
    const player = $('musicPlayer');
    const toggleBtn = $('musicToggle');
    const disc = $('musicDisc');
    const statusEl = $('musicStatus');

    setText('musicTitle', musica.titulo || 'Nossa Música');
    audio.volume = typeof musica.volume === 'number' ? musica.volume : 0.45;
    audio.src = musica.arquivo;

    audio.addEventListener('canplay', () => {
      state.audioReady = true;
      player.classList.remove('hidden');
    }, { once: true });

    // Se o arquivo MP3 ainda não foi colocado na pasta, mantém tudo limpo e silencioso
    audio.addEventListener('error', () => {
      state.audioReady = false;
      player.classList.add('hidden');
    });

    function updateAudioUI(isPlaying) {
      state.audioPlaying = isPlaying;
      disc.classList.toggle('playing', isPlaying);
      statusEl.textContent = isPlaying ? 'Tocando agora' : 'Pausada';
      toggleBtn.setAttribute('aria-pressed', String(isPlaying));
    }

    toggleBtn.addEventListener('click', () => {
      if (!state.audioReady) return;
      if (audio.paused) {
        audio.play().then(() => updateAudioUI(true)).catch(() => {});
      } else {
        audio.pause();
        updateAudioUI(false);
      }
    });

    state.tryStartAudio = () => {
      if (!audio.src) return;
      audio.play().then(() => {
        state.audioReady = true;
        player.classList.remove('hidden');
        updateAudioUI(true);
      }).catch(() => {
        // Silencioso caso ainda não exista MP3 ou navegador bloqueie
      });
    };
  }

  /* ------------------------------------------------------------------------
     1. TELA INICIAL — ABERTURA DO ENVELOPE
     ------------------------------------------------------------------------ */
  function setupIntro() {
    const overlay = $('introOverlay');
    const stage = $('envelopeStage');
    const btn = $('btnAbrirPresente');
    const storyMain = $('storyMain');
    let opened = false;

    function openGift() {
      if (opened) return;
      opened = true;

      stage.classList.add('opening');
      if (typeof state.tryStartAudio === 'function') {
        state.tryStartAudio();
      }

      setTimeout(() => {
        overlay.classList.add('closing');
        document.body.classList.remove('intro-active');
        storyMain.classList.add('visible');
        storyMain.setAttribute('aria-hidden', 'false');
        launchHeartsBurst(12);
      }, 680);

      setTimeout(() => {
        overlay.style.display = 'none';
      }, 1650);
    }

    btn.addEventListener('click', openGift);
    stage.addEventListener('click', openGift);
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openGift();
      }
    });
  }

  /* ------------------------------------------------------------------------
     MODO UPLOAD LOCAL DE FOTOS (otimiza em WebP e salva em assets/fotos/)
     ------------------------------------------------------------------------ */
  let sharedFileInput = null;
  let activeUploadTarget = null;
  let uploadToastEl = null;
  let uploadPillEl = null;
  let toastTimer = null;

  function showUploadToast(message) {
    if (!uploadToastEl) {
      uploadToastEl = document.createElement('div');
      uploadToastEl.className = 'upload-toast';
      uploadToastEl.setAttribute('role', 'status');
      document.body.appendChild(uploadToastEl);
    }
    uploadToastEl.textContent = message;
    uploadToastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      uploadToastEl.classList.remove('show');
    }, 3200);
  }

  function updateUploadCounterPill() {
    if (!state.localUploadEnabled) return;
    if (!uploadPillEl) {
      uploadPillEl = document.createElement('div');
      uploadPillEl.className = 'upload-status-pill';
      document.body.appendChild(uploadPillEl);
    }
    let done = 0;
    const total = state.uploadSlots.size;
    state.uploadSlots.forEach((info) => {
      if (info.isUploaded) done++;
    });
    uploadPillEl.textContent = `📷 Fotos carregadas: ${done} de ${total}`;
  }

  function compressImageToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
        img.onload = () => {
          const MAX_SIDE = 1400;
          let { width, height } = img;
          if (width > MAX_SIDE || height > MAX_SIDE) {
            if (width >= height) {
              height = Math.round((height * MAX_SIDE) / width);
              width = MAX_SIDE;
            } else {
              width = Math.round((width * MAX_SIDE) / height);
              height = MAX_SIDE;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          let dataUrl = canvas.toDataURL('image/webp', 0.86);
          let ext = 'webp';
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.88);
            ext = 'jpg';
          }
          resolve({ dataUrl, ext });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function ensureSharedFileInput() {
    if (sharedFileInput) return sharedFileInput;
    sharedFileInput = document.createElement('input');
    sharedFileInput.type = 'file';
    sharedFileInput.accept = 'image/*';
    sharedFileInput.className = 'hidden';
    document.body.appendChild(sharedFileInput);

    sharedFileInput.addEventListener('change', async () => {
      const file = sharedFileInput.files && sharedFileInput.files[0];
      const target = activeUploadTarget;
      sharedFileInput.value = '';
      if (!file || !target) return;

      const { slotId, imgEl, btnEl } = target;
      const prevLabel = btnEl.textContent;
      btnEl.classList.add('loading');
      btnEl.textContent = 'Salvando...';

      try {
        const { dataUrl, ext } = await compressImageToDataUrl(file);
        const res = await fetch('/api/upload-foto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slotId, ext, dataBase64: dataUrl })
        });
        const result = await res.json();
        if (!res.ok || !result.ok) {
          throw new Error(result.error || 'Erro ao salvar foto.');
        }

        imgEl.src = `${result.path}?v=${Date.now()}`;
        btnEl.classList.add('uploaded');
        btnEl.textContent = '📷 Trocar foto';
        state.uploadSlots.set(slotId, { isUploaded: true });
        updateUploadCounterPill();

        const kb = Math.max(1, Math.round((result.bytes || 0) / 1024));
        showUploadToast(`Foto salva em ${result.path} (${kb} KB) ✓`);
      } catch (err) {
        console.error(err);
        btnEl.textContent = prevLabel;
        showUploadToast(err.message || 'Não foi possível salvar a foto.');
      } finally {
        btnEl.classList.remove('loading');
      }
    });

    return sharedFileInput;
  }

  function attachUploadButton(containerEl, imgEl, slotId, currentPhotoPath) {
    if (!state.localUploadEnabled || !containerEl || !imgEl) return;

    const isAlreadyUploaded = Boolean(currentPhotoPath && !currentPhotoPath.endsWith('.svg'));
    state.uploadSlots.set(slotId, { isUploaded: isAlreadyUploaded });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `photo-upload-btn${isAlreadyUploaded ? ' uploaded' : ''}`;
    btn.textContent = isAlreadyUploaded ? '📷 Trocar foto' : '📷 Carregar foto';
    btn.setAttribute('aria-label', `Carregar foto para ${slotId}`);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activeUploadTarget = { slotId, imgEl, btnEl: btn };
      ensureSharedFileInput().click();
    });

    containerEl.appendChild(btn);
  }

  async function detectLocalUploadServer() {
    try {
      const res = await fetch('/api/upload-status', { cache: 'no-store' });
      if (!res.ok) return false;
      const json = await res.json();
      return Boolean(json && json.ok);
    } catch (_) {
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     2. RENDERIZAR CAPÍTULOS DA HISTÓRIA (LINHA DO TEMPO)
     ------------------------------------------------------------------------ */
  function renderTimeline(historia) {
    if (!historia) return;
    setText('historiaEtiqueta', historia.etiqueta);
    setText('historiaTitulo', historia.titulo);
    setText('historiaSubtitulo', historia.subtitulo);

    const container = $('timelineContainer');
    container.innerHTML = '';

    (historia.capitulos || []).forEach((cap, index) => {
      const article = document.createElement('article');
      article.className = 'chapter-card reveal';

      const meta = document.createElement('div');
      meta.className = 'chapter-meta';

      const num = document.createElement('span');
      num.className = 'chapter-number';
      num.textContent = cap.numero || '';

      const date = document.createElement('span');
      date.className = 'chapter-date';
      date.textContent = cap.data || '';

      meta.append(num, date);

      const title = document.createElement('h3');
      title.className = 'chapter-title';
      title.textContent = cap.titulo || '';

      article.append(meta, title);

      if (cap.foto) {
        const figure = document.createElement('figure');
        figure.className = 'chapter-photo-wrap';

        const frameInner = document.createElement('div');
        frameInner.className = 'photo-frame-inner';

        const img = document.createElement('img');
        img.className = 'chapter-photo';
        img.src = cap.foto;
        img.alt = cap.titulo || 'Fotografia da nossa história';
        img.loading = 'lazy';
        img.decoding = 'async';

        frameInner.appendChild(img);
        const slotId = `cap-${pad2(index + 1)}`;
        attachUploadButton(frameInner, img, slotId, cap.foto);
        syncPhotoOrientation(img, figure);
        figure.appendChild(frameInner);

        if (cap.legendaFoto) {
          const capEl = document.createElement('figcaption');
          capEl.className = 'chapter-photo-caption';
          capEl.textContent = cap.legendaFoto;
          figure.appendChild(capEl);
        }

        article.appendChild(figure);
      }

      const text = document.createElement('p');
      text.className = 'chapter-text';
      text.textContent = cap.texto || '';

      article.appendChild(text);
      container.appendChild(article);
    });
  }

  /* ------------------------------------------------------------------------
     3. CONTADOR DE TEMPO JUNTOS (PRECISÃO DE CALENDÁRIO REAL)
     ------------------------------------------------------------------------ */
  function calcularTempoExato(inicio, agora) {
    if (agora <= inicio) {
      return { anos: 0, meses: 0, dias: 0, horas: 0, minutos: 0, segundos: 0 };
    }

    let anos = agora.getFullYear() - inicio.getFullYear();
    let meses = agora.getMonth() - inicio.getMonth();
    let dias = agora.getDate() - inicio.getDate();
    let horas = agora.getHours() - inicio.getHours();
    let minutos = agora.getMinutes() - inicio.getMinutes();
    let segundos = agora.getSeconds() - inicio.getSeconds();

    if (segundos < 0) {
      segundos += 60;
      minutos -= 1;
    }
    if (minutos < 0) {
      minutos += 60;
      horas -= 1;
    }
    if (horas < 0) {
      horas += 24;
      dias -= 1;
    }
    if (dias < 0) {
      // Último dia do mês anterior ao mês atual
      const ultimoDiaMesAnterior = new Date(agora.getFullYear(), agora.getMonth(), 0).getDate();
      dias += ultimoDiaMesAnterior;
      meses -= 1;
    }
    if (meses < 0) {
      meses += 12;
      anos -= 1;
    }

    return {
      anos: Math.max(0, anos),
      meses: Math.max(0, meses),
      dias: Math.max(0, dias),
      horas: Math.max(0, horas),
      minutos: Math.max(0, minutos),
      segundos: Math.max(0, segundos)
    };
  }

  function setupCounter(contador) {
    if (!contador) return;
    setText('contadorEtiqueta', contador.etiqueta);
    setText('contadorTitulo', contador.titulo);
    setText('contadorLegendaData', contador.legendaData);
    setText('contadorFrase', contador.frase);

    const startDate = new Date(contador.dataInicio);
    if (Number.isNaN(startDate.getTime())) return;

    function tick() {
      const t = calcularTempoExato(startDate, new Date());
      setText('cntAnos', pad2(t.anos));
      setText('cntMeses', pad2(t.meses));
      setText('cntDias', pad2(t.dias));
      setText('cntHoras', pad2(t.horas));
      setText('cntMinutos', pad2(t.minutos));
      setText('cntSegundos', pad2(t.segundos));
    }

    tick();
    if (state.counterTimer) clearInterval(state.counterTimer);
    state.counterTimer = setInterval(tick, 1000);
  }

  /* ------------------------------------------------------------------------
     4. GALERIA POLAROID INTERATIVA (FLIP 3D AO TOCAR)
     ------------------------------------------------------------------------ */
  function renderPolaroids(memorias) {
    if (!memorias) return;
    setText('memoriasEtiqueta', memorias.etiqueta);
    setText('memoriasTitulo', memorias.titulo);
    setText('memoriasSubtitulo', memorias.subtitulo);

    const grid = $('polaroidGrid');
    grid.innerHTML = '';

    const tilts = ['-1.6deg', '1.4deg', '-1.1deg', '1.7deg', '-1.4deg', '1.2deg'];

    (memorias.polaroids || []).forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'polaroid-card reveal';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-pressed', 'false');
      card.setAttribute('aria-label', `Foto: ${item.legendaFrente}. Toque para virar e ler o verso.`);

      const inner = document.createElement('div');
      inner.className = 'polaroid-inner';
      inner.style.setProperty('--tilt', tilts[index % tilts.length]);

      // Frente da Polaroid
      const front = document.createElement('div');
      front.className = 'polaroid-face polaroid-front';

      const imgBox = document.createElement('div');
      imgBox.className = 'polaroid-img-box';

      const img = document.createElement('img');
      img.src = item.foto;
      img.alt = item.legendaFrente || 'Nossa memória';
      img.loading = 'lazy';
      img.decoding = 'async';
      imgBox.appendChild(img);
      attachUploadButton(imgBox, img, `polaroid-${pad2(index + 1)}`, item.foto);
      syncPhotoOrientation(img, card);

      const captionArea = document.createElement('div');
      captionArea.className = 'polaroid-caption-area';

      const capFront = document.createElement('p');
      capFront.className = 'polaroid-front-caption';
      capFront.textContent = item.legendaFrente || '';

      const hint = document.createElement('span');
      hint.className = 'polaroid-flip-hint';
      hint.textContent = '↻ toque para ler o verso';

      captionArea.append(capFront, hint);
      front.append(imgBox, captionArea);

      // Verso da Polaroid
      const back = document.createElement('div');
      back.className = 'polaroid-face polaroid-back';

      const backTop = document.createElement('div');
      backTop.className = 'polaroid-back-top';

      const dateSpan = document.createElement('span');
      dateSpan.textContent = item.dataVerso || '';
      const placeSpan = document.createElement('span');
      placeSpan.textContent = item.localVerso || '';
      backTop.append(dateSpan, placeSpan);

      const backNote = document.createElement('p');
      backNote.className = 'polaroid-back-note';
      backNote.textContent = item.mensagemVerso || '';

      const backFooter = document.createElement('div');
      backFooter.className = 'polaroid-back-footer';
      backFooter.textContent = '♥ toque para ver a foto';

      back.append(backTop, backNote, backFooter);
      inner.append(front, back);
      card.appendChild(inner);

      function toggleFlip() {
        const isFlipped = card.classList.toggle('flipped');
        card.setAttribute('aria-pressed', String(isFlipped));
      }

      card.addEventListener('click', toggleFlip);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFlip();
        }
      });

      grid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------------
     5. POTINHO VIRTUAL — MOTIVOS PELOS QUAIS EU TE AMO
     ------------------------------------------------------------------------ */
  function setupJar(potinho) {
    if (!potinho) return;
    setText('potinhoEtiqueta', potinho.etiqueta);
    setText('potinhoTitulo', potinho.titulo);
    setText('potinhoSubtitulo', potinho.subtitulo);
    setText('btnTirarBilhete', potinho.textoBotao || 'Tirar um bilhete ❤️');

    const bilhetes = Array.isArray(potinho.bilhetes) ? potinho.bilhetes : [];
    state.jarTotal = bilhetes.length;
    state.jarDeck = shuffle(bilhetes.map((texto, idx) => ({ idx: idx + 1, texto })));
    state.jarOpened = [];

    const jarBtn = $('jarButton');
    const drawBtn = $('btnTirarBilhete');
    const notePaper = $('notePaper');
    const notePlaceholder = $('notePlaceholder');
    const noteCounter = $('noteCounter');
    const noteText = $('noteText');
    const btnVerAbertos = $('btnVerAbertos');
    const abertosCount = $('abertosCount');
    const drawer = $('openedNotesDrawer');
    const listEl = $('openedNotesList');

    function renderOpenedList() {
      listEl.innerHTML = '';
      state.jarOpened.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item.texto;
        listEl.appendChild(li);
      });
      abertosCount.textContent = String(state.jarOpened.length);
      btnVerAbertos.classList.toggle('hidden', state.jarOpened.length < 2);
    }

    function drawNote() {
      if (state.jarTotal === 0) return;

      // Anima o potinho sacudindo
      jarBtn.classList.remove('shaking');
      void jarBtn.offsetWidth;
      jarBtn.classList.add('shaking');

      if (state.jarDeck.length === 0) {
        // Embaralha novamente após ler todos os bilhetes
        state.jarDeck = shuffle(bilhetes.map((texto, idx) => ({ idx: idx + 1, texto })));
      }

      const next = state.jarDeck.pop();
      const alreadyRecorded = state.jarOpened.some((x) => x.idx === next.idx);
      if (!alreadyRecorded) {
        state.jarOpened.push(next);
      }

      notePlaceholder.classList.add('hidden');
      notePaper.classList.remove('hidden');

      // Reinicia animação do papel abrindo
      notePaper.style.animation = 'none';
      void notePaper.offsetWidth;
      notePaper.style.animation = '';

      const lidos = state.jarOpened.length;
      if (lidos === state.jarTotal && state.jarDeck.length === 0) {
        noteCounter.textContent = `Bilhete ${lidos} de ${state.jarTotal} • Todos lidos ♥`;
        drawBtn.textContent = 'Sortear novamente ❤️';
      } else {
        noteCounter.textContent = `Bilhete ${lidos} de ${state.jarTotal}`;
        drawBtn.textContent = 'Tirar outro bilhete ❤️';
      }

      noteText.textContent = next.texto;
      renderOpenedList();
    }

    jarBtn.addEventListener('click', drawNote);
    drawBtn.addEventListener('click', drawNote);
    btnVerAbertos.addEventListener('click', () => {
      drawer.classList.toggle('hidden');
    });
  }

  /* ------------------------------------------------------------------------
     6. SURPRESA FINAL — CARTA PERSONALIZADA & FOTO ESPECIAL
     ------------------------------------------------------------------------ */
  function setupFinalSurprise(surpresa) {
    if (!surpresa) return;

    setText('surpresaEtiqueta', surpresa.etiqueta);
    setText('surpresaTitulo', surpresa.titulo);
    setText('surpresaSubtitulo', surpresa.subtitulo);
    setText('btnAbrirCartaFinal', surpresa.textoBotaoAbrir || 'Abrir minha carta ❤️');
    setText('cartaData', surpresa.dataCarta);
    setText('cartaSaudacao', surpresa.saudacao);
    setText('cartaDespedida', surpresa.despedida);
    setText('cartaAssinatura', surpresa.assinatura);
    setText('cartaLegendaFoto', surpresa.legendaFoto);
    setText('rodapeTexto', surpresa.rodape);

    const bodyEl = $('cartaParagrafos');
    bodyEl.innerHTML = '';
    (surpresa.paragrafos || []).forEach((pText) => {
      const p = document.createElement('p');
      p.textContent = pText;
      bodyEl.appendChild(p);
    });

    const fotoEl = $('cartaFoto');
    if (fotoEl && surpresa.foto) {
      fotoEl.src = surpresa.foto;
      fotoEl.alt = surpresa.legendaFoto || 'Nossa fotografia especial';
      attachUploadButton(fotoEl.parentElement, fotoEl, 'foto-final', surpresa.foto);
      syncPhotoOrientation(fotoEl, fotoEl.closest('.final-photo-frame'));
    }

    const sealedBox = $('finalSealed');
    const letterWrapper = $('finalLetterWrapper');
    const btnAbrir = $('btnAbrirCartaFinal');

    btnAbrir.addEventListener('click', () => {
      sealedBox.classList.add('hidden');
      letterWrapper.classList.remove('hidden');
      launchHeartsBurst(22);
      setTimeout(() => {
        letterWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    });
  }

  /* ------------------------------------------------------------------------
     SCROLL REVEAL & PROGRESSO DE LEITURA
     ------------------------------------------------------------------------ */
  function setupScrollEffects() {
    const progressFill = $('progressBar');

    function updateProgress() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      progressFill.style.width = `${pct}%`;
    }

    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    const reveals = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('in-view'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -36px 0px' }
    );

    reveals.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     INICIALIZAÇÃO
     ------------------------------------------------------------------------ */
  function applyData(data) {
    state.data = data;

    if (data.casal) {
      document.title = data.casal.tituloPagina || 'Nossa História ❤️';
      setText('casalNomes', data.casal.nomes);
      setText('casalSubtitulo', data.casal.subtituloCapa);
    }

    if (data.telaInicial) {
      setText('introRemetente', data.telaInicial.remetente);
      setText('introMensagemPrincipal', data.telaInicial.mensagemPrincipal);
      setText('introMensagemSecundaria', data.telaInicial.mensagemSecundaria);
      setText('btnAbrirPresente', data.telaInicial.textoBotao);
    }

    setupAudio(data.musica);
    renderTimeline(data.historia);
    setupCounter(data.contador);
    renderPolaroids(data.memorias);
    setupJar(data.potinho);
    setupFinalSurprise(data.surpresaFinal);
    updateUploadCounterPill();
    setupScrollEffects();
  }

  async function init() {
    createIntroPetals();
    setupIntro();

    state.localUploadEnabled = await detectLocalUploadServer();

    try {
      const response = await fetch(DATA_URL, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Erro HTTP ${response.status}`);
      }
      const data = await response.json();
      applyData(data);
    } catch (err) {
      console.error('Não foi possível carregar data/historia.json:', err);
      const warning = $('localWarning');
      if (warning) {
        warning.classList.remove('hidden');
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
