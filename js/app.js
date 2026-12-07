/**
 * Controller quản lý state, form nhập liệu thời gian thực, tùy chỉnh màu/độ dày và validation
 */
(function () {
  'use strict';

  const { render, validateZigzagPoints, DEFAULT_COLORS } = window.FarrarEngine;
  const { downloadSvg, downloadPng, copyPngToClipboard } = window.FarrarExport;

  let nextId = 1;

  function createZigzag(dir, depth, offset) {
    return {
      id: nextId++,
      dir: dir || 'right',
      depth: depth,
      offset: offset !== undefined ? offset : 3,
    };
  }

  // Trạng thái mặc định: Thẳng, có lưới chia, mũi tên sang bên đi ngang
  function getDefaultState() {
    return {
      title: 'Sơ Đồ Farrar',
      rightLateral: 6,
      leftLateral: 5,
      maxOpening: 40,
      overbite: 2,
      openingZigzags: [],
      closingZigzags: [],
      repeatOpeningPath: false,
      showGrid: true,
      showPointLabels: false,
      lateralHorizontal: true,
      arrowWidth: 2.6,
      axisWidth: 2.2,
      colors: {
        rightLateral: DEFAULT_COLORS.rightLateral,
        leftLateral: DEFAULT_COLORS.leftLateral,
        opening: DEFAULT_COLORS.opening,
        closing: DEFAULT_COLORS.closing,
        axis: DEFAULT_COLORS.axis,
      },
    };
  }

  let state = getDefaultState();

  // DOM References
  const dom = {
    svg: document.getElementById('farrarSvg'),
    rightLateral: document.getElementById('rightLateral'),
    leftLateral: document.getElementById('leftLateral'),
    maxOpening: document.getElementById('maxOpening'),
    overbite: document.getElementById('overbite'),
    diagramTitle: document.getElementById('diagramTitle'),
    showGrid: document.getElementById('showGrid'),
    showPointLabels: document.getElementById('showPointLabels'),
    lateralHorizontal: document.getElementById('lateralHorizontal'),
    amplitudeWarning: document.getElementById('amplitudeWarning'),

    colorRight: document.getElementById('colorRight'),
    colorLeft: document.getElementById('colorLeft'),
    colorOpening: document.getElementById('colorOpening'),
    colorClosing: document.getElementById('colorClosing'),
    colorAxis: document.getElementById('colorAxis'),
    arrowWidth: document.getElementById('arrowWidth'),
    arrowWidthVal: document.getElementById('arrowWidthVal'),
    axisWidth: document.getElementById('axisWidth'),
    axisWidthVal: document.getElementById('axisWidthVal'),

    dotRight: document.getElementById('dotRight'),
    dotLeft: document.getElementById('dotLeft'),
    dotAxis: document.getElementById('dotAxis'),
    badgeOpen: document.getElementById('badgeOpen'),
    badgeClose: document.getElementById('badgeClose'),
    swatchRight: document.getElementById('swatchRight'),
    swatchLeft: document.getElementById('swatchLeft'),
    swatchOpen: document.getElementById('swatchOpen'),
    swatchClose: document.getElementById('swatchClose'),
    swatchAxis: document.getElementById('swatchAxis'),

    addOpeningBtn: document.getElementById('addOpeningZigzag'),
    openingList: document.getElementById('openingZigzagList'),
    openingEmpty: document.getElementById('openingEmptyState'),

    addClosingBtn: document.getElementById('addClosingZigzag'),
    closingList: document.getElementById('closingZigzagList'),
    closingEmpty: document.getElementById('closingEmptyState'),
    repeatCheckbox: document.getElementById('repeatOpeningPath'),
    closingWrapper: document.getElementById('closingControlsWrapper'),

    statusIndicator: document.getElementById('statusIndicator'),

    btnReset: document.getElementById('btnReset'),
    btnCopyPng: document.getElementById('btnCopyPng'),
    btnDownloadSvg: document.getElementById('btnDownloadSvg'),
    btnDownloadPng: document.getElementById('btnDownloadPng'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2600);
  }

  function suggestNextDepth(list) {
    const maxOpen = Math.max(10, Number(state.maxOpening) || 40);
    if (list.length === 0) {
      return Math.round(Math.min(12, maxOpen * 0.35));
    }
    const lastDepth = Number(list[list.length - 1].depth) || 0;
    const remaining = maxOpen - lastDepth;
    if (remaining <= 2) {
      return Number(Math.max(1, maxOpen - 1).toFixed(1));
    }
    return Math.round(lastDepth + Math.min(10, remaining * 0.5));
  }

  function syncColorIndicators() {
    const c = state.colors;
    dom.dotRight.style.background = c.rightLateral;
    dom.dotLeft.style.background = c.leftLateral;
    dom.dotAxis.style.background = c.axis;
    dom.badgeOpen.style.background = c.opening;
    dom.badgeClose.style.background = c.closing;

    dom.swatchRight.style.background = c.rightLateral;
    dom.swatchLeft.style.background = c.leftLateral;
    dom.swatchOpen.style.background = c.opening;
    dom.swatchClose.style.background = c.closing;
    dom.swatchAxis.style.background = `repeating-linear-gradient(to right, ${c.axis} 0, ${c.axis} 5px, transparent 5px, transparent 9px)`;
  }

  function syncTopInputsFromState() {
    dom.rightLateral.value = state.rightLateral;
    dom.leftLateral.value = state.leftLateral;
    dom.maxOpening.value = state.maxOpening;
    dom.overbite.value = state.overbite;
    dom.diagramTitle.value = state.title;
    dom.repeatCheckbox.checked = state.repeatOpeningPath;
    dom.showGrid.checked = state.showGrid;
    dom.showPointLabels.checked = state.showPointLabels;
    dom.lateralHorizontal.checked = state.lateralHorizontal;

    dom.colorRight.value = state.colors.rightLateral;
    dom.colorLeft.value = state.colors.leftLateral;
    dom.colorOpening.value = state.colors.opening;
    dom.colorClosing.value = state.colors.closing;
    dom.colorAxis.value = state.colors.axis;

    dom.arrowWidth.value = state.arrowWidth;
    dom.arrowWidthVal.textContent = `${Number(state.arrowWidth).toFixed(1)} px`;
    dom.axisWidth.value = state.axisWidth;
    dom.axisWidthVal.textContent = `${Number(state.axisWidth).toFixed(1)} px`;

    syncColorIndicators();
  }

  /**
   * Render danh sách thẻ điểm Ziczag cho một thì ('opening' | 'closing')
   */
  function renderZigzagCards(phase) {
    const isClosing = phase === 'closing';
    const list = isClosing ? state.closingZigzags : state.openingZigzags;
    const container = isClosing ? dom.closingList : dom.openingList;
    const targetEmpty = isClosing ? dom.closingEmpty : dom.openingEmpty;

    const maxOpen = Math.max(5, Number(state.maxOpening) || 40);
    const errors = validateZigzagPoints(list, maxOpen);

    container.innerHTML = '';
    targetEmpty.hidden = list.length > 0;

    list.forEach((pt, idx) => {
      const ptErrors = errors[idx] || [];
      const card = document.createElement('div');
      card.className = `zigzag-card ${isClosing ? 'phase-close' : 'phase-open'}${ptErrors.length ? ' has-error' : ''}`;
      card.dataset.id = String(pt.id);

      card.innerHTML = `
        <div class="zigzag-card-header">
          <span class="zigzag-card-title">Điểm Ziczag #${idx + 1}</span>
          <button type="button" class="btn-remove" data-action="remove" aria-label="Xóa điểm ziczag #${idx + 1}">✕ Xóa</button>
        </div>
        <div class="zigzag-fields">
          <div class="field">
            <label>Hướng lệch BN</label>
            <select data-field="dir">
              <option value="right" ${pt.dir === 'right' ? 'selected' : ''}>Sang Phải (←)</option>
              <option value="left" ${pt.dir === 'left' ? 'selected' : ''}>Sang Trái (→)</option>
            </select>
          </div>
          <div class="field">
            <label>Biên độ từ O</label>
            <div class="input-unit">
              <input type="number" data-field="depth" min="0.5" max="${maxOpen}" step="0.5" value="${pt.depth}" inputmode="decimal" />
              <span>mm</span>
            </div>
          </div>
          <div class="field">
            <label>Độ lệch ngang</label>
            <div class="input-unit">
              <input type="number" data-field="offset" min="0.5" max="20" step="0.5" value="${pt.offset}" inputmode="decimal" />
              <span>mm</span>
            </div>
          </div>
        </div>
        <div class="zigzag-error" ${ptErrors.length ? '' : 'hidden'}>${ptErrors.join(' ')}</div>
      `;

      card.querySelector('[data-field="dir"]').addEventListener('change', (e) => {
        pt.dir = e.target.value;
        updateDiagramAndValidation();
      });

      card.querySelector('[data-field="depth"]').addEventListener('input', (e) => {
        pt.depth = e.target.value === '' ? '' : Number(e.target.value);
        updateDiagramAndValidation();
      });

      card.querySelector('[data-field="offset"]').addEventListener('input', (e) => {
        pt.offset = e.target.value === '' ? '' : Number(e.target.value);
        updateDiagramAndValidation();
      });

      card.querySelector('[data-action="remove"]').addEventListener('click', () => {
        const idxToRemove = list.findIndex((item) => item.id === pt.id);
        if (idxToRemove !== -1) {
          list.splice(idxToRemove, 1);
          renderZigzagCards(phase);
          updateDiagramAndValidation();
        }
      });

      container.appendChild(card);
    });
  }

  function updateCardValidationUI(phase, errors) {
    const container = phase === 'closing' ? dom.closingList : dom.openingList;
    const cards = container.querySelectorAll('.zigzag-card');
    cards.forEach((card, idx) => {
      const msgs = errors[idx] || [];
      const errBox = card.querySelector('.zigzag-error');
      if (msgs.length > 0) {
        card.classList.add('has-error');
        errBox.textContent = msgs.join(' ');
        errBox.hidden = false;
      } else {
        card.classList.remove('has-error');
        errBox.textContent = '';
        errBox.hidden = true;
      }
    });
  }

  function updateClosingLockUI() {
    const locked = state.repeatOpeningPath;
    dom.addClosingBtn.disabled = locked;
    dom.closingWrapper.classList.toggle('is-disabled', locked);
  }

  function updateDiagramAndValidation() {
    const maxOpen = Number(state.maxOpening);
    const rightLat = Number(state.rightLateral);
    const leftLat = Number(state.leftLateral);

    const ampWarnings = [];
    if (!Number.isFinite(maxOpen) || maxOpen < 5) {
      ampWarnings.push('Biên độ há miệng tối đa nên ≥ 5 mm.');
    }
    if (!Number.isFinite(rightLat) || rightLat < 0) {
      ampWarnings.push('Đưa hàm sang Phải không được âm.');
    }
    if (!Number.isFinite(leftLat) || leftLat < 0) {
      ampWarnings.push('Đưa hàm sang Trái không được âm.');
    }

    if (ampWarnings.length > 0) {
      dom.amplitudeWarning.textContent = ampWarnings.join(' ');
      dom.amplitudeWarning.hidden = false;
    } else {
      dom.amplitudeWarning.hidden = true;
    }

    const safeMaxOpen = Math.max(5, Number(state.maxOpening) || 40);
    const openingErrors = validateZigzagPoints(state.openingZigzags, safeMaxOpen);
    const closingErrors = state.repeatOpeningPath
      ? []
      : validateZigzagPoints(state.closingZigzags, safeMaxOpen);

    updateCardValidationUI('opening', openingErrors);
    updateCardValidationUI('closing', closingErrors);

    const totalWarnings =
      ampWarnings.length +
      openingErrors.reduce((sum, arr) => sum + arr.length, 0) +
      closingErrors.reduce((sum, arr) => sum + arr.length, 0);

    // Chỉ hiển thị cảnh báo khi có thông số không hợp lệ
    if (totalWarnings > 0) {
      dom.statusIndicator.textContent = `${totalWarnings} thông số không hợp lệ`;
      dom.statusIndicator.hidden = false;
    } else {
      dom.statusIndicator.textContent = '';
      dom.statusIndicator.hidden = true;
    }

    render(dom.svg, state);
  }

  function fullSync() {
    syncTopInputsFromState();
    updateClosingLockUI();
    renderZigzagCards('opening');
    renderZigzagCards('closing');
    updateDiagramAndValidation();
  }

  // Sự kiện nhập liệu chính
  dom.rightLateral.addEventListener('input', (e) => {
    state.rightLateral = Number(e.target.value);
    updateDiagramAndValidation();
  });

  dom.leftLateral.addEventListener('input', (e) => {
    state.leftLateral = Number(e.target.value);
    updateDiagramAndValidation();
  });

  dom.maxOpening.addEventListener('input', (e) => {
    state.maxOpening = Number(e.target.value);
    updateDiagramAndValidation();
  });

  dom.overbite.addEventListener('input', (e) => {
    state.overbite = Number(e.target.value);
    updateDiagramAndValidation();
  });

  dom.diagramTitle.addEventListener('input', (e) => {
    state.title = e.target.value;
    updateDiagramAndValidation();
  });

  dom.showGrid.addEventListener('change', (e) => {
    state.showGrid = e.target.checked;
    updateDiagramAndValidation();
  });

  dom.showPointLabels.addEventListener('change', (e) => {
    state.showPointLabels = e.target.checked;
    updateDiagramAndValidation();
  });

  dom.lateralHorizontal.addEventListener('change', (e) => {
    state.lateralHorizontal = e.target.checked;
    updateDiagramAndValidation();
  });

  // Sự kiện chỉnh màu & độ dày mũi tên
  const colorBindings = [
    ['colorRight', 'rightLateral'],
    ['colorLeft', 'leftLateral'],
    ['colorOpening', 'opening'],
    ['colorClosing', 'closing'],
    ['colorAxis', 'axis'],
  ];
  colorBindings.forEach(([domKey, colorKey]) => {
    dom[domKey].addEventListener('input', (e) => {
      state.colors[colorKey] = e.target.value;
      syncColorIndicators();
      updateDiagramAndValidation();
    });
  });

  dom.arrowWidth.addEventListener('input', (e) => {
    state.arrowWidth = Number(e.target.value);
    dom.arrowWidthVal.textContent = `${state.arrowWidth.toFixed(1)} px`;
    updateDiagramAndValidation();
  });

  dom.axisWidth.addEventListener('input', (e) => {
    state.axisWidth = Number(e.target.value);
    dom.axisWidthVal.textContent = `${state.axisWidth.toFixed(1)} px`;
    updateDiagramAndValidation();
  });

  // Thêm điểm Ziczag Thì Há
  dom.addOpeningBtn.addEventListener('click', () => {
    const depth = suggestNextDepth(state.openingZigzags);
    const prevDir =
      state.openingZigzags.length > 0
        ? state.openingZigzags[state.openingZigzags.length - 1].dir
        : 'left';
    const nextDir = prevDir === 'right' ? 'left' : 'right';
    state.openingZigzags.push(createZigzag(nextDir, depth, 3));
    renderZigzagCards('opening');
    updateDiagramAndValidation();
  });

  // Thêm điểm Ziczag Thì Ngậm
  dom.addClosingBtn.addEventListener('click', () => {
    if (state.repeatOpeningPath) return;
    const depth = suggestNextDepth(state.closingZigzags);
    const prevDir =
      state.closingZigzags.length > 0
        ? state.closingZigzags[state.closingZigzags.length - 1].dir
        : 'right';
    const nextDir = prevDir === 'right' ? 'left' : 'right';
    state.closingZigzags.push(createZigzag(nextDir, depth, 3));
    renderZigzagCards('closing');
    updateDiagramAndValidation();
  });

  // Checkbox lặp lại đường đi của Thì Há
  dom.repeatCheckbox.addEventListener('change', (e) => {
    state.repeatOpeningPath = e.target.checked;
    updateClosingLockUI();
    updateDiagramAndValidation();
  });

  // Toolbar actions
  dom.btnReset.addEventListener('click', () => {
    state = getDefaultState();
    fullSync();
    showToast('Đã đặt lại về mặc định.');
  });

  dom.btnDownloadSvg.addEventListener('click', () => {
    downloadSvg(dom.svg);
    showToast('Đã tải xuống file vector SVG.');
  });

  dom.btnDownloadPng.addEventListener('click', async () => {
    try {
      await downloadPng(dom.svg);
      showToast('Đã tải xuống ảnh PNG chất lượng cao.');
    } catch (err) {
      showToast(err.message || 'Lỗi khi tải ảnh PNG.');
    }
  });

  dom.btnCopyPng.addEventListener('click', async () => {
    try {
      await copyPngToClipboard(dom.svg);
      showToast('Đã sao chép ảnh Sơ đồ Farrar vào clipboard.');
    } catch (err) {
      showToast(err.message || 'Không thể sao chép ảnh.');
    }
  });

  // Khởi tạo lần đầu
  fullSync();
})();
