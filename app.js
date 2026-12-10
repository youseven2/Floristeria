(() => {
  const fontSelect = document.getElementById('font-select');
  const fontSizeInput = document.getElementById('font-size');
  const btnSizeDown = document.getElementById('btn-size-down');
  const btnSizeUp = document.getElementById('btn-size-up');
  const btnBold = document.getElementById('btn-bold');
  const btnItalic = document.getElementById('btn-italic');
  const textColorInput = document.getElementById('text-color');
  const swatches = Array.from(document.querySelectorAll('.swatch'));
  const modeRadios = Array.from(document.querySelectorAll('input[name="card-mode"]'));
  const alignSelect = document.getElementById('align-select');
  const pageSizeSelect = document.getElementById('page-size-select');
  const messageInput = document.getElementById('message-input');
  const btnPaste = document.getElementById('btn-paste');
  const btnClear = document.getElementById('btn-clear');
  const btnSavePdf = document.getElementById('btn-save-pdf');
  const btnSharePdf = document.getElementById('btn-share-pdf');
  const shareModal = document.getElementById('share-modal');
  const btnModalShare = document.getElementById('btn-modal-share');
  const btnModalPrint = document.getElementById('btn-modal-print');
  const btnModalCancel = document.getElementById('btn-modal-cancel');
  const btnToggleDriver = document.getElementById('btn-toggle-driver');
  const driverPanel = document.getElementById('driver-panel');
  const driverInput = document.getElementById('driver-input');
  const btnPasteDriver = document.getElementById('btn-paste-driver');
  const btnClearDriver = document.getElementById('btn-clear-driver');
  const statusBanner = document.getElementById('status-banner');
  const previewSheet = document.getElementById('preview-sheet');
  const previewPageLabel = document.getElementById('preview-page-label');
  const sheetViewport = document.querySelector('.sheet-viewport');
  const printArea = document.getElementById('print-area');

  // Estilo dinámico @page para tamaño A4 o Carta
  const dynamicPageStyle = document.createElement('style');
  dynamicPageStyle.id = 'dynamic-page-style';
  document.head.appendChild(dynamicPageStyle);

  // Elemento oculto de medición exacta (5cm x 5cm)
  const measureHost = document.createElement('div');
  measureHost.style.position = 'fixed';
  measureHost.style.left = '-9999px';
  measureHost.style.top = '0';
  measureHost.style.visibility = 'hidden';
  measureHost.style.pointerEvents = 'none';
  document.body.appendChild(measureHost);

  const state = {
    fontFamily: fontSelect.value,
    fontSize: parseFloat(fontSizeInput.value) || 10,
    bold: false,
    italic: false,
    color: textColorInput.value,
    mode: 'single', // 'single' | 'double'
    align: 'justify',
    pageSize: pageSizeSelect.value || 'letter',
    driverOpen: false,
  };

  // Aplicar fuente a cada opción del selector
  Array.from(fontSelect.options).forEach((opt) => {
    opt.style.fontFamily = opt.value;
  });

  function updatePageRule() {
    const sizeRule = state.pageSize === 'letter' ? 'letter portrait' : 'A4 portrait';
    dynamicPageStyle.textContent = `@media print { @page { size: ${sizeRule}; margin: 0; } }`;
    previewSheet.classList.toggle('page-a4', state.pageSize === 'A4');
    previewSheet.classList.toggle('page-letter', state.pageSize === 'letter');
    previewPageLabel.textContent = state.pageSize === 'letter' ? 'Carta' : 'A4';
  }

  function applyTextStyles(el) {
    el.style.fontFamily = state.fontFamily;
    el.style.fontSize = `${state.fontSize}pt`;
    el.style.fontWeight = state.bold ? '700' : '400';
    el.style.fontStyle = state.italic ? 'italic' : 'normal';
    el.style.color = state.color;
    el.style.textAlign = state.align;
  }

  function createMeasureBox() {
    measureHost.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'card-box';
    const content = document.createElement('div');
    content.className = 'card-content';
    applyTextStyles(content);
    box.appendChild(content);
    measureHost.appendChild(box);
    return content;
  }

  function fitsInBox(contentEl, text) {
    contentEl.textContent = text;
    return contentEl.scrollHeight <= contentEl.clientHeight + 1;
  }

  /**
   * Divide el texto en dos partes si está en modo doble y no cabe en un solo cuadro.
   * Busca el corte máximo respetando límites de palabras.
   */
  function splitTextForCards(fullText) {
    const measureEl = createMeasureBox();

    if (state.mode === 'single') {
      const fits = fitsInBox(measureEl, fullText);
      return {
        parts: [fullText],
        overflowSingle: !fits,
        overflowDouble: false,
      };
    }

    // Modo 2 cuadros (arriba y abajo)
    if (fitsInBox(measureEl, fullText)) {
      return {
        parts: [fullText, ''],
        overflowSingle: false,
        overflowDouble: false,
      };
    }

    // Tokenizar conservando espacios y saltos de línea para no cortar palabras
    const tokens = fullText.match(/(\S+|\s+)/g) || [fullText];
    let low = 0;
    let high = tokens.length;
    let best = 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = tokens.slice(0, mid).join('').trimEnd();
      if (fitsInBox(measureEl, candidate)) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    // Si ni siquiera 1 token cabe, cortar por caracteres
    let topText = '';
    let bottomText = '';
    if (best === 0 && fullText.length > 0) {
      let cLow = 1;
      let cHigh = fullText.length;
      let cBest = 1;
      while (cLow <= cHigh) {
        const cMid = Math.floor((cLow + cHigh) / 2);
        if (fitsInBox(measureEl, fullText.slice(0, cMid))) {
          cBest = cMid;
          cLow = cMid + 1;
        } else {
          cHigh = cMid - 1;
        }
      }
      topText = fullText.slice(0, cBest);
      bottomText = fullText.slice(cBest).trimStart();
    } else {
      topText = tokens.slice(0, best).join('').trimEnd();
      bottomText = tokens.slice(best).join('').replace(/^\s+/, '');
    }

    const bottomFits = fitsInBox(measureEl, bottomText);

    return {
      parts: [topText, bottomText],
      overflowSingle: false,
      overflowDouble: !bottomFits,
    };
  }

  function buildCardsContainer(parts, includeTags) {
    const container = document.createElement('div');
    container.className = 'cards-container';

    parts.forEach((partText, idx) => {
      const box = document.createElement('div');
      box.className = 'card-box';

      const content = document.createElement('div');
      content.className = 'card-content';
      applyTextStyles(content);
      content.textContent = partText;
      box.appendChild(content);

      if (includeTags) {
        const tag = document.createElement('span');
        tag.className = 'card-tag';
        tag.textContent =
          parts.length === 1
            ? '7 × 10 cm'
            : idx === 0
              ? 'Arriba · 7 × 10 cm'
              : 'Abajo · 7 × 10 cm';
        box.appendChild(tag);
      }

      container.appendChild(box);
    });

    return container;
  }

  function buildDriverSlip(driverText) {
    const slip = document.createElement('div');
    slip.className = 'driver-slip';

    const title = document.createElement('div');
    title.className = 'driver-slip-title';
    title.textContent = 'Datos para Motorizado';

    const body = document.createElement('div');
    body.className = 'driver-slip-body';
    body.textContent = driverText;

    slip.appendChild(title);
    slip.appendChild(body);
    return slip;
  }

  function updatePreviewScale() {
    // Ajustar la escala de la hoja para que quepa cómodamente en el panel derecho
    const availableW = Math.max(sheetViewport.clientWidth - 48, 220);
    const sheetW = previewSheet.offsetWidth || 794;
    const scale = Math.min(0.65, availableW / sheetW);
    previewSheet.style.transform = `scale(${scale})`;
    const scaledH = (previewSheet.offsetHeight || 1123) * scale;
    previewSheet.style.marginBottom = `-${Math.max(0, (previewSheet.offsetHeight || 1123) - scaledH)}px`;
  }

  function render() {
    updatePageRule();

    const text = messageInput.value;
    const { parts, overflowSingle, overflowDouble } = splitTextForCards(text);

    // Mostrar avisos si el texto excede el espacio
    if (overflowSingle) {
      statusBanner.hidden = false;
      statusBanner.textContent =
        'El texto es largo para 1 solo cuadro de 7 × 10 cm. Selecciona "2 cuadros: arriba y abajo" o reduce el tamaño de letra.';
    } else if (overflowDouble) {
      statusBanner.hidden = false;
      statusBanner.textContent =
        'El texto supera el espacio de los 2 cuadros de 7 × 10 cm. Reduce un poco el tamaño de letra para que quepa completo.';
    } else {
      statusBanner.hidden = true;
      statusBanner.textContent = '';
    }

    const driverText = state.driverOpen ? driverInput.value.trim() : '';

    // Vista previa en pantalla
    previewSheet.innerHTML = '';
    const previewWrapper = document.createElement('div');
    previewWrapper.className = 'sheet-content';
    previewWrapper.appendChild(buildCardsContainer(parts, true));
    if (driverText) {
      previewWrapper.appendChild(buildDriverSlip(driverText));
    }
    previewSheet.appendChild(previewWrapper);

    // Área de impresión (sin etiquetas)
    printArea.innerHTML = '';
    const printWrapper = document.createElement('div');
    printWrapper.className = 'sheet-content';
    printWrapper.appendChild(buildCardsContainer(parts, false));
    if (driverText) {
      printWrapper.appendChild(buildDriverSlip(driverText));
    }
    printArea.appendChild(printWrapper);

    updatePreviewScale();
  }

  // Eventos de controles
  fontSelect.addEventListener('change', () => {
    state.fontFamily = fontSelect.value;
    render();
  });

  function setFontSize(nextSize) {
    const clamped = Math.min(36, Math.max(5, Math.round(nextSize * 2) / 2));
    state.fontSize = clamped;
    fontSizeInput.value = String(clamped);
    render();
  }

  fontSizeInput.addEventListener('input', () => {
    const val = parseFloat(fontSizeInput.value);
    if (!Number.isNaN(val)) {
      state.fontSize = Math.min(36, Math.max(5, val));
      render();
    }
  });

  btnSizeDown.addEventListener('click', () => setFontSize(state.fontSize - 0.5));
  btnSizeUp.addEventListener('click', () => setFontSize(state.fontSize + 0.5));

  btnBold.addEventListener('click', () => {
    state.bold = !state.bold;
    btnBold.setAttribute('aria-pressed', String(state.bold));
    render();
  });

  btnItalic.addEventListener('click', () => {
    state.italic = !state.italic;
    btnItalic.setAttribute('aria-pressed', String(state.italic));
    render();
  });

  function setColor(hex) {
    state.color = hex;
    textColorInput.value = hex;
    swatches.forEach((sw) => {
      sw.classList.toggle('active', sw.dataset.color.toLowerCase() === hex.toLowerCase());
    });
    render();
  }

  textColorInput.addEventListener('input', () => setColor(textColorInput.value));
  swatches.forEach((sw) => {
    sw.addEventListener('click', () => setColor(sw.dataset.color));
  });

  modeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        state.mode = radio.value;
        render();
      }
    });
  });

  alignSelect.addEventListener('change', () => {
    state.align = alignSelect.value;
    render();
  });

  pageSizeSelect.addEventListener('change', () => {
    state.pageSize = pageSizeSelect.value;
    render();
  });

  messageInput.addEventListener('input', render);

  btnPaste.addEventListener('click', async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        const start = messageInput.selectionStart ?? messageInput.value.length;
        const end = messageInput.selectionEnd ?? messageInput.value.length;
        messageInput.setRangeText(clipText, start, end, 'end');
        messageInput.focus();
        render();
      }
    } catch {
      messageInput.focus();
      statusBanner.hidden = false;
      statusBanner.textContent = 'Usa Ctrl + V dentro del cuadro de texto para pegar tu mensaje.';
    }
  });

  btnClear.addEventListener('click', () => {
    messageInput.value = '';
    messageInput.focus();
    render();
  });

  function isMobileDevice() {
    return (
      window.matchMedia('(max-width: 768px)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    );
  }

  function openShareModal() {
    shareModal.hidden = false;
  }

  function closeShareModal() {
    shareModal.hidden = true;
  }

  async function generatePdfFile() {
    if (typeof window.html2canvas === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('Las librerías de PDF aún están cargando. Intenta de nuevo en un segundo.');
    }

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.zIndex = '-1';

    const sheetClone = document.createElement('div');
    sheetClone.className = `sheet-preview ${state.pageSize === 'letter' ? 'page-letter' : 'page-a4'}`;
    sheetClone.style.boxShadow = 'none';
    sheetClone.innerHTML = printArea.innerHTML;

    host.appendChild(sheetClone);
    document.body.appendChild(host);

    try {
      const canvas = await window.html2canvas(sheetClone, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });

      const isLetter = state.pageSize === 'letter';
      const pdfWidthMm = isLetter ? 215.9 : 210;
      const pdfHeightMm = isLetter ? 279.4 : 297;

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: isLetter ? 'letter' : 'a4',
      });

      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, pdfWidthMm, pdfHeightMm);

      const blob = doc.output('blob');
      return new File([blob], 'tarjeta-floristeria.pdf', { type: 'application/pdf' });
    } finally {
      host.remove();
    }
  }

  async function handleSharePdf(triggerBtn) {
    render();
    const originalText = triggerBtn.textContent;
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Generando PDF...';

    try {
      const pdfFile = await generatePdfFile();

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: 'Tarjeta Floristería (7 × 10 cm)',
          text: 'Tarjeta lista para imprimir en hoja.',
          files: [pdfFile],
        });
      } else if (navigator.share) {
        // Fallback: descargar el PDF y abrir el selector de compartir con texto
        const url = URL.createObjectURL(pdfFile);
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFile.name;
        a.click();
        URL.revokeObjectURL(url);
        await navigator.share({
          title: 'Tarjeta Floristería (7 × 10 cm)',
          text: messageInput.value || 'Tarjeta Floristería',
        });
      } else {
        // En navegadores sin Web Share API, descargar el PDF directamente
        const url = URL.createObjectURL(pdfFile);
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFile.name;
        a.click();
        URL.revokeObjectURL(url);
      }
      closeShareModal();
    } catch (err) {
      if (err && err.name === 'AbortError') {
        closeShareModal();
        return;
      }
      statusBanner.hidden = false;
      statusBanner.textContent =
        err && err.message
          ? err.message
          : 'No se pudo compartir el PDF. Puedes usar "Imprimir / Guardar PDF".';
    } finally {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalText;
    }
  }

  btnSavePdf.addEventListener('click', () => {
    render();
    if (isMobileDevice()) {
      openShareModal();
    } else {
      window.print();
    }
  });

  if (btnSharePdf) {
    btnSharePdf.addEventListener('click', () => handleSharePdf(btnSharePdf));
  }

  btnModalShare.addEventListener('click', () => handleSharePdf(btnModalShare));

  btnModalPrint.addEventListener('click', () => {
    closeShareModal();
    window.print();
  });

  btnModalCancel.addEventListener('click', closeShareModal);

  shareModal.addEventListener('click', (e) => {
    if (e.target === shareModal) {
      closeShareModal();
    }
  });

  // Desplegable de datos para motorizado
  btnToggleDriver.addEventListener('click', () => {
    state.driverOpen = !state.driverOpen;
    driverPanel.hidden = !state.driverOpen;
    btnToggleDriver.setAttribute('aria-expanded', String(state.driverOpen));
    btnToggleDriver.querySelector('span').textContent = state.driverOpen
      ? '− Ocultar datos para motorizado'
      : '+ Datos para motorizado (dirección / contacto)';
    if (state.driverOpen) {
      driverInput.focus();
    }
    render();
  });

  driverInput.addEventListener('input', render);

  btnPasteDriver.addEventListener('click', async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        const start = driverInput.selectionStart ?? driverInput.value.length;
        const end = driverInput.selectionEnd ?? driverInput.value.length;
        driverInput.setRangeText(clipText, start, end, 'end');
        driverInput.focus();
        render();
      }
    } catch {
      driverInput.focus();
      statusBanner.hidden = false;
      statusBanner.textContent = 'Usa Ctrl + V dentro del recuadro de motorizado para pegar los datos.';
    }
  });

  btnClearDriver.addEventListener('click', () => {
    driverInput.value = '';
    driverInput.focus();
    render();
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(updatePreviewScale);
    ro.observe(sheetViewport);
  }
  window.addEventListener('resize', updatePreviewScale);

  // Re-renderizar cuando carguen las fuentes web para que la medición sea exacta
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(render);
  }

  render();
})();
