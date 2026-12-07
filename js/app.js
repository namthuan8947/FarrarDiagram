/**
 * Controller quản lý state, form nhập liệu thời gian thực, validation và preset lâm sàng
 */
(function () {
  'use strict';

  const { render, validateZigzagPoints } = window.FarrarEngine;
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

  // Trạng thái mặc định: Thẳng (không có điểm ziczag ở cả 2 thì)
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
      showGrid: false,
      showPointLabels: false,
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
    amplitudeWarning: document.getElementById('amplitudeWarning'),

    addOpeningBtn: document.getElementById('addOpeningZigzag'),
    openingList: document.getElementById('openingZigzagList'),
    openingEmpty: document.getElementById('openingEmptyState'),

    addClosingBtn: document.getElementById('addClosingZigzag'),
    closingList: document.getElementById('closingZigzagList'),
    closingEmpty: document.getElementById('closingEmptyState'),
    repeatCheckbox: document.getElementById('repeatOpeningPath'),
    closingWrapper: document.getElementById('closingControlsWrapper'),

    scaleIndicator: document.getElementById('scaleIndicator'),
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

  function syncTopInputsFromState() {
    dom.rightLateral.value = state.rightLateral;
    dom.leftLateral.value = state.leftLateral;
    dom.maxOpening.value = state.maxOpening;
    dom.overbite.value = state.overbite;
    dom.diagramTitle.value = state.title;
    dom.repeatCheckbox.checked = state.repeatOpeningPath;
    dom.showGrid.checked = state.showGrid;
    dom.showPointLabels.checked = state.showPointLabels;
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
              <input type="number" data-field="depth" min="0.5" max="${maxOpen}" step="0.5" value="${pt.depth}" />
              <span>mm</span>
            </div>
          </div>
          <div class="field">
            <label>Độ lệch ngang</label>
            <div class="input-unit">
              <input type="number" data-field="offset" min="0.5" max="20" step="0.5" value="${pt.offset}" />
              <span>mm</span>
            </div>
          </div>
        </div>
        <div class="zigzag-error" ${ptErrors.length ? '' : 'hidden'}>${ptErrors.join(' ')}</div>
      `;

      // Sự kiện thay đổi dữ liệu thời gian thực (không re-render toàn bộ DOM card để giữ focus con trỏ)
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

  /**
   * Cập nhật thông báo lỗi trực tiếp trên các thẻ hiện có mà không làm mất focus input
   */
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

    // Cảnh báo biên độ cơ bản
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

    if (totalWarnings > 0) {
      dom.statusIndicator.textContent = `${totalWarnings} cảnh báo nhập liệu`;
      dom.statusIndicator.classList.add('has-warnings');
    } else {
      dom.statusIndicator.textContent = 'Thông số hợp lệ';
      dom.statusIndicator.classList.remove('has-warnings');
    }

    const meta = render(dom.svg, state);
    dom.scaleIndicator.textContent = `Tỷ lệ: 1 mm = ${meta.scale.toFixed(1)} px`;
  }

  function fullSync() {
    syncTopInputsFromState();
    updateClosingLockUI();
    renderZigzagCards('opening');
    renderZigzagCards('closing');
    updateDiagramAndValidation();
  }

  // Các mẫu lâm sàng nhanh
  function applyPreset(name) {
    if (name === 'straight') {
      state = getDefaultState();
    } else if (name === 'reference') {
      // Khớp hình ảnh tham khảo: 6 mm (P), 5 mm (T), 40(+2) mm, Thì há lệch Trái (phải màn hình), Thì ngậm lệch Phải (trái màn hình)
      state = {
        ...getDefaultState(),
        rightLateral: 6,
        leftLateral: 5,
        maxOpening: 40,
        overbite: 2,
        openingZigzags: [createZigzag('left', 30, 4.5)],
        closingZigzags: [createZigzag('right', 30, 4.5)],
        repeatOpeningPath: false,
      };
    } else if (name === 's-curve') {
      state = {
        ...getDefaultState(),
        rightLateral: 8,
        leftLateral: 7,
        maxOpening: 42,
        overbite: 2,
        openingZigzags: [
          createZigzag('right', 14, 3.5),
          createZigzag('left', 28, 4),
        ],
        closingZigzags: [
          createZigzag('left', 16, 3),
          createZigzag('right', 30, 3.5),
        ],
        repeatOpeningPath: false,
      };
    } else if (name === 'repeat') {
      state = {
        ...getDefaultState(),
        rightLateral: 7,
        leftLateral: 6,
        maxOpening: 38,
        overbite: 1.5,
        openingZigzags: [
          createZigzag('right', 15, 3.5),
          createZigzag('left', 27, 3),
        ],
        closingZigzags: [],
        repeatOpeningPath: true,
      };
    }
    fullSync();
    showToast('Đã áp dụng mẫu lâm sàng.');
  }

  // Gắn sự kiện cho các ô nhập liệu chính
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

  // Preset buttons
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPreset(btn.dataset.preset);
    });
  });

  // Toolbar actions
  dom.btnReset.addEventListener('click', () => {
    state = getDefaultState();
    fullSync();
    showToast('Đã đặt lại về chế độ thẳng mặc định.');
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
