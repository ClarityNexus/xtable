<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const LABEL = 'XTable';

const rootEl = ref(null);

const canvasEl = ref(null);

const textEl = ref(null);

/** @type {AbortController | null} */
let abort = null;

/** @type {ResizeObserver | null} */
let resizeObserver = null;

/** @type {IntersectionObserver | null} */
let visibilityObserver = null;

/** @type {number} */
let raf = 0;

/** @type {number} */
let lastTs = 0;

/** @type {boolean} */
let visible = false;

/** @type {boolean} */
let fontsReady = false;

/** @type {string} */
let layoutKey = '';

/**
 * @typedef {{
 *   x: number,
 *   y: number,
 *   homeX: number,
 *   homeY: number,
 *   vx: number,
 *   vy: number,
 *   radius: number,
 *   color: string
 * }} Particle
 */

/** @type {Particle[]} */
let particles = [];

const pointer = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  radius: 100,
  active: false,
};

/** @type {number} */
let pointerStamp = 0;

/** @type {number} */
let surfaceW = 0;

/** @type {number} */
let surfaceH = 0;

/**
 * @returns {boolean} 是否开启减少动效
 */
function reduceMotion() {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(forced-colors: active)').matches
  );
}

/**
 * @param {Particle} particle 粒子
 * @param {number} maxFlee 最大偏离
 */
function clampParticleFlee(particle, maxFlee) {
  const ox = particle.x - particle.homeX;

  const oy = particle.y - particle.homeY;

  const away = Math.hypot(ox, oy);

  if (away <= maxFlee) return;

  const scale = maxFlee / away;

  particle.x = particle.homeX + ox * scale;
  particle.y = particle.homeY + oy * scale;
  const radial = (particle.vx * ox + particle.vy * oy) / away;

  if (radial > 0) {
    particle.vx -= (ox / away) * radial;
    particle.vy -= (oy / away) * radial;
  }
}

/**
 * @param {Particle} particle 粒子
 * @param {typeof pointer} tip 指针状态
 * @param {number} tipVx 指针水平速度
 * @param {number} tipVy 指针垂直速度
 * @returns {boolean} 该粒子是否仍在运动
 */
function settleParticle(particle, tip, tipVx, tipVy) {
  if (
    Math.hypot(particle.x - particle.homeX, particle.y - particle.homeY) <
      0.08 &&
    Math.hypot(particle.vx, particle.vy) < 0.5
  ) {
    particle.x = particle.homeX;
    particle.y = particle.homeY;
    particle.vx = 0;
    particle.vy = 0;

    return false;
  }

  return (
    !tip.active ||
    Math.hypot(particle.vx, particle.vy) >= 0.5 ||
    Math.hypot(tipVx, tipVy) >= 0.5
  );
}

/**
 * @param {Particle} particle 粒子
 * @param {{ tip: typeof pointer, tipVx: number, tipVy: number, step: number }} motion 积分参数
 */
function integrateParticle(particle, motion) {
  const { tip, tipVx, tipVy, step } = motion;

  let ax = (particle.homeX - particle.x) * 180 - particle.vx * 18;

  let ay = (particle.homeY - particle.y) * 180 - particle.vy * 18;

  const dx = particle.x - tip.x;

  const dy = particle.y - tip.y;

  const dist = Math.hypot(dx, dy);

  if (tip.active && dist < tip.radius) {
    const falloff = (1 - dist / tip.radius) ** 2;

    const ux =
      dist > 0.01 ? dx / dist : Math.cos(particle.homeX + particle.homeY);

    const uy =
      dist > 0.01 ? dy / dist : Math.sin(particle.homeX + particle.homeY);

    ax += (ux * 6000 + tipVx * 8) * falloff;
    ay += (uy * 6000 + tipVy * 8) * falloff;
  }

  particle.vx += ax * step;
  particle.vy += ay * step;
  particle.x += particle.vx * step;
  particle.y += particle.vy * step;
}

/**
 * @param {Particle[]} items 粒子列表
 * @param {typeof pointer} tip 指针状态
 * @param {number} dt 帧间隔秒
 * @returns {boolean} 是否仍需继续动画
 */
function stepParticles(items, tip, dt) {
  const slice = Math.min(Math.max(dt, 0), 0.05);

  if (!slice) return false;

  const steps = Math.ceil(slice * 120);

  const motion = {
    tip,
    tipVx: Math.max(-1800, Math.min(1800, tip.vx)),
    tipVy: Math.max(-1800, Math.min(1800, tip.vy)),
    step: slice / steps,
  };

  const maxFlee = Math.max(36, tip.radius * 0.72);

  let moving = false;

  for (const particle of items) {
    for (let i = 0; i < steps; i += 1) integrateParticle(particle, motion);

    clampParticleFlee(particle, maxFlee);
    if (settleParticle(particle, tip, motion.tipVx, motion.tipVy)) {
      moving = true;
    }
  }

  return moving;
}

/**
 * 清空画布并绘制当前粒子
 */
function paint() {
  const canvas = canvasEl.value;

  if (!canvas) return;

  const ctx = canvas.getContext('2d');

  if (!ctx) return;

  ctx.clearRect(0, 0, surfaceW, surfaceH);
  for (const particle of particles) {
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 取消动画帧并重置指针速度状态
 */
function stopLoop() {
  cancelAnimationFrame(raf);
  raf = 0;
  lastTs = 0;
  pointer.active = false;
  pointer.vx = 0;
  pointer.vy = 0;
}

/**
 * @param {number} time 动画时间戳
 */
function tick(time) {
  raf = 0;
  const dt = lastTs ? (time - lastTs) / 1000 : 1 / 60;

  lastTs = time;
  const damp = Math.exp(-14 * Math.min(dt, 0.05));

  pointer.vx *= damp;
  pointer.vy *= damp;
  const moving = stepParticles(particles, pointer, dt);

  paint();
  if (moving) raf = requestAnimationFrame(tick);
  else lastTs = 0;
}

/**
 * 在可见且未降级动效时启动粒子动画循环
 */
function startLoop() {
  if (
    raf ||
    !visible ||
    document.hidden ||
    reduceMotion() ||
    !particles.length
  ) {
    return;
  }

  raf = requestAnimationFrame(tick);
}

/**
 * @param {CanvasRenderingContext2D} ox 离屏上下文
 * @param {{
 *   style: CSSStyleDeclaration,
 *   width: number,
 *   baseline: number,
 *   letterSpacing: number,
 *   supportsLetter: boolean
 * }} opts 绘制参数
 */
function drawLabel(ox, opts) {
  const { style, width, baseline, letterSpacing, supportsLetter } = opts;

  ox.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ox.textBaseline = 'alphabetic';
  if (supportsLetter) ox.letterSpacing = `${letterSpacing}px`;

  const metrics = ox.measureText(LABEL);

  const textWidth =
    metrics.width + (supportsLetter ? 0 : letterSpacing * LABEL.length);

  let cursor = (width - textWidth) / 2;

  if (supportsLetter) {
    ox.fillText(LABEL, cursor, baseline);

    return;
  }

  for (const ch of LABEL) {
    ox.fillText(ch, cursor, baseline);
    cursor += ox.measureText(ch).width + letterSpacing;
  }
}

/**
 * @param {{
 *   data: Uint8ClampedArray,
 *   width: number,
 *   height: number,
 *   textTop: number,
 *   lineHeight: number,
 *   gap: number,
 *   radius: number
 * }} opts 采样参数
 * @returns {Particle[]} 粒子列表
 */
function sampleParticles(opts) {
  const { data, width, height, textTop, lineHeight, gap, radius } = opts;

  /** @type {Particle[]} */
  const next = [];

  for (let y = 0; y < height; y += gap) {
    for (let x = gap / 2; x < width; x += gap) {
      const i = (y * width + x) * 4;

      const fade = Math.max(
        0,
        Math.min(1, (0.95 - (y - textTop) / lineHeight) / 0.75),
      );

      const alpha = (data[i + 3] / 255) * fade;

      if (alpha >= 0.025) {
        next.push({
          x,
          y,
          homeX: x,
          homeY: y,
          vx: 0,
          vy: 0,
          radius,
          color: `rgba(${data[i]}, ${data[i + 1]}, ${data[i + 2]}, ${alpha.toFixed(3)})`,
        });
      }
    }
  }

  return next;
}

/**
 * @param {CanvasRenderingContext2D} ox 离屏上下文
 * @param {HTMLElement} root 字标根节点
 * @param {number} width 画布宽
 * @param {number} height 画布高
 */
function fillWordmarkGradient(ox, root, width, height) {
  ox.globalCompositeOperation = 'source-in';
  const rootStyle = getComputedStyle(root);

  const gradient = ox.createLinearGradient(0, 0, width, height * 0.18);

  gradient.addColorStop(
    0.1,
    rootStyle.getPropertyValue('--foot-accent').trim() || '#2457d6',
  );
  gradient.addColorStop(
    0.45,
    rootStyle.getPropertyValue('--foot-accent-glow').trim() || '#7aa2ff',
  );
  gradient.addColorStop(
    0.8,
    rootStyle.getPropertyValue('--foot-lilac').trim() || '#e4d3f8',
  );
  ox.fillStyle = gradient;
  ox.fillRect(0, 0, width, height);
}

/**
 * @param {HTMLCanvasElement} canvas 目标画布
 * @param {DOMRect} rect canvas 矩形
 * @param {number} dpr 设备像素比
 * @returns {{ ox: CanvasRenderingContext2D, off: HTMLCanvasElement, width: number, height: number } | null} 离屏上下文
 */
function prepareSurfaces(canvas, rect, dpr) {
  const { width, height } = rect;

  surfaceW = width;
  surfaceH = height;
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d');

  if (!ctx) return null;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const off = document.createElement('canvas');

  off.width = Math.ceil(width);
  off.height = Math.ceil(height);
  const ox = off.getContext('2d', { willReadFrequently: true });

  if (!ox) return null;

  return { ox, off, width, height };
}

/**
 * @param {DOMRect} rect canvas 矩形
 * @param {number} dpr 设备像素比
 * @returns {{ data: Uint8ClampedArray, style: CSSStyleDeclaration, textTop: number, width: number, height: number } | null} 采样表面
 */
function paintWordmarkSurface(rect, dpr) {
  const root = rootEl.value;

  const canvas = canvasEl.value;

  const text = textEl.value;

  if (!root || !canvas || !text) return null;

  const surfaces = prepareSurfaces(canvas, rect, dpr);

  if (!surfaces) return null;

  const { ox, off, width, height } = surfaces;

  const style = getComputedStyle(text);

  const textTop = text.getBoundingClientRect().top - rect.top;

  ox.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const metrics = ox.measureText(LABEL);

  const baseline =
    textTop +
    (parseFloat(style.lineHeight) -
      metrics.fontBoundingBoxAscent -
      metrics.fontBoundingBoxDescent) /
      2 +
    metrics.fontBoundingBoxAscent;

  drawLabel(ox, {
    style,
    width,
    baseline,
    letterSpacing: parseFloat(style.letterSpacing) || 0,
    supportsLetter: typeof ox.letterSpacing === 'string',
  });
  fillWordmarkGradient(ox, root, width, height);

  return {
    data: ox.getImageData(0, 0, off.width, off.height).data,
    style,
    textTop,
    width: off.width,
    height: off.height,
  };
}

/**
 * 按字标布局重采样粒子并刷新画布；尺寸未变时跳过
 */
function rebuild() {
  const root = rootEl.value;

  const canvas = canvasEl.value;

  const text = textEl.value;

  if (!root || !canvas || !text || !visible || !fontsReady || reduceMotion()) {
    return;
  }

  const rect = canvas.getBoundingClientRect();

  const style = getComputedStyle(text);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const key = `${rect.width}:${rect.height}:${dpr}:${style.fontSize}:${style.fontFamily}`;

  if (!rect.width || !rect.height || key === layoutKey) return;

  stopLoop();
  layoutKey = key;

  const surface = paintWordmarkSurface(rect, dpr);

  if (!surface) return;

  const fontSize = parseFloat(surface.style.fontSize);

  particles = sampleParticles({
    data: surface.data,
    width: surface.width,
    height: surface.height,
    textTop: surface.textTop,
    lineHeight: parseFloat(surface.style.lineHeight),
    gap: fontSize < 180 ? 4 : 6,
    radius: fontSize < 180 ? 1.05 : 1.3,
  });
  pointer.radius = Math.max(65, Math.min(125, fontSize * 0.38));
  paint();
  root.toggleAttribute('data-ready', particles.length > 0);
}

/**
 * @param {PointerEvent} event 指针移动事件
 */
function onPointerMove(event) {
  if (event.pointerType === 'touch' || reduceMotion() || !visible) return;

  const canvas = canvasEl.value;

  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();

  const x = event.clientX - rect.left;

  const y = event.clientY - rect.top;

  const now = performance.now();

  const dt = Math.max((now - pointerStamp) / 1000, 1 / 120);

  const tracked = pointer.active && now - pointerStamp < 100;

  pointer.vx = tracked
    ? Math.max(-1800, Math.min(1800, (x - pointer.x) / dt))
    : 0;
  pointer.vy = tracked
    ? Math.max(-1800, Math.min(1800, (y - pointer.y) / dt))
    : 0;
  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
  pointerStamp = now;
  startLoop();
}

/**
 * 指针离开画布时清除跟踪并让粒子回落
 */
function onPointerLeave() {
  pointer.active = false;
  pointer.vx = 0;
  pointer.vy = 0;
  startLoop();
}

/**
 * 偏好动效变化时停环；未降级则重建字标粒子
 */
function onMotionChange() {
  stopLoop();
  rootEl.value?.removeAttribute('data-ready');
  layoutKey = '';
  if (!reduceMotion()) rebuild();
}

/**
 * @param {HTMLElement} root 字标根节点
 * @param {AbortSignal} signal 卸载信号
 */
function bindWordmarkEvents(root, signal) {
  root.addEventListener('pointermove', onPointerMove, {
    passive: true,
    signal,
  });
  root.addEventListener('pointerleave', onPointerLeave, {
    passive: true,
    signal,
  });
  root.addEventListener('pointercancel', onPointerLeave, {
    passive: true,
    signal,
  });
  window.addEventListener('blur', onPointerLeave, { signal });
  window.addEventListener('scroll', onPointerLeave, { passive: true, signal });
  root.closest('.site-main')?.addEventListener('scroll', onPointerLeave, {
    passive: true,
    signal,
  });
  window.addEventListener('resize', rebuild, { passive: true, signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stopLoop();
      else startLoop();
    },
    { signal },
  );

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const forced = window.matchMedia('(forced-colors: active)');

  motion.addEventListener('change', onMotionChange, { signal });
  forced.addEventListener('change', onMotionChange, { signal });
}

onMounted(() => {
  abort = new AbortController();
  const { signal } = abort;

  const root = rootEl.value;

  if (!root) return;

  bindWordmarkEvents(root, signal);

  resizeObserver = new ResizeObserver(rebuild);
  resizeObserver.observe(root);

  if (typeof IntersectionObserver === 'function') {
    visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) {
        rebuild();
        startLoop();
      } else {
        stopLoop();
      }
    });
    visibilityObserver.observe(root);
  }

  document.fonts.ready
    .then(() => {
      if (signal.aborted) return undefined;

      fontsReady = true;
      rebuild();

      return undefined;
    })
    .catch(() => undefined);
});

onBeforeUnmount(() => {
  stopLoop();
  abort?.abort();
  resizeObserver?.disconnect();
  visibilityObserver?.disconnect();
  rootEl.value?.removeAttribute('data-ready');
});
</script>

<template>
  <div
    ref="rootEl"
    class="site-foot-wordmark"
    aria-hidden="true"
  >
    <p
      ref="textEl"
      class="site-foot-wordmark-text"
    >
      {{ LABEL }}
    </p>
    <canvas
      ref="canvasEl"
      class="site-foot-wordmark-canvas"
    />
  </div>
</template>
