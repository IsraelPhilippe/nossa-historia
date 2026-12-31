/* ==========================================================================
   Lógica da Página Geradora de QR Code & Cartão do Buquê
   ========================================================================== */

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const urlInput = $('urlInput');
  const fraseInput = $('fraseInput');
  const instrucaoInput = $('instrucaoInput');
  const corSelect = $('corSelect');
  const qrError = $('qrError');
  const qrSvgMount = $('qrSvgMount');
  const previewFrase = $('previewFrase');
  const previewInstrucao = $('previewInstrucao');
  const previewAssinatura = $('previewAssinatura');
  const previewUrlBadge = $('previewUrlBadge');
  const exportCanvas = $('exportCanvas');

  let currentQR = null;
  let currentUrl = '';

  function getDefaultUrl() {
    if (window.location.protocol.startsWith('http') && !window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1')) {
      return window.location.href.replace(/qrcode\.html.*$/i, '');
    }
    return 'https://israelphilippe.github.io/nossa-historia/';
  }

  function renderQR() {
    const rawUrl = (urlInput.value || '').trim();
    const darkColor = corSelect.value || '#3B101C';

    previewFrase.textContent = fraseInput.value || '';
    previewInstrucao.textContent = instrucaoInput.value || '';

    if (!rawUrl) {
      qrError.textContent = 'Digite o endereço do site para gerar o QR Code.';
      qrError.classList.remove('hidden');
      return;
    }

    try {
      const qr = window.SimpleQR.generate(rawUrl);
      currentQR = qr;
      currentUrl = rawUrl;

      qrSvgMount.innerHTML = window.SimpleQR.toSVG(qr, {
        margin: 3,
        darkColor,
        lightColor: '#FFFFFF',
        pixelSize: 8
      });

      previewUrlBadge.textContent = `Destino do QR Code: ${rawUrl}`;
      qrError.classList.add('hidden');
    } catch (err) {
      qrError.textContent = err.message || 'Não foi possível gerar o QR Code.';
      qrError.classList.remove('hidden');
    }
  }

  function downloadPNG() {
    if (!currentQR) return;
    const darkColor = corSelect.value || '#3B101C';
    window.SimpleQR.drawToCanvas(exportCanvas, currentQR, {
      margin: 4,
      darkColor,
      lightColor: '#FFFFFF',
      sizePx: 1024
    });

    const link = document.createElement('a');
    link.download = 'qrcode-nossa-historia.png';
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  }

  function downloadSVG() {
    if (!currentQR) return;
    const darkColor = corSelect.value || '#3B101C';
    const svgText = window.SimpleQR.toSVG(currentQR, {
      margin: 4,
      darkColor,
      lightColor: '#FFFFFF',
      pixelSize: 12
    });
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.download = 'qrcode-nossa-historia.svg';
    link.href = url;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadCardDefaults() {
    try {
      const res = await fetch('data/historia.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.cartaoBuque) {
        if (data.cartaoBuque.frasePrincipal) fraseInput.value = data.cartaoBuque.frasePrincipal;
        if (data.cartaoBuque.fraseInstrucao) instrucaoInput.value = data.cartaoBuque.fraseInstrucao;
        if (data.cartaoBuque.assinaturaCurta) previewAssinatura.textContent = data.cartaoBuque.assinaturaCurta;
      }
    } catch (_) {
      // Usa textos padrão do HTML
    }
  }

  async function init() {
    urlInput.value = getDefaultUrl();
    await loadCardDefaults();
    renderQR();

    urlInput.addEventListener('input', renderQR);
    fraseInput.addEventListener('input', renderQR);
    instrucaoInput.addEventListener('input', renderQR);
    corSelect.addEventListener('change', renderQR);

    $('btnBaixarPng').addEventListener('click', downloadPNG);
    $('btnBaixarSvg').addEventListener('click', downloadSVG);
    $('btnImprimir').addEventListener('click', () => window.print());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
