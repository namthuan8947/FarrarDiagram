/**
 * Farrar's Diagram SVG Rendering Engine
 * Quy ước góc nhìn trực diện (người khám nhìn thẳng mặt bệnh nhân):
 * - Bên TRÁI sơ đồ (x < 0) = Bên PHẢI của bệnh nhân (P)
 * - Bên PHẢI sơ đồ (x > 0) = Bên TRÁI của bệnh nhân (T)
 * - Trục dọc hướng xuống (y > 0) = Biên độ há miệng (mm)
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VIEW_W = 820;
  const VIEW_H = 620;
  const ORIGIN_X = 410;
  const ORIGIN_Y = 132;

  const DEFAULT_COLORS = {
    axis: '#0f172a',
    grid: '#e2e8f0',
    gridLabel: '#94a3b8',
    rightLateral: '#4d7c0f', // Đưa hàm sang Phải (P)
    leftLateral: '#e11d98',  // Đưa hàm sang Trái (T)
    opening: '#2563eb',      // Thì Há
    closing: '#ea580c',      // Thì Ngậm
    boxStroke: '#1e293b',
    text: '#0f172a',
  };

  function el(tag, attrs, textContent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (textContent !== undefined) {
      node.textContent = textContent;
    }
    return node;
  }

  function formatNum(n) {
    if (!Number.isFinite(n)) return '0';
    return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)));
  }

  /**
   * Kiểm tra tính hợp lệ cho danh sách điểm ziczag của một thì
   */
  function validateZigzagPoints(points, maxOpening) {
    const errors = [];
    let prevDepth = 0;

    points.forEach((pt, idx) => {
      const msgs = [];
      const depth = Number(pt.depth);
      const offset = Number(pt.offset);

      if (!Number.isFinite(depth) || depth <= 0) {
        msgs.push('Biên độ tại điểm ziczag phải lớn hơn 0 mm.');
      } else {
        if (depth >= maxOpening) {
          msgs.push(
            `Biên độ (${formatNum(depth)} mm) phải nhỏ hơn biên độ há tối đa (${formatNum(maxOpening)} mm).`
          );
        }
        if (idx > 0 && Number.isFinite(prevDepth) && depth <= prevDepth) {
          msgs.push(
            `Biên độ (${formatNum(depth)} mm) phải lớn hơn điểm ziczag trước đó (${formatNum(prevDepth)} mm).`
          );
        }
      }

      if (!Number.isFinite(offset) || offset <= 0) {
        msgs.push('Độ lệch ngang phải lớn hơn 0 mm.');
      }

      if (Number.isFinite(depth) && depth > prevDepth) {
        prevDepth = depth;
      }

      errors[idx] = msgs;
    });

    return errors;
  }

  /**
   * Tạo đầu mũi tên hình tam giác nhọn chính xác tại (tipX, tipY)
   */
  function createArrowhead(tipX, tipY, fromX, fromY, color, length, halfWidth) {
    const dx = tipX - fromX;
    const dy = tipY - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;

    const baseX = tipX - ux * length;
    const baseY = tipY - uy * length;

    const leftX = baseX + px * halfWidth;
    const leftY = baseY + py * halfWidth;
    const rightX = baseX - px * halfWidth;
    const rightY = baseY - py * halfWidth;

    return el('polygon', {
      points: `${tipX.toFixed(2)},${tipY.toFixed(2)} ${leftX.toFixed(2)},${leftY.toFixed(2)} ${rightX.toFixed(2)},${rightY.toFixed(2)}`,
      fill: color,
    });
  }

  /**
   * Rút ngắn đầu cuối đoạn thẳng một đoạn để nét vẽ không chọc qua đầu mũi tên
   */
  function shortenEnd(x1, y1, x2, y2, amount) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist <= amount || dist === 0) {
      return { x: x1, y: y1 };
    }
    const ratio = (dist - amount) / dist;
    return {
      x: x1 + dx * ratio,
      y: y1 + dy * ratio,
    };
  }

  /**
   * Vẽ khung thông số hình chữ nhật kiểu giáo trình
   */
  function createCalloutBox(x, y, width, height, text) {
    const g = el('g', { class: 'callout-box' });
    g.appendChild(
      el('rect', {
        x,
        y,
        width,
        height,
        rx: 2,
        fill: '#ffffff',
        stroke: DEFAULT_COLORS.boxStroke,
        'stroke-width': 1.4,
      })
    );
    g.appendChild(
      el(
        'text',
        {
          x: x + width / 2,
          y: y + height / 2 + 1,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle',
          'font-family': 'Georgia, "Times New Roman", serif',
          'font-size': 22,
          fill: DEFAULT_COLORS.text,
        },
        text
      )
    );
    return g;
  }

  /**
   * Vẽ quỹ đạo polyline có mũi tên ở cuối (đầu mũi tên co giãn hài hòa theo độ dày nét)
   */
  function renderTrajectory(parent, ptsPx, color, strokeWidth) {
    if (ptsPx.length < 2) return;

    const lastIdx = ptsPx.length - 1;
    const prev = ptsPx[lastIdx - 1];
    const tip = ptsPx[lastIdx];

    const arrowLen = Math.max(10, 7 + strokeWidth * 2.2);
    const arrowHalfW = Math.max(4.2, 2.5 + strokeWidth * 1.15);
    const shortenedTip = shortenEnd(prev.x, prev.y, tip.x, tip.y, arrowLen - 2);

    const drawPts = ptsPx.slice(0, lastIdx);
    drawPts.push(shortenedTip);

    const d = drawPts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
      .join(' ');

    parent.appendChild(
      el('path', {
        d,
        fill: 'none',
        stroke: color,
        'stroke-width': strokeWidth,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );

    parent.appendChild(
      createArrowhead(tip.x, tip.y, prev.x, prev.y, color, arrowLen, arrowHalfW)
    );
  }

  /**
   * Lọc các điểm hợp lệ để vẽ
   */
  function getDrawablePoints(points, maxOpening) {
    return points
      .filter((pt) => {
        const d = Number(pt.depth);
        const o = Number(pt.offset);
        return Number.isFinite(d) && d > 0 && d < maxOpening && Number.isFinite(o) && o > 0;
      })
      .map((pt) => ({
        dir: pt.dir === 'right' ? 'right' : 'left',
        depth: Number(pt.depth),
        offset: Number(pt.offset),
      }))
      .sort((a, b) => a.depth - b.depth);
  }

  /**
   * Render toàn bộ Sơ đồ Farrar vào thẻ <svg>
   */
  function render(svgEl, state) {
    while (svgEl.firstChild) {
      svgEl.removeChild(svgEl.firstChild);
    }

    const colors = Object.assign({}, DEFAULT_COLORS, state.colors || {});
    const arrowWidth = Math.max(1, Number(state.arrowWidth) || 2.6);
    const axisWidth = Math.max(1, Number(state.axisWidth) || 2.2);
    const lateralHorizontal = state.lateralHorizontal !== false;

    const rightLat = Math.max(0, Number(state.rightLateral) || 0);
    const leftLat = Math.max(0, Number(state.leftLateral) || 0);
    const maxOpening = Math.max(5, Number(state.maxOpening) || 40);
    const overbite = Math.max(0, Number(state.overbite) || 0);
    const title = (state.title || 'Sơ Đồ Farrar').trim();

    const openingDrawable = getDrawablePoints(state.openingZigzags || [], maxOpening);
    const closingSource = state.repeatOpeningPath
      ? state.openingZigzags || []
      : state.closingZigzags || [];
    const closingDrawable = getDrawablePoints(closingSource, maxOpening);

    // Tính tỷ lệ scale đồng nhất 1:1 theo trục X và Y
    const maxZigzagOffset = Math.max(
      0,
      ...openingDrawable.map((p) => p.offset),
      ...closingDrawable.map((p) => p.offset)
    );

    const axisHalfMm = Math.max(rightLat, leftLat, 8) + 6;
    const neededHalfW = Math.max(axisHalfMm + 2, maxZigzagOffset + 5, 14);

    const availH = VIEW_H - ORIGIN_Y - 56;
    const availHalfW = ORIGIN_X - 115;

    const scaleY = availH / maxOpening;
    const scaleX = availHalfW / neededHalfW;
    const scale = Math.min(scaleY, scaleX, 16);

    const toX = (mm) => ORIGIN_X + mm * scale;
    const toY = (mm) => ORIGIN_Y + mm * scale;

    // 1. Nền trắng
    svgEl.appendChild(
      el('rect', {
        x: 0,
        y: 0,
        width: VIEW_W,
        height: VIEW_H,
        fill: '#ffffff',
      })
    );

    // 2. Lưới chia mm
    if (state.showGrid) {
      const gridGroup = el('g', { class: 'mm-grid' });
      const stepMm = 5;
      const maxXGrid = Math.ceil(neededHalfW / stepMm) * stepMm;
      const maxYGrid = Math.ceil((maxOpening + 5) / stepMm) * stepMm;

      for (let xMm = -maxXGrid; xMm <= maxXGrid; xMm += stepMm) {
        const gx = toX(xMm);
        if (gx < 30 || gx > VIEW_W - 30) continue;
        gridGroup.appendChild(
          el('line', {
            x1: gx,
            y1: ORIGIN_Y - 12,
            x2: gx,
            y2: Math.min(VIEW_H - 25, toY(maxOpening) + 20),
            stroke: xMm % 10 === 0 ? '#cbd5e1' : colors.grid,
            'stroke-width': xMm % 10 === 0 ? 0.9 : 0.6,
          })
        );
      }

      for (let yMm = 0; yMm <= maxYGrid; yMm += stepMm) {
        const gy = toY(yMm);
        if (gy > VIEW_H - 25) break;
        gridGroup.appendChild(
          el('line', {
            x1: Math.max(30, toX(-maxXGrid)),
            y1: gy,
            x2: Math.min(VIEW_W - 30, toX(maxXGrid)),
            y2: gy,
            stroke: yMm % 10 === 0 ? '#cbd5e1' : colors.grid,
            'stroke-width': yMm % 10 === 0 ? 0.9 : 0.6,
          })
        );
        if (yMm > 0 && yMm % 10 === 0) {
          gridGroup.appendChild(
            el(
              'text',
              {
                x: Math.max(34, toX(-maxXGrid) + 4),
                y: gy - 3,
                'font-family': 'Inter, sans-serif',
                'font-size': 10,
                fill: colors.gridLabel,
              },
              `${yMm}mm`
            )
          );
        }
      }
      svgEl.appendChild(gridGroup);
    }

    // 3. Tiêu đề
    svgEl.appendChild(
      el(
        'text',
        {
          x: ORIGIN_X,
          y: 66,
          'text-anchor': 'middle',
          'font-family': 'Inter, "Segoe UI", Arial, sans-serif',
          'font-size': 28,
          'font-weight': 600,
          fill: colors.text,
        },
        title
      )
    );

    // 4. Trục tham chiếu nét đứt (ngang & dọc)
    const axisGroup = el('g', { class: 'reference-axes' });
    const leftAxisEnd = toX(-axisHalfMm);
    const rightAxisEnd = toX(axisHalfMm);
    const bottomAxisEnd = toY(maxOpening) + 14;

    const axisArrowLen = Math.max(9, 6.5 + axisWidth * 2);
    const axisArrowHalfW = Math.max(3.8, 2.3 + axisWidth * 1.1);

    // Trục ngang nét đứt
    axisGroup.appendChild(
      el('line', {
        x1: leftAxisEnd + axisArrowLen - 1,
        y1: ORIGIN_Y,
        x2: rightAxisEnd - axisArrowLen + 1,
        y2: ORIGIN_Y,
        stroke: colors.axis,
        'stroke-width': axisWidth,
        'stroke-dasharray': '9 7',
      })
    );
    axisGroup.appendChild(
      createArrowhead(leftAxisEnd, ORIGIN_Y, ORIGIN_X, ORIGIN_Y, colors.axis, axisArrowLen, axisArrowHalfW)
    );
    axisGroup.appendChild(
      createArrowhead(rightAxisEnd, ORIGIN_Y, ORIGIN_X, ORIGIN_Y, colors.axis, axisArrowLen, axisArrowHalfW)
    );

    // Trục dọc nét đứt
    axisGroup.appendChild(
      el('line', {
        x1: ORIGIN_X,
        y1: ORIGIN_Y,
        x2: ORIGIN_X,
        y2: bottomAxisEnd - axisArrowLen + 1,
        stroke: colors.axis,
        'stroke-width': axisWidth,
        'stroke-dasharray': '9 7',
      })
    );
    axisGroup.appendChild(
      createArrowhead(ORIGIN_X, bottomAxisEnd, ORIGIN_X, ORIGIN_Y, colors.axis, axisArrowLen, axisArrowHalfW)
    );
    svgEl.appendChild(axisGroup);

    // 5. Mũi tên đưa hàm sang bên (P = trái màn hình, T = phải màn hình)
    const lateralGroup = el('g', { class: 'lateral-excursions' });
    // Mặc định đi ngang hoàn toàn (0px); khi tắt chế độ đi ngang thì lệch xuống nhẹ (4px)
    const lateralDropPx = lateralHorizontal ? 0 : 4;
    const latArrowLen = Math.max(10, 7 + arrowWidth * 2.1);
    const latArrowHalfW = Math.max(4.2, 2.4 + arrowWidth * 1.15);

    if (rightLat > 0) {
      const tipX = toX(-rightLat);
      const tipY = ORIGIN_Y + lateralDropPx;
      const shortEnd = shortenEnd(ORIGIN_X, ORIGIN_Y, tipX, tipY, latArrowLen - 2);
      lateralGroup.appendChild(
        el('line', {
          x1: ORIGIN_X,
          y1: ORIGIN_Y,
          x2: shortEnd.x,
          y2: shortEnd.y,
          stroke: colors.rightLateral,
          'stroke-width': arrowWidth,
          'stroke-linecap': 'round',
        })
      );
      lateralGroup.appendChild(
        createArrowhead(tipX, tipY, ORIGIN_X, ORIGIN_Y, colors.rightLateral, latArrowLen, latArrowHalfW)
      );
    }

    if (leftLat > 0) {
      const tipX = toX(leftLat);
      const tipY = ORIGIN_Y + lateralDropPx;
      const shortEnd = shortenEnd(ORIGIN_X, ORIGIN_Y, tipX, tipY, latArrowLen - 2);
      lateralGroup.appendChild(
        el('line', {
          x1: ORIGIN_X,
          y1: ORIGIN_Y,
          x2: shortEnd.x,
          y2: shortEnd.y,
          stroke: colors.leftLateral,
          'stroke-width': arrowWidth,
          'stroke-linecap': 'round',
        })
      );
      lateralGroup.appendChild(
        createArrowhead(tipX, tipY, ORIGIN_X, ORIGIN_Y, colors.leftLateral, latArrowLen, latArrowHalfW)
      );
    }
    svgEl.appendChild(lateralGroup);

    // 6. Quỹ đạo Thì Há & Thì Ngậm
    const bothStraight = openingDrawable.length === 0 && closingDrawable.length === 0;
    const isOverlapping = bothStraight || Boolean(state.repeatOpeningPath);
    const sepPx = Math.max(3.5, arrowWidth * 1.35);
    const openShiftPx = isOverlapping ? sepPx : 0;
    const closeShiftPx = isOverlapping ? -sepPx : 0;

    // Thì Há: O -> zigzag points -> MaxOpening
    const openingPtsPx = [{ x: ORIGIN_X + openShiftPx, y: ORIGIN_Y }];
    openingDrawable.forEach((pt) => {
      const sign = pt.dir === 'right' ? -1 : 1;
      openingPtsPx.push({
        x: toX(sign * pt.offset) + openShiftPx,
        y: toY(pt.depth),
      });
    });
    openingPtsPx.push({ x: ORIGIN_X + openShiftPx, y: toY(maxOpening) });

    // Thì Ngậm: MaxOpening -> reverse(zigzag points) -> O
    const closingPtsPx = [{ x: ORIGIN_X + closeShiftPx, y: toY(maxOpening) }];
    [...closingDrawable].reverse().forEach((pt) => {
      const sign = pt.dir === 'right' ? -1 : 1;
      closingPtsPx.push({
        x: toX(sign * pt.offset) + closeShiftPx,
        y: toY(pt.depth),
      });
    });
    closingPtsPx.push({ x: ORIGIN_X + closeShiftPx, y: ORIGIN_Y });

    const trajGroup = el('g', { class: 'trajectories' });
    renderTrajectory(trajGroup, openingPtsPx, colors.opening, arrowWidth);
    renderTrajectory(trajGroup, closingPtsPx, colors.closing, arrowWidth);
    svgEl.appendChild(trajGroup);

    // 7. Nhãn tọa độ điểm Ziczag (tùy chọn)
    if (state.showPointLabels) {
      const labelGroup = el('g', { class: 'zigzag-labels' });

      const drawLabels = (pts, color, shiftPx, phaseTag) => {
        pts.forEach((pt) => {
          const sign = pt.dir === 'right' ? -1 : 1;
          const px = toX(sign * pt.offset) + shiftPx;
          const py = toY(pt.depth);
          const sideLabel = pt.dir === 'right' ? 'P' : 'T';
          const textStr = `${phaseTag}: ${formatNum(pt.depth)}mm (${sideLabel} ${formatNum(pt.offset)}mm)`;

          labelGroup.appendChild(
            el('circle', {
              cx: px,
              cy: py,
              r: 3.5,
              fill: '#ffffff',
              stroke: color,
              'stroke-width': 2,
            })
          );

          const isLeftSide = sign < 0;
          labelGroup.appendChild(
            el(
              'text',
              {
                x: px + (isLeftSide ? -9 : 9),
                y: py + 4,
                'text-anchor': isLeftSide ? 'end' : 'start',
                'font-family': 'Inter, sans-serif',
                'font-size': 11.5,
                'font-weight': 600,
                fill: color,
              },
              textStr
            )
          );
        });
      };

      drawLabels(openingDrawable, colors.opening, openShiftPx, 'Há');
      if (!state.repeatOpeningPath) {
        drawLabels(closingDrawable, colors.closing, closeShiftPx, 'Ngậm');
      }
      svgEl.appendChild(labelGroup);
    }

    // 8. Các khung chú thích thông số chuẩn
    const calloutsGroup = el('g', { class: 'callouts' });

    calloutsGroup.appendChild(
      createCalloutBox(32, 34, 178, 56, `${formatNum(rightLat)} mm (P)`)
    );

    calloutsGroup.appendChild(
      createCalloutBox(VIEW_W - 210, 34, 178, 56, `${formatNum(leftLat)} mm (T)`)
    );

    const openingText =
      overbite > 0
        ? `${formatNum(maxOpening)}(+${formatNum(overbite)}) mm`
        : `${formatNum(maxOpening)} mm`;
    const openBoxY = Math.min(VIEW_H - 94, Math.max(ORIGIN_Y + 60, toY(maxOpening) - 48));
    calloutsGroup.appendChild(
      createCalloutBox(VIEW_W - 246, openBoxY, 210, 56, openingText)
    );

    svgEl.appendChild(calloutsGroup);

    return {
      scale,
      axisHalfMm,
    };
  }

  global.FarrarEngine = {
    render,
    validateZigzagPoints,
    formatNum,
    DEFAULT_COLORS,
    VIEW_W,
    VIEW_H,
  };
})(window);
