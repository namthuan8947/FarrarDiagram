/**
 * Xuất Sơ đồ Farrar ra file SVG, ảnh PNG độ phân giải cao (3x), hoặc sao chép vào Clipboard
 */
(function (global) {
  'use strict';

  function serializeSvg(svgEl) {
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(global.FarrarEngine.VIEW_W));
    clone.setAttribute('height', String(global.FarrarEngine.VIEW_H));
    const serializer = new XMLSerializer();
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function svgToPngBlob(svgEl, scaleFactor) {
    const factor = scaleFactor || 3;
    const width = global.FarrarEngine.VIEW_W * factor;
    const height = global.FarrarEngine.VIEW_H * factor;

    const svgStr = serializeSvg(svgEl);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Không thể tạo ảnh PNG.'));
          }, 'image/png');
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Lỗi khi chuyển đổi SVG sang ảnh.'));
      };
      img.src = url;
    });
  }

  function getTimestampSlug() {
    const now = new Date();
    const pad = (v) => String(v).padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  }

  function downloadSvg(svgEl) {
    const svgStr = serializeSvg(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `so-do-farrar-${getTimestampSlug()}.svg`);
  }

  async function downloadPng(svgEl) {
    const blob = await svgToPngBlob(svgEl, 3);
    downloadBlob(blob, `so-do-farrar-${getTimestampSlug()}.png`);
  }

  async function copyPngToClipboard(svgEl) {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      throw new Error('Trình duyệt không hỗ trợ sao chép ảnh trực tiếp. Hãy dùng nút Tải PNG.');
    }
    const blob = await svgToPngBlob(svgEl, 2);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }

  global.FarrarExport = {
    downloadSvg,
    downloadPng,
    copyPngToClipboard,
  };
})(window);
