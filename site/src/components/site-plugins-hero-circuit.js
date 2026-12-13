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
 * @param {Point[]} samples 路径采样点（会被追加）
 * @param {Point} target 目标点
 * @param {number} [stepPx] 采样步长
 */
function appendLineSamples(samples, target, stepPx = 8) {
  const last = samples[samples.length - 1];

  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(target.x - last.x, target.y - last.y) / stepPx),
  );

  for (let s = 1; s <= steps; s += 1) {
    const t = s / steps;

    samples.push({
      x: last.x + (target.x - last.x) * t,
      y: last.y + (target.y - last.y) * t,
    });
  }
}

/**
 * @param {Point[]} samples 路径采样点（会被追加）
 * @param {{ enter: Point, ctrl: Point, leave: Point }} arc 二次贝塞尔弧
 */
function appendQuadraticSamples(samples, arc) {
  const { enter, ctrl, leave } = arc;

  for (let s = 1; s <= 12; s += 1) {
    const t = s / 12;

    const u = 1 - t;

    samples.push({
      x: u * u * enter.x + 2 * u * t * ctrl.x + t * t * leave.x,
      y: u * u * enter.y + 2 * u * t * ctrl.y + t * t * leave.y,
    });
  }
}

/**
 * @param {Point[]} samples 路径采样点
 * @returns {number[]} 累计弧长
 */
function buildCumulativeLength(samples) {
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

  return cumLen;
}

/**
 * @param {Point} prev 前一点
 * @param {Point} curr 拐角点
 * @param {Point} next 后一点
 * @param {number} radius 圆角半径
 * @returns {{ pathSeg: string, enter: Point, leave: Point } | null} 圆角路径片段；无法圆角时为 null
 */
function roundedCornerSeg(prev, curr, next, radius) {
  const dx0 = curr.x - prev.x;

  const dy0 = curr.y - prev.y;

  const dx1 = next.x - curr.x;

  const dy1 = next.y - curr.y;

  const len0 = Math.hypot(dx0, dy0);

  const len1 = Math.hypot(dx1, dy1);

  if (len0 < 1 || len1 < 1) return null;

  const q = Math.min(radius, 0.42 * len0, 0.42 * len1);

  const enter = {
    x: curr.x - (dx0 / len0) * q,
    y: curr.y - (dy0 / len0) * q,
  };

  const leave = {
    x: curr.x + (dx1 / len1) * q,
    y: curr.y + (dy1 / len1) * q,
  };

  const pathSeg = ` L${enter.x.toFixed(1)} ${enter.y.toFixed(1)} Q${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${leave.x.toFixed(1)} ${leave.y.toFixed(1)}`;

  return { pathSeg, enter, leave };
}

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
    const corner = roundedCornerSeg(
      verts[i - 1],
      verts[i],
      verts[i + 1],
      radius,
    );

    if (corner) {
      d += corner.pathSeg;
      appendLineSamples(samples, corner.enter);
      appendQuadraticSamples(samples, {
        enter: corner.enter,
        ctrl: verts[i],
        leave: corner.leave,
      });
    }
  }

  const end = verts[verts.length - 1];

  d += ` L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  appendLineSamples(samples, end);

  const cumLen = buildCumulativeLength(samples);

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
 * @returns {{ topX: number, midX: number, botX: number, topY: number, midY: number, botY: number, topStub: number }} 沟槽与芯片 Y 锚点
 */
function computeGutterFrame(width, height) {
  const centerX = 0.5 * width;

  const halfDemo = Math.min(450, 0.3 * width);

  const gutterStart = Math.max(38, centerX - halfDemo - 250);

  const gutterEnd = Math.max(gutterStart + 120, centerX - halfDemo - 30);

  const span = gutterEnd - gutterStart;

  const topX = Math.round(gutterStart + span * 0.86);

  const midX = Math.round(gutterStart + span * 0.14);

  const botX = Math.round(gutterStart + span * 0.48);

  const topY = Math.round(Math.max(76, 0.21 * height));

  const midY = Math.round(0.49 * height);

  const botY = Math.round(Math.min(height - 118, 0.75 * height));

  const topStub = Math.min(54, topY - 12);

  return { topX, midX, botX, topY, midY, botY, topStub };
}

/**
 * @param {number} hubCx 枢纽中心 X
 * @returns {{ busLeft0: number, busLeft1: number, busLeft2: number, busRight0: number, busRight1: number, busRight2: number }} 左右总线 X 坐标
 */
function computeBusLanes(hubCx) {
  const lane = 18;

  const nestGap = Math.round(lane * 0.75);

  const busLeft2 = Math.round(hubCx - nestGap);

  const busLeft1 = Math.round(busLeft2 - lane);

  const busLeft0 = Math.round(busLeft1 - lane);

  const busRight2 = Math.round(hubCx + nestGap);

  const busRight1 = Math.round(busRight2 + lane);

  const busRight0 = Math.round(busRight1 + lane);

  return {
    busLeft0,
    busLeft1,
    busLeft2,
    busRight0,
    busRight1,
    busRight2,
  };
}

/**
 * @param {number} width 装饰区宽度
 * @param {number} height 装饰区高度
 * @param {CircuitHub | null} hub 舞台枢纽包围盒
 * @param {ReturnType<typeof computeGutterFrame>} frame 沟槽锚点
 * @returns {ReturnType<typeof computeBusLanes> & { plugY: number, railY0: number, railY1: number, railY2: number, midJoin: number, midDiag: number }} 枢纽轨与总线坐标
 */
function computeHubRailsAndBus(width, height, hub, frame) {
  const centerX = 0.5 * width;

  const { topX, midX, botX } = frame;

  const hubLeft = hub
    ? Math.round(hub.left)
    : Math.round(centerX - Math.min(320, 0.22 * width));

  const hubRight = hub
    ? Math.round(hub.right)
    : Math.round(centerX + Math.min(320, 0.22 * width));

  const plugY = hub ? Math.round(hub.bottom) : Math.round(height - 48);

  const hubCx = Math.round((hubLeft + hubRight) * 0.5);

  const railRoom = Math.max(40, height - plugY - 6);

  const railGap = Math.max(12, Math.min(18, Math.floor(railRoom / 3.6)));

  const railY0 = Math.round(plugY + Math.min(28, railGap * 1.55));

  const railY1 = Math.round(railY0 + railGap);

  const railY2 = Math.round(Math.min(height - 6, railY1 + railGap));

  const midJoin = Math.round((botX + topX) * 0.5);

  const midDiag = Math.min(18, Math.max(10, midJoin - midX - 28));

  const bus = computeBusLanes(hubCx);

  return {
    plugY,
    railY0,
    railY1,
    railY2,
    midJoin,
    midDiag,
    ...bus,
  };
}

/**
 * @param {number} width 装饰区宽度
 * @param {number} height 装饰区高度
 * @param {CircuitHub | null} hub 舞台枢纽包围盒
 * @returns {ReturnType<typeof computeGutterFrame> & ReturnType<typeof computeHubRailsAndBus> & { width: number, height: number, rightTopX: number, rightMidX: number, rightBotX: number, rightMidJoin: number }} 完整布局锚点
 */
function computeLayoutAnchors(width, height, hub) {
  const frame = computeGutterFrame(width, height);

  const rails = computeHubRailsAndBus(width, height, hub, frame);

  const { topX, midX, botX } = frame;

  const { midJoin } = rails;

  return {
    width,
    height,
    ...frame,
    ...rails,
    rightTopX: width - topX,
    rightMidX: width - midX,
    rightBotX: width - botX,
    rightMidJoin: width - midJoin,
  };
}

/**
 * @param {ReturnType<typeof computeLayoutAnchors>} a 布局锚点
 * @returns {Record<string, { cx: number, cy: number, verts: Point[] }>} 槽位到路径顶点的映射
 */
function buildSlotMap(a) {
  const { width, topX, midX, botX, topY, midY, botY, plugY } = a;

  const {
    railY0,
    railY1,
    railY2,
    midJoin,
    midDiag,
    busLeft0,
    busLeft1,
    busLeft2,
    busRight0,
    busRight1,
    busRight2,
    topStub,
    rightTopX,
    rightMidX,
    rightBotX,
    rightMidJoin,
  } = a;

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

  return {
    sheets: { cx: topX, cy: topY, verts: topVerts },
    docs: { cx: midX, cy: midY, verts: midVerts },
    slides: { cx: botX, cy: botY, verts: botVerts },
    bases: { cx: rightTopX, cy: topY, verts: rightTopVerts },
    boards: { cx: rightMidX, cy: midY, verts: rightMidVerts },
    pdf: { cx: rightBotX, cy: botY, verts: rightBotVerts },
  };
}

/**
 * @param {CircuitProduct[]} products 芯片产品列表
 * @param {ReturnType<typeof buildSlotMap>} slots 槽位定义
 * @returns {CircuitChannel[]} 通道列表
 */
function channelsFromProducts(products, slots) {
  return products.map((product) => {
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
}

/**
 * @param {ReturnType<typeof computeLayoutAnchors>} a 布局锚点
 * @returns {{ auxPaths: string[], vias: Point[] }} 辅助路径与过孔
 */
function buildAuxAndVias(a) {
  const {
    width,
    topX,
    midX,
    botX,
    topY,
    midY,
    botY,
    topStub,
    rightTopX,
    rightMidX,
    rightBotX,
  } = a;

  /**
   * @param {Point[]} pts 左侧点列
   * @returns {Point[]} 水平镜像后的点列
   */
  const mirror = (pts) => pts.map((p) => ({ x: width - p.x, y: p.y }));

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

  return { auxPaths, vias };
}

/**
 * @param {number} width 装饰区宽度
 * @param {number} height 装饰区高度
 * @param {CircuitProduct[]} products 芯片产品列表
 * @param {CircuitHub | null} [hub] 舞台枢纽包围盒
 * @returns {CircuitLayout | null} 布局；过小时为 null
 */
export function buildCircuitLayout(width, height, products, hub = null) {
  if (width < 900 || height < 260) return null;

  const anchors = computeLayoutAnchors(width, height, hub);

  const slots = buildSlotMap(anchors);

  const channels = channelsFromProducts(products, slots);

  const { auxPaths, vias } = buildAuxAndVias(anchors);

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
 * 画布绘制环境
 * @typedef {{
 *   ctx: CanvasRenderingContext2D,
 *   dark: boolean,
 * }} CanvasDrawEnv
 */

/**
 * @typedef {{
 *   root: HTMLElement,
 *   canvas: HTMLCanvasElement,
 *   products: CircuitProduct[],
 *   onLayout: (layout: CircuitLayout | null) => void,
 *   getHub?: () => CircuitHub | null,
 *   hubEl?: HTMLElement | null,
 *   getChipEl?: (id: string) => HTMLElement | SVGGElement | null | undefined,
 *   getActiveId?: () => string | null | undefined,
 *   onActive?: (id: string | null) => void,
 *   layout: CircuitLayout | null,
 *   raf: number,
 *   visible: boolean,
 *   reduceMotion: boolean,
 *   dark: boolean,
 *   lastTs: number,
 *   pointer: {
 *     targetX: number,
 *     targetY: number,
 *     x: number,
 *     y: number,
 *     active: boolean,
 *     alpha: number,
 *   },
 *   bursts: {
 *     channelIndex: number,
 *     progress: number,
 *     speed: number,
 *     tailLen: number,
 *     boost: number,
 *   }[],
 *   hoverId: string | null,
 *   ctx: CanvasRenderingContext2D | null,
 * }} HeroCircuitRuntime
 */

/**
 * @param {Omit<HeroCircuitRuntime, 'layout' | 'raf' | 'visible' | 'reduceMotion' | 'dark' | 'lastTs' | 'pointer' | 'bursts' | 'hoverId' | 'ctx'>} options 运行时初始选项
 * @returns {HeroCircuitRuntime} 电路运行时状态
 */
function createHeroCircuitRuntime(options) {
  const ctx = options.canvas.getContext('2d');

  return {
    ...options,
    layout: null,
    raf: 0,
    visible: true,
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    dark: document.documentElement.classList.contains('dark'),
    lastTs: performance.now(),
    pointer: {
      targetX: 0,
      targetY: 0,
      x: 0,
      y: 0,
      active: false,
      alpha: 0,
    },
    bursts: [],
    hoverId: null,
    ctx,
  };
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function syncCircuitSize(rt) {
  const width = Math.max(1, rt.root.clientWidth);

  const height = Math.max(1, rt.root.clientHeight);

  const hub = rt.getHub?.() ?? null;

  const next = buildCircuitLayout(width, height, rt.products, hub);

  rt.layout = next;
  rt.onLayout(next);

  if (next) {
    const hubCx = hub ? (hub.left + hub.right) * 0.5 : 0.5 * next.width;

    const hubCy = hub ? hub.bottom : 0.5 * next.height;

    rt.pointer.targetX = hubCx;
    rt.pointer.targetY = hubCy;
    if (!rt.pointer.active) {
      rt.pointer.x = rt.pointer.targetX;
      rt.pointer.y = rt.pointer.targetY;
    }
  }
}

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {CircuitChannel} channel 待绘制通道
 * @param {{ a: number, b: number, t: number }} step 尾迹小段
 * @param {number} fade 透明度系数
 */
function strokeTrailStep(env, channel, step, fade) {
  const { ctx, dark } = env;

  const { a, b, t } = step;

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

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {CircuitChannel} channel 待绘制通道
 * @param {{ head: number, tail: number, fade: number }} span 尾迹区间
 */
function drawTrailSegments(env, channel, span) {
  const { head, tail, fade } = span;

  const start = Math.max(0, head - tail);

  const end = Math.min(channel.totalLen, head);

  if (end <= start + 1) return;

  const step = (end - start) / 22;

  env.ctx.lineCap = 'round';
  env.ctx.lineJoin = 'round';

  for (let i = 0; i < 22; i += 1) {
    const a = start + i * step;

    const b = a + step;

    const t = (i + 0.5) / 22;

    strokeTrailStep(env, channel, { a, b, t }, fade);
  }
}

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {CircuitChannel} channel 待绘制通道
 * @param {number} head 尾迹头部沿路径距离
 * @param {number} fade 透明度系数
 */
function drawTrailTip(env, channel, head, fade) {
  const { ctx } = env;

  if (head < 0 || head > channel.totalLen) return;

  const tip = sampleAt(channel.samples, channel.cumLen, head);

  const glow = ctx.createRadialGradient(tip.x, tip.y, 0.4, tip.x, tip.y, 7.5);

  glow.addColorStop(0, `rgba(255, 255, 255, ${0.7 * fade})`);
  glow.addColorStop(0.35, colorAlpha(channel.color, 0.55 * fade));
  glow.addColorStop(1, colorAlpha(channel.color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 7.5, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {CircuitChannel} channel 待绘制通道
 * @param {{ head: number, tail: number, boost?: number }} opts 尾迹参数
 */
function drawTrail(rt, channel, opts) {
  const { ctx, layout, dark } = rt;

  if (!ctx || !layout) return;

  const { head, tail, boost = 1 } = opts;

  const fade = Math.min(
    1,
    Math.min(1, head / 56) *
      Math.min(1, Math.max(0, (channel.totalLen + tail - head) / 72)) *
      boost,
  );

  if (fade <= 0.01) return;

  const env = { ctx, dark };

  drawTrailSegments(env, channel, { head, tail, fade });
  drawTrailTip(env, channel, head, fade);
}

/**
 * @param {CircuitChannel[]} channels 通道列表
 * @param {HeroCircuitRuntime['pointer']} pointer 指针状态
 * @returns {string} 最近通道色或默认蓝
 */
function nearestChannelColor(channels, pointer) {
  let nearColor = '#4B7DFF';

  let nearDist = Infinity;

  for (const channel of channels) {
    const d = Math.hypot(pointer.x - channel.cx, pointer.y - channel.cy);

    if (d < nearDist) {
      nearDist = d;
      nearColor = channel.color;
    }
  }

  return nearDist < 260 ? nearColor : '#4B7DFF';
}

/**
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {HeroCircuitRuntime['pointer']} pointer 指针状态
 * @param {string} tint 高亮色
 * @param {boolean} dark 是否暗色主题
 */
function paintPointerHalo(ctx, pointer, tint, dark) {
  const halo = ctx.createRadialGradient(
    pointer.x,
    pointer.y,
    4,
    pointer.x,
    pointer.y,
    175,
  );

  halo.addColorStop(0, colorAlpha(tint, (dark ? 0.13 : 0.075) * pointer.alpha));
  halo.addColorStop(
    0.55,
    colorAlpha(tint, (dark ? 0.045 : 0.025) * pointer.alpha),
  );
  halo.addColorStop(1, colorAlpha(tint, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 175, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {{ width: number, height: number }} size 装饰区尺寸
 * @param {HeroCircuitRuntime['pointer']} pointer 指针状态
 * @param {string} tint 高亮色
 */
function paintPointerGridDots(env, size, pointer, tint) {
  const { ctx, dark } = env;

  const { width, height } = size;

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

      if (dist < 148) {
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
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {CircuitChannel[]} channels 通道列表
 * @param {HeroCircuitRuntime['pointer']} pointer 指针状态
 * @param {boolean} dark 是否暗色主题
 */
function paintPointerRouteHighlight(ctx, channels, pointer, dark) {
  ctx.lineCap = 'round';

  for (const channel of channels) {
    const { samples } = channel;

    for (let i = 0; i < samples.length - 1; i += 1) {
      const mx = (samples[i].x + samples[i + 1].x) * 0.5;

      const my = (samples[i].y + samples[i + 1].y) * 0.5;

      const dist = Math.hypot(mx - pointer.x, my - pointer.y);

      if (dist < 135) {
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
  }
}

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {Point[]} vias 过孔位置
 * @param {HeroCircuitRuntime['pointer']} pointer 指针状态
 * @param {string} tint 高亮色
 */
function paintPointerVias(env, vias, pointer, tint) {
  const { ctx, dark } = env;

  for (const via of vias) {
    const dist = Math.hypot(via.x - pointer.x, via.y - pointer.y);

    if (dist < 145) {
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
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function paintPointerLayer(rt) {
  const { ctx, layout, pointer, dark } = rt;

  if (!ctx || !layout || pointer.alpha <= 0.01) return;

  const env = { ctx, dark };

  const tint = nearestChannelColor(layout.channels, pointer);

  paintPointerHalo(ctx, pointer, tint, dark);
  paintPointerGridDots(env, layout, pointer, tint);
  paintPointerRouteHighlight(ctx, layout.channels, pointer, dark);
  paintPointerVias(env, layout.vias, pointer, tint);
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {number} t 秒级时间
 * @param {(channel: CircuitChannel, head: number, tail: number, boost: number) => void} trail 尾迹绘制回调
 * @returns {number[]} 各通道点燃强度
 */
function runMotionCycles(rt, t, trail) {
  const ignite = rt.layout.channels.map(() => 0);

  rt.layout.channels.forEach((channel, index) => {
    const cycle = (t / 6.2 + channel.phase) % 1;

    if (cycle < 0.62) {
      const u = cycle / 0.62;

      const eased = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;

      const head = eased * (channel.totalLen + 128);

      trail(channel, head, 128, 1);
      const pastChip = head - channel.chipDist;

      if (pastChip > -24 && pastChip < 110) {
        const pulse = Math.sin(((pastChip + 24) / 134) * Math.PI);

        ignite[index] = Math.max(ignite[index], pulse * pulse);
      }
    }
  });

  return ignite;
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {number} dt 帧间隔秒
 * @param {number[]} ignite 各通道点燃强度（会被就地更新）
 * @param {(channel: CircuitChannel, head: number, tail: number, boost: number) => void} trail 尾迹绘制回调
 */
function advanceBursts(rt, dt, ignite, trail) {
  const nextBursts = [];

  for (const burst of rt.bursts) {
    const channel = rt.layout.channels[burst.channelIndex];

    if (channel) {
      burst.progress += dt * burst.speed;
      if (burst.progress < 1) {
        const head =
          channel.chipDist +
          burst.progress *
            (channel.totalLen - channel.chipDist + burst.tailLen);

        trail(channel, head, burst.tailLen, burst.boost);
        if (burst.progress < 0.25) {
          ignite[burst.channelIndex] = Math.max(
            ignite[burst.channelIndex],
            1 - burst.progress / 0.25,
          );
        }

        nextBursts.push(burst);
      }
    }
  }

  rt.bursts = nextBursts;
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {CircuitChannel} channel 待更新通道
 * @param {{ index: number, activeId: string | null, ignite: number[] }} chip 芯片状态
 * @returns {{ amount: number, isActive: boolean }} 点燃量与是否激活
 */
function updateChipDom(rt, channel, chip) {
  const { index, activeId, ignite } = chip;

  const isActive = activeId === channel.id;

  const dx = rt.pointer.x - channel.cx;

  const dy = rt.pointer.y - channel.cy;

  const dist = Math.hypot(dx, dy);

  const pointerIgnite =
    rt.pointer.alpha > 0.01 && dist < 170
      ? (1 - dist / 170) ** 1.8 * 0.62 * rt.pointer.alpha
      : 0;

  const amount = isActive ? 1 : Math.max(ignite[index], pointerIgnite);

  const el = rt.getChipEl?.(channel.id);

  if (el) {
    el.style.setProperty('--ignite', amount.toFixed(3));
    if (!rt.reduceMotion && rt.pointer.alpha > 0.05 && dist < 140) {
      const strength = (1 - dist / 140) * rt.pointer.alpha;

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

  return { amount, isActive };
}

/**
 * @param {CanvasDrawEnv} env 画布环境
 * @param {CircuitChannel} channel 待绘制通道
 * @param {{ amount: number, isActive: boolean, igniteVal: number }} chip 芯片发光状态
 */
function paintChipGlow(env, channel, chip) {
  const { ctx, dark } = env;

  const { amount, isActive, igniteVal } = chip;

  if (amount <= 0.015) return;

  const radius = 38 + 14 * amount;

  const radial = ctx.createRadialGradient(
    channel.cx,
    channel.cy,
    8,
    channel.cx,
    channel.cy,
    radius,
  );

  radial.addColorStop(
    0,
    colorAlpha(channel.color, (dark ? 0.34 : 0.22) * amount),
  );
  radial.addColorStop(
    0.55,
    colorAlpha(channel.color, (dark ? 0.1 : 0.06) * amount),
  );
  radial.addColorStop(1, colorAlpha(channel.color, 0));
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(channel.cx, channel.cy, radius, 0, Math.PI * 2);
  ctx.fill();

  if (!isActive && igniteVal > 0.15) {
    const box = 26 + (1 - igniteVal) * 18;

    ctx.strokeStyle = colorAlpha(channel.color, 0.3 * igniteVal);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(channel.cx - box, channel.cy - box, box * 2, box * 2, 11);
    ctx.stroke();
  }
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {string | null} activeId 当前激活芯片 id
 * @param {number[]} ignite 各通道点燃强度
 */
function paintChannelChips(rt, activeId, ignite) {
  const { ctx, layout, dark } = rt;

  if (!ctx || !layout) return;

  const env = { ctx, dark };

  layout.channels.forEach((channel, index) => {
    const chipCtx = { index, activeId, ignite };

    const { amount, isActive } = updateChipDom(rt, channel, chipCtx);

    paintChipGlow(env, channel, {
      amount,
      isActive,
      igniteVal: ignite[index],
    });
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {number} width 装饰区宽度
 * @param {number} height 装饰区高度
 * @param {boolean} dark 是否暗色主题
 */
function paintFootGlow(ctx, width, height, dark) {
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
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function syncCanvasTransform(rt) {
  const { canvas, ctx, layout } = rt;

  if (!ctx || !layout) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const bw = Math.round(layout.width * dpr);

  const bh = Math.round(layout.height * dpr);

  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function stepPointer(rt) {
  rt.pointer.x += (rt.pointer.targetX - rt.pointer.x) * 0.16;
  rt.pointer.y += (rt.pointer.targetY - rt.pointer.y) * 0.16;
  rt.pointer.alpha += (Number(rt.pointer.active) - rt.pointer.alpha) * 0.12;
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {number} now 帧时间戳
 */
function paintHeroCircuit(rt, now) {
  const { ctx, layout } = rt;

  if (!ctx || !layout) return;

  const dt = Math.min(0.05, Math.max(0, (now - rt.lastTs) * 0.001));

  rt.lastTs = now;
  const t = now * 0.001;

  syncCanvasTransform(rt);
  stepPointer(rt);

  const { width, height } = layout;

  ctx.clearRect(0, 0, width, height);

  paintPointerLayer(rt);

  /** @type {number[]} */
  let ignite = layout.channels.map(() => 0);

  const trail = (channel, head, tailLen, boost) =>
    drawTrail(rt, channel, { head, tail: tailLen, boost });

  if (!rt.reduceMotion) {
    ignite = runMotionCycles(rt, t, trail);
    advanceBursts(rt, dt, ignite, trail);
  }

  const activeId = rt.hoverId || rt.getActiveId?.() || null;

  paintChannelChips(rt, activeId, ignite);
  paintFootGlow(ctx, width, height, rt.dark);
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {number} now 帧时间戳
 */
function tickHeroCircuit(rt, now) {
  paintHeroCircuit(rt, now);
  if (!rt.reduceMotion && rt.visible) {
    rt.raf = window.requestAnimationFrame((ts) => tickHeroCircuit(rt, ts));
  }
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function restartHeroLoop(rt) {
  window.cancelAnimationFrame(rt.raf);
  rt.lastTs = performance.now();
  if (rt.reduceMotion || !rt.visible) {
    paintHeroCircuit(rt, rt.lastTs);

    return;
  }

  rt.raf = window.requestAnimationFrame((ts) => tickHeroCircuit(rt, ts));
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {PointerEvent} event 指针事件
 */
function onHeroPointerMove(rt, event) {
  if (event.pointerType === 'touch') return;

  const rect = rt.root.getBoundingClientRect();

  rt.pointer.targetX = event.clientX - rect.left;
  rt.pointer.targetY = event.clientY - rect.top;
  rt.pointer.active =
    rt.pointer.targetX >= 0 &&
    rt.pointer.targetX <= rect.width &&
    rt.pointer.targetY >= 0 &&
    rt.pointer.targetY <= rect.height;
  if (rt.reduceMotion) paintHeroCircuit(rt, performance.now());
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 */
function onHeroPointerLeave(rt) {
  rt.pointer.active = false;
  if (rt.reduceMotion) paintHeroCircuit(rt, performance.now());
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {string} id 芯片 id
 */
function enterHeroChip(rt, id) {
  rt.hoverId = id;
  rt.onActive?.(id);
  const index = rt.layout?.channels.findIndex((c) => c.id === id) ?? -1;

  if (index >= 0) {
    rt.bursts.push({
      channelIndex: index,
      progress: 0,
      speed: 0.95,
      tailLen: 140,
      boost: 1.25,
    });
  }
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {string} id 芯片 id
 */
function leaveHeroChip(rt, id) {
  if (rt.hoverId === id) {
    rt.hoverId = null;
    rt.onActive?.(null);
  }
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @returns {{ resizeObserver: ResizeObserver, intersection: IntersectionObserver, themeObserver: MutationObserver, motionQuery: MediaQueryList, onMotionChange: (event: MediaQueryListEvent) => void, host: HTMLElement | null, onMove: (event: PointerEvent) => void, onLeave: () => void }} 可卸载的监听句柄
 */
function attachHeroCircuit(rt) {
  const resizeObserver = new ResizeObserver(() => syncCircuitSize(rt));

  resizeObserver.observe(rt.root);
  if (rt.hubEl instanceof HTMLElement) resizeObserver.observe(rt.hubEl);

  syncCircuitSize(rt);

  const host = rt.root.parentElement;

  const onMove = (event) => onHeroPointerMove(rt, event);

  const onLeave = () => onHeroPointerLeave(rt);

  host?.addEventListener('pointermove', onMove, { passive: true });
  host?.addEventListener('pointerleave', onLeave);

  const intersection = new IntersectionObserver(
    (entries) => {
      rt.visible = entries[0]?.isIntersecting ?? true;
      restartHeroLoop(rt);
    },
    { threshold: 0.01 },
  );

  intersection.observe(rt.root);

  const themeObserver = new MutationObserver(() => {
    rt.dark = document.documentElement.classList.contains('dark');
    paintHeroCircuit(rt, performance.now());
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const onMotionChange = (event) => {
    rt.reduceMotion = event.matches;
    restartHeroLoop(rt);
  };

  motionQuery.addEventListener('change', onMotionChange);

  restartHeroLoop(rt);

  return {
    resizeObserver,
    intersection,
    themeObserver,
    motionQuery,
    onMotionChange,
    host,
    onMove,
    onLeave,
  };
}

/**
 * @param {HeroCircuitRuntime} rt 电路运行时
 * @param {ReturnType<typeof attachHeroCircuit>} handles 挂载时返回的句柄
 */
function detachHeroCircuit(rt, handles) {
  window.cancelAnimationFrame(rt.raf);
  handles.resizeObserver.disconnect();
  handles.intersection.disconnect();
  handles.themeObserver.disconnect();
  handles.motionQuery.removeEventListener('change', handles.onMotionChange);
  handles.host?.removeEventListener('pointermove', handles.onMove);
  handles.host?.removeEventListener('pointerleave', handles.onLeave);
  rt.onLayout(null);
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
  const rt = createHeroCircuitRuntime(options);

  const handles = attachHeroCircuit(rt);

  return {
    enterChip: (id) => enterHeroChip(rt, id),
    leaveChip: (id) => leaveHeroChip(rt, id),
    destroy: () => detachHeroCircuit(rt, handles),
  };
}
