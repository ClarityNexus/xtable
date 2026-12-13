/* eslint-disable max-statements, complexity, no-continue */

/**
 * 二维点
 * @typedef {{ x: number, y: number }} Point
 * 英雄区电路芯片产品
 * @typedef {{
 *   id: string,
 *   label: string,
 *   color: string,
 *   phase: number,
 *   slot: 'sheets' | 'docs' | 'slides' | 'bases' | 'boards' | 'pdf',
 * }} CircuitProduct
 * 单条电路通道
 * @typedef {{
 *   id: string,
 *   label: string,
 *   color: string,
 *   phase: number,
 *   cx: number,
 *   cy: number,
 *   d: string,
 *   samples: Point[],
 *   cumLen: number[],
 *   totalLen: number,
 *   chipDist: number,
 * }} CircuitChannel
 * 电路布局结果
 * @typedef {{
 *   width: number,
 *   height: number,
 *   channels: CircuitChannel[],
 *   auxPaths: string[],
 *   vias: Point[],
 * }} CircuitLayout
 */

export const CHIP_BRACKET_D =
  'M-28 -22 V-28 H-22 M22 -28 H28 V-22 M28 22 V28 H22 M-22 28 H-28 V22';

export const CHIP_PIN_D =
  'M-28 -8 H-22 M-28 0 H-22 M-28 8 H-22 M22 -8 H28 M22 0 H28 M22 8 H28 M-8 -28 V-22 M0 -28 V-22 M8 -28 V-22 M-8 22 V28 M0 22 V28 M8 22 V28';

/**
 * @param {Point[]} verts 折线顶点
 * @param {number} [radius] 拐角半径
 * @returns {{ d: string, samples: Point[], cumLen: number[], totalLen: number }} 圆角路径数据
 */
export function buildRoundedPath(verts, radius = 10) {
  /** @type {Point[]} */
  const samples = [];

  if (verts.length < 2) {
    return { d: '', samples, cumLen: [0], totalLen: 0 };
  }

  let d = `M${verts[0].x.toFixed(1)} ${verts[0].y.toFixed(1)}`;

  samples.push(verts[0]);

  for (let i = 1; i < verts.length - 1; i += 1) {
    const prev = verts[i - 1];

    const curr = verts[i];

    const next = verts[i + 1];

    const dx0 = curr.x - prev.x;

    const dy0 = curr.y - prev.y;

    const dx1 = next.x - curr.x;

    const dy1 = next.y - curr.y;

    const len0 = Math.hypot(dx0, dy0);

    const len1 = Math.hypot(dx1, dy1);

    if (len0 < 1 || len1 < 1) continue;

    const q = Math.min(radius, 0.42 * len0, 0.42 * len1);

    const enter = {
      x: curr.x - (dx0 / len0) * q,
      y: curr.y - (dy0 / len0) * q,
    };

    const leave = {
      x: curr.x + (dx1 / len1) * q,
      y: curr.y + (dy1 / len1) * q,
    };

    d += ` L${enter.x.toFixed(1)} ${enter.y.toFixed(1)} Q${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${leave.x.toFixed(1)} ${leave.y.toFixed(1)}`;

    const last = samples[samples.length - 1];

    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(enter.x - last.x, enter.y - last.y) / 8),
    );

    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;

      samples.push({
        x: last.x + (enter.x - last.x) * t,
        y: last.y + (enter.y - last.y) * t,
      });
    }
    for (let s = 1; s <= 12; s += 1) {
      const t = s / 12;

      const u = 1 - t;

      samples.push({
        x: u * u * enter.x + 2 * u * t * curr.x + t * t * leave.x,
        y: u * u * enter.y + 2 * u * t * curr.y + t * t * leave.y,
      });
    }
  }

  const end = verts[verts.length - 1];

  d += ` L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  const last = samples[samples.length - 1];

  const endSteps = Math.max(
    1,
    Math.ceil(Math.hypot(end.x - last.x, end.y - last.y) / 8),
  );

  for (let s = 1; s <= endSteps; s += 1) {
    const t = s / endSteps;

    samples.push({
      x: last.x + (end.x - last.x) * t,
      y: last.y + (end.y - last.y) * t,
    });
  }

  /** @type {number[]} */
  const cumLen = [0];

  for (let i = 1; i < samples.length; i += 1) {
    cumLen.push(
      cumLen[i - 1] +
        Math.hypot(
          samples[i].x - samples[i - 1].x,
          samples[i].y - samples[i - 1].y,
        ),
    );
  }

  return { d, samples, cumLen, totalLen: cumLen[cumLen.length - 1] };
}

/**
 * @param {Point[]} samples 路径采样点
 * @param {number[]} cumLen 累计弧长
 * @param {number} dist 沿路径距离
 * @returns {Point} 该距离处的点
 */
export function sampleAt(samples, cumLen, dist) {
  if (dist <= 0) return samples[0];

  const last = samples.length - 1;

  if (dist >= cumLen[last]) return samples[last];

  let lo = 0;

  let hi = last;

  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;

    if (cumLen[mid] <= dist) lo = mid;
    else hi = mid;
  }

  const span = cumLen[hi] - cumLen[lo];

  const t = span > 1e-4 ? (dist - cumLen[lo]) / span : 0;

  return {
    x: samples[lo].x + (samples[hi].x - samples[lo].x) * t,
    y: samples[lo].y + (samples[hi].y - samples[lo].y) * t,
  };
}

/**
 * @param {Point[]} samples 路径采样点
 * @param {number[]} cumLen 累计弧长
 * @param {Point} point 目标点
 * @returns {number} 最近采样点的沿路径距离
 */
function nearestDist(samples, cumLen, point) {
  let best = 0;

  let bestD = Infinity;

  for (let i = 0; i < samples.length; i += 1) {
    const dx = samples[i].x - point.x;

    const dy = samples[i].y - point.y;

    const d2 = dx * dx + dy * dy;

    if (d2 < bestD) {
      bestD = d2;
      best = i;
    }
  }

  return cumLen[best];
}

/**
 * 舞台枢纽包围盒
 * @typedef {{ left: number, top: number, right: number, bottom: number }} CircuitHub
 */

/**
 * @param {number} width 装饰区宽度
 * @param {number} height 装饰区高度
 * @param {CircuitProduct[]} products 芯片产品列表
 * @param {CircuitHub | null} [hub] 舞台枢纽包围盒
 * @returns {CircuitLayout | null} 布局；过小时为 null
 */
export function buildCircuitLayout(width, height, products, hub = null) {
  if (width < 900 || height < 260) return null;

  const centerX = 0.5 * width;

  const halfDemo = Math.min(450, 0.3 * width);

  const gutterStart = Math.max(38, centerX - halfDemo - 250);

  const gutterEnd = Math.max(gutterStart + 120, centerX - halfDemo - 30);

  const topX = Math.round(gutterStart + (gutterEnd - gutterStart) * 0.86);

  const midX = Math.round(gutterStart + (gutterEnd - gutterStart) * 0.14);

  const botX = Math.round(gutterStart + (gutterEnd - gutterStart) * 0.48);

  const topY = Math.round(Math.max(76, 0.21 * height));

  const midY = Math.round(0.49 * height);

  const botY = Math.round(Math.min(height - 118, 0.75 * height));

  const hubLeft = hub
    ? Math.round(hub.left)
    : Math.round(centerX - Math.min(320, 0.22 * width));

  const hubRight = hub
    ? Math.round(hub.right)
    : Math.round(centerX + Math.min(320, 0.22 * width));

  const hubBottom = hub ? Math.round(hub.bottom) : Math.round(height - 48);

  const hubCx = Math.round((hubLeft + hubRight) * 0.5);

  const plugY = hubBottom;

  const railRoom = Math.max(40, height - plugY - 6);

  const railGap = Math.max(12, Math.min(18, Math.floor(railRoom / 3.6)));

  const railY0 = Math.round(plugY + Math.min(28, railGap * 1.55));

  const railY1 = Math.round(railY0 + railGap);

  const railY2 = Math.round(Math.min(height - 6, railY1 + railGap));

  const midJoin = Math.round((botX + topX) * 0.5);

  const midDiag = Math.min(18, Math.max(10, midJoin - midX - 28));

  const lane = 18;

  const nestGap = Math.round(lane * 0.75);

  const busLeft2 = Math.round(hubCx - nestGap);

  const busLeft1 = Math.round(busLeft2 - lane);

  const busLeft0 = Math.round(busLeft1 - lane);

  const busRight2 = Math.round(hubCx + nestGap);

  const busRight1 = Math.round(busRight2 + lane);

  const busRight0 = Math.round(busRight1 + lane);

  /**
   * @param {Point[]} pts 左侧点列
   * @returns {Point[]} 水平镜像后的点列
   */
  const mirror = (pts) => pts.map((p) => ({ x: width - p.x, y: p.y }));

  const topStub = Math.min(54, topY - 12);

  const rightTopX = width - topX;

  const rightMidX = width - midX;

  const rightBotX = width - botX;

  const rightMidJoin = width - midJoin;

  /** @type {Point[]} */
  const topVerts = [
    { x: topX + topStub, y: -12 },
    { x: topX + topStub, y: topY - topStub },
    { x: topX, y: topY },
    { x: topX, y: railY0 - 22 },
    { x: topX + 22, y: railY0 },
    { x: busLeft0 - 18, y: railY0 },
    { x: busLeft0, y: railY0 - 18 },
    { x: busLeft0, y: plugY },
  ];

  /** @type {Point[]} */
  const midVerts = [
    { x: -12, y: midY },
    { x: midX, y: midY },
    { x: midJoin - midDiag, y: midY },
    { x: midJoin, y: midY + midDiag },
    { x: midJoin, y: railY1 - 18 },
    { x: midJoin + 18, y: railY1 },
    { x: busLeft1 - 14, y: railY1 },
    { x: busLeft1, y: railY1 - 14 },
    { x: busLeft1, y: plugY },
  ];

  /** @type {Point[]} */
  const botVerts = [
    { x: -12, y: botY },
    { x: botX, y: botY },
    { x: botX, y: Math.max(botY + 16, railY2 - 16) },
    { x: botX + 16, y: railY2 },
    { x: busLeft2 - 10, y: railY2 },
    { x: busLeft2, y: railY2 - 10 },
    { x: busLeft2, y: plugY },
  ];

  /** @type {Point[]} */
  const rightTopVerts = [
    { x: rightTopX - topStub, y: -12 },
    { x: rightTopX - topStub, y: topY - topStub },
    { x: rightTopX, y: topY },
    { x: rightTopX, y: railY0 - 22 },
    { x: rightTopX - 22, y: railY0 },
    { x: busRight0 + 18, y: railY0 },
    { x: busRight0, y: railY0 - 18 },
    { x: busRight0, y: plugY },
  ];

  /** @type {Point[]} */
  const rightMidVerts = [
    { x: width + 12, y: midY },
    { x: rightMidX, y: midY },
    { x: rightMidJoin + midDiag, y: midY },
    { x: rightMidJoin, y: midY + midDiag },
    { x: rightMidJoin, y: railY1 - 18 },
    { x: rightMidJoin - 18, y: railY1 },
    { x: busRight1 + 14, y: railY1 },
    { x: busRight1, y: railY1 - 14 },
    { x: busRight1, y: plugY },
  ];

  /** @type {Point[]} */
  const rightBotVerts = [
    { x: width + 12, y: botY },
    { x: rightBotX, y: botY },
    { x: rightBotX, y: Math.max(botY + 16, railY2 - 16) },
    { x: rightBotX - 16, y: railY2 },
    { x: busRight2 + 10, y: railY2 },
    { x: busRight2, y: railY2 - 10 },
    { x: busRight2, y: plugY },
  ];

  /** @type {Record<string, { cx: number, cy: number, verts: Point[] }>} */
  const slots = {
    sheets: { cx: topX, cy: topY, verts: topVerts },
    docs: { cx: midX, cy: midY, verts: midVerts },
    slides: { cx: botX, cy: botY, verts: botVerts },
    bases: { cx: rightTopX, cy: topY, verts: rightTopVerts },
    boards: { cx: rightMidX, cy: midY, verts: rightMidVerts },
    pdf: { cx: rightBotX, cy: botY, verts: rightBotVerts },
  };

  const channels = products.map((product) => {
    const slot = slots[product.slot];

    const path = buildRoundedPath(slot.verts, 9);

    const chipDist = nearestDist(path.samples, path.cumLen, {
      x: slot.cx,
      y: slot.cy,
    });

    const onRail = sampleAt(path.samples, path.cumLen, chipDist);

    return {
      ...product,
      cx: onRail.x,
      cy: onRail.y,
      d: path.d,
      samples: path.samples,
      cumLen: path.cumLen,
      totalLen: path.totalLen,
      chipDist,
    };
  });

  /** @type {Point[][]} */
  const auxLeft = [
    [
      { x: topX + topStub + 14, y: -12 },
      { x: topX + topStub + 14, y: topY - topStub + 6 },
      { x: topX + 20, y: topY + 20 },
      { x: topX + 20, y: topY + 76 },
    ],
    [
      { x: -12, y: midY - 14 },
      { x: Math.max(24, midX - 42), y: midY - 14 },
      { x: Math.max(46, midX - 20), y: midY - 36 },
    ],
    [
      { x: midX, y: midY + 22 },
      { x: midX, y: botY - 46 },
      { x: Math.max(18, midX - 24), y: botY - 22 },
      { x: -12, y: botY - 22 },
    ],
    [
      { x: -12, y: botY + 14 },
      { x: botX - 36, y: botY + 14 },
      { x: botX - 18, y: botY + 32 },
    ],
  ];

  const auxPaths = [...auxLeft, ...auxLeft.map(mirror)].map(
    (verts) => buildRoundedPath(verts, 7).d,
  );

  /** @type {Point[]} */
  const vias = [
    { x: topX + 20, y: topY + 76 },
    { x: Math.max(46, midX - 20), y: midY - 36 },
    { x: botX - 18, y: botY + 32 },
    { x: rightTopX - 20, y: topY + 76 },
    { x: Math.min(width - 46, rightMidX + 20), y: midY - 36 },
    { x: rightBotX + 18, y: botY + 32 },
  ];

  return { width, height, channels, auxPaths, vias };
}

/**
 * @param {string} hex 十六进制颜色
 * @param {number} alpha 透明度 0–1
 * @returns {string} rgba() 颜色
 */
function colorAlpha(hex, alpha) {
  const raw = hex.replace('#', '');

  const r = Number.parseInt(raw.slice(0, 2), 16);

  const g = Number.parseInt(raw.slice(2, 4), 16);

  const b = Number.parseInt(raw.slice(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * @param {{
 *   root: HTMLElement,
 *   canvas: HTMLCanvasElement,
 *   products: CircuitProduct[],
 *   onLayout: (layout: CircuitLayout | null) => void,
 *   getHub?: () => CircuitHub | null,
 *   hubEl?: HTMLElement | null,
 *   getChipEl?: (id: string) => HTMLElement | SVGGElement | null | undefined,
 *   getActiveId?: () => string | null | undefined,
 *   onActive?: (id: string | null) => void,
 * }} options 挂载参数
 * @returns {{ enterChip: (id: string) => void, leaveChip: (id: string) => void, destroy: () => void }} 电路控制接口
 */
export function mountHeroCircuit(options) {
  const {
    root,
    canvas,
    products,
    onLayout,
    getHub,
    hubEl,
    getChipEl,
    getActiveId,
    onActive,
  } = options;

  /** @type {CircuitLayout | null} */
  let layout = null;

  /** @type {number} */
  let raf = 0;

  let visible = true;

  let reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  let dark = document.documentElement.classList.contains('dark');

  let lastTs = performance.now();

  const pointer = {
    targetX: 0,
    targetY: 0,
    x: 0,
    y: 0,
    active: false,
    alpha: 0,
  };

  /** @type {{ channelIndex: number, progress: number, speed: number, tailLen: number, boost: number }[]} */
  let bursts = [];

  /** @type {string | null} */
  let hoverId = null;

  const ctx = canvas.getContext('2d');

  /** 同步画布尺寸并重建布局 */
  function syncSize() {
    const width = Math.max(1, root.clientWidth);

    const height = Math.max(1, root.clientHeight);

    const hub = getHub?.() ?? null;

    const next = buildCircuitLayout(width, height, products, hub);

    layout = next;
    onLayout(next);

    if (next) {
      const hubCx = hub ? (hub.left + hub.right) * 0.5 : 0.5 * next.width;

      const hubCy = hub ? hub.bottom : 0.5 * next.height;

      pointer.targetX = hubCx;
      pointer.targetY = hubCy;
      if (!pointer.active) {
        pointer.x = pointer.targetX;
        pointer.y = pointer.targetY;
      }
    }
  }

  /**
   * @param {CircuitChannel} channel 待绘制通道
   * @param {number} head 路径头部距离
   * @param {number} tail 尾迹长度
   * @param {number} [boost] 亮度增益
   */
  function drawTrail(channel, head, tail, boost = 1) {
    if (!ctx || !layout) return;

    const start = Math.max(0, head - tail);

    const end = Math.min(channel.totalLen, head);

    if (end <= start + 1) return;

    const fade = Math.min(
      1,
      Math.min(1, head / 56) *
        Math.min(1, Math.max(0, (channel.totalLen + tail - head) / 72)) *
        boost,
    );

    if (fade <= 0.01) return;

    const step = (end - start) / 22;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < 22; i += 1) {
      const a = start + i * step;

      const b = a + step;

      const t = (i + 0.5) / 22;

      const p0 = sampleAt(channel.samples, channel.cumLen, a);

      const p1 = sampleAt(channel.samples, channel.cumLen, b);

      const soft = t * t * (dark ? 0.22 : 0.12) * fade;

      ctx.strokeStyle = colorAlpha(channel.color, soft);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      const hard = t * t * (dark ? 0.72 : 0.58) * fade;

      ctx.strokeStyle = colorAlpha(channel.color, hard);
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    if (head >= 0 && head <= channel.totalLen) {
      const tip = sampleAt(channel.samples, channel.cumLen, head);

      const glow = ctx.createRadialGradient(
        tip.x,
        tip.y,
        0.4,
        tip.x,
        tip.y,
        7.5,
      );

      glow.addColorStop(0, `rgba(255, 255, 255, ${0.7 * fade})`);
      glow.addColorStop(0.35, colorAlpha(channel.color, 0.55 * fade));
      glow.addColorStop(1, colorAlpha(channel.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * @param {number} now 帧时间戳
   */
  function paint(now) {
    if (!ctx || !layout) return;

    const dt = Math.min(0.05, Math.max(0, (now - lastTs) * 0.001));

    lastTs = now;
    const t = now * 0.001;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const { width, height } = layout;

    const bw = Math.round(width * dpr);

    const bh = Math.round(height * dpr);

    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    pointer.x += (pointer.targetX - pointer.x) * 0.16;
    pointer.y += (pointer.targetY - pointer.y) * 0.16;
    pointer.alpha += (Number(pointer.active) - pointer.alpha) * 0.12;

    ctx.clearRect(0, 0, width, height);

    let nearColor = '#4B7DFF';

    let nearDist = Infinity;

    if (pointer.alpha > 0.01) {
      for (const channel of layout.channels) {
        const d = Math.hypot(pointer.x - channel.cx, pointer.y - channel.cy);

        if (d < nearDist) {
          nearDist = d;
          nearColor = channel.color;
        }
      }

      const tint = nearDist < 260 ? nearColor : '#4B7DFF';

      const halo = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        4,
        pointer.x,
        pointer.y,
        175,
      );

      halo.addColorStop(
        0,
        colorAlpha(tint, (dark ? 0.13 : 0.075) * pointer.alpha),
      );
      halo.addColorStop(
        0.55,
        colorAlpha(tint, (dark ? 0.045 : 0.025) * pointer.alpha),
      );
      halo.addColorStop(1, colorAlpha(tint, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 175, 0, Math.PI * 2);
      ctx.fill();

      const col0 = Math.max(0, Math.floor((pointer.x - 148 - 12) / 24));

      const col1 = Math.min(
        Math.ceil(width / 24),
        Math.ceil((pointer.x + 148 - 12) / 24),
      );

      const row0 = Math.max(0, Math.floor((pointer.y - 148 - 12) / 24));

      const row1 = Math.min(
        Math.ceil(height / 24),
        Math.ceil((pointer.y + 148 - 12) / 24),
      );

      for (let row = row0; row <= row1; row += 1) {
        const dy = 12 + 24 * row - pointer.y;

        for (let col = col0; col <= col1; col += 1) {
          const dx = 12 + 24 * col - pointer.x;

          const dist = Math.hypot(dx, dy);

          if (dist >= 148) continue;

          const w = (1 - dist / 148) ** 2;

          ctx.fillStyle = colorAlpha(
            tint,
            (dark ? 0.52 : 0.42) * w * pointer.alpha,
          );
          ctx.beginPath();
          ctx.arc(12 + 24 * col, 12 + 24 * row, 0.9 + 0.85 * w, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.lineCap = 'round';
      for (const channel of layout.channels) {
        const { samples } = channel;

        for (let i = 0; i < samples.length - 1; i += 1) {
          const mx = (samples[i].x + samples[i + 1].x) * 0.5;

          const my = (samples[i].y + samples[i + 1].y) * 0.5;

          const dist = Math.hypot(mx - pointer.x, my - pointer.y);

          if (dist >= 135) continue;

          const w = (1 - dist / 135) ** 1.7;

          ctx.strokeStyle = colorAlpha(
            channel.color,
            (dark ? 0.62 : 0.48) * w * pointer.alpha,
          );
          ctx.lineWidth = 1.6 + 1.1 * w;
          ctx.beginPath();
          ctx.moveTo(samples[i].x, samples[i].y);
          ctx.lineTo(samples[i + 1].x, samples[i + 1].y);
          ctx.stroke();
        }
      }

      for (const via of layout.vias) {
        const dist = Math.hypot(via.x - pointer.x, via.y - pointer.y);

        if (dist >= 145) continue;

        const w = (1 - dist / 145) ** 1.6;

        ctx.strokeStyle = colorAlpha(
          tint,
          (dark ? 0.85 : 0.68) * w * pointer.alpha,
        );
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(via.x, via.y, 3.6 + 1.6 * w, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    /** @type {number[]} */
    const ignite = layout.channels.map(() => 0);

    if (!reduceMotion) {
      layout.channels.forEach((channel, index) => {
        const cycle = (t / 6.2 + channel.phase) % 1;

        if (cycle < 0.62) {
          const u = cycle / 0.62;

          const eased = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;

          const head = eased * (channel.totalLen + 128);

          drawTrail(channel, head, 128, 1);
          const pastChip = head - channel.chipDist;

          if (pastChip > -24 && pastChip < 110) {
            const pulse = Math.sin(((pastChip + 24) / 134) * Math.PI);

            ignite[index] = Math.max(ignite[index], pulse * pulse);
          }
        }
      });

      const nextBursts = [];

      for (const burst of bursts) {
        const channel = layout.channels[burst.channelIndex];

        if (!channel) continue;

        burst.progress += dt * burst.speed;
        if (burst.progress < 1) {
          const head =
            channel.chipDist +
            burst.progress *
              (channel.totalLen - channel.chipDist + burst.tailLen);

          drawTrail(channel, head, burst.tailLen, burst.boost);
          if (burst.progress < 0.25) {
            ignite[burst.channelIndex] = Math.max(
              ignite[burst.channelIndex],
              1 - burst.progress / 0.25,
            );
          }

          nextBursts.push(burst);
        }
      }
      bursts = nextBursts;
    }

    const activeId = hoverId || getActiveId?.() || null;

    layout.channels.forEach((channel, index) => {
      const isActive = activeId === channel.id;

      const dx = pointer.x - channel.cx;

      const dy = pointer.y - channel.cy;

      const dist = Math.hypot(dx, dy);

      const pointerIgnite =
        pointer.alpha > 0.01 && dist < 170
          ? (1 - dist / 170) ** 1.8 * 0.62 * pointer.alpha
          : 0;

      const amount = isActive ? 1 : Math.max(ignite[index], pointerIgnite);

      const el = getChipEl?.(channel.id);

      if (el) {
        el.style.setProperty('--ignite', amount.toFixed(3));
        if (!reduceMotion && pointer.alpha > 0.05 && dist < 140) {
          const strength = (1 - dist / 140) * pointer.alpha;

          const tiltX = Math.max(
            -2,
            Math.min(2, (dx / Math.max(18, dist)) * 2 * strength),
          );

          const tiltY = Math.max(
            -2,
            Math.min(2, (dy / Math.max(18, dist)) * 2 * strength),
          );

          el.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}px`);
          el.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}px`);
        } else {
          el.style.setProperty('--tilt-x', '0px');
          el.style.setProperty('--tilt-y', '0px');
        }
      }

      if (amount > 0.015) {
        const radius = 38 + 14 * amount;

        const glow = ctx.createRadialGradient(
          channel.cx,
          channel.cy,
          8,
          channel.cx,
          channel.cy,
          radius,
        );

        glow.addColorStop(
          0,
          colorAlpha(channel.color, (dark ? 0.34 : 0.22) * amount),
        );
        glow.addColorStop(
          0.55,
          colorAlpha(channel.color, (dark ? 0.1 : 0.06) * amount),
        );
        glow.addColorStop(1, colorAlpha(channel.color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(channel.cx, channel.cy, radius, 0, Math.PI * 2);
        ctx.fill();

        if (!isActive && ignite[index] > 0.15) {
          const box = 26 + (1 - ignite[index]) * 18;

          ctx.strokeStyle = colorAlpha(channel.color, 0.3 * ignite[index]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(
            channel.cx - box,
            channel.cy - box,
            box * 2,
            box * 2,
            11,
          );
          ctx.stroke();
        }
      }
    });

    const foot = ctx.createRadialGradient(
      0.5 * width,
      height,
      8,
      0.5 * width,
      height,
      130,
    );

    foot.addColorStop(
      0,
      dark ? 'rgba(75, 125, 255, 0.12)' : 'rgba(75, 125, 255, 0.06)',
    );
    foot.addColorStop(1, 'rgba(75, 125, 255, 0)');
    ctx.fillStyle = foot;
    ctx.fillRect(0.5 * width - 140, height - 90, 280, 90);
  }

  /**
   * @param {number} now 帧时间戳
   */
  function tick(now) {
    paint(now);
    if (!reduceMotion && visible) {
      raf = window.requestAnimationFrame(tick);
    }
  }

  /** 按可见性与减少动效偏好重启动画循环 */
  function restartLoop() {
    window.cancelAnimationFrame(raf);
    lastTs = performance.now();
    if (reduceMotion || !visible) {
      paint(lastTs);

      return;
    }

    raf = window.requestAnimationFrame(tick);
  }

  /**
   * @param {PointerEvent} event 指针移动事件
   */
  function onPointerMove(event) {
    if (event.pointerType === 'touch') return;

    const rect = root.getBoundingClientRect();

    pointer.targetX = event.clientX - rect.left;
    pointer.targetY = event.clientY - rect.top;
    pointer.active =
      pointer.targetX >= 0 &&
      pointer.targetX <= rect.width &&
      pointer.targetY >= 0 &&
      pointer.targetY <= rect.height;
    if (reduceMotion) paint(performance.now());
  }

  /** 指针离开装饰区 */
  function onPointerLeave() {
    pointer.active = false;
    if (reduceMotion) paint(performance.now());
  }

  /**
   * @param {string} id 芯片 id
   */
  function enterChip(id) {
    hoverId = id;
    onActive?.(id);
    const index = layout?.channels.findIndex((c) => c.id === id) ?? -1;

    if (index >= 0) {
      bursts.push({
        channelIndex: index,
        progress: 0,
        speed: 0.95,
        tailLen: 140,
        boost: 1.25,
      });
    }
  }

  /**
   * @param {string} id 芯片 id
   */
  function leaveChip(id) {
    if (hoverId === id) {
      hoverId = null;
      onActive?.(null);
    }
  }

  const resizeObserver = new ResizeObserver(syncSize);

  resizeObserver.observe(root);
  if (hubEl instanceof HTMLElement) resizeObserver.observe(hubEl);

  syncSize();

  const host = root.parentElement;

  host?.addEventListener('pointermove', onPointerMove, { passive: true });
  host?.addEventListener('pointerleave', onPointerLeave);

  const intersection = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      restartLoop();
    },
    { threshold: 0.01 },
  );

  intersection.observe(root);

  const themeObserver = new MutationObserver(() => {
    dark = document.documentElement.classList.contains('dark');
    paint(performance.now());
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /**
   * @param {MediaQueryListEvent} event 减少动效偏好变更
   */
  function onMotionChange(event) {
    reduceMotion = event.matches;
    restartLoop();
  }

  motionQuery.addEventListener('change', onMotionChange);

  restartLoop();

  return {
    enterChip,
    leaveChip,
    destroy() {
      window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      motionQuery.removeEventListener('change', onMotionChange);
      host?.removeEventListener('pointermove', onPointerMove);
      host?.removeEventListener('pointerleave', onPointerLeave);
      onLayout(null);
    },
  };
}
