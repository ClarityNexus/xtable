import { h } from 'vue';

const featureIcons = {
  data: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 13, rx: 2 },
    { d: 'M3 7.6h18M3 11.6h18M8.2 7.6v8.4' },
    { tag: 'circle', cx: 7, cy: 20, r: 1.2, fill: true, part: 'page' },
    { tag: 'circle', cx: 12, cy: 20, r: 1.2, part: 'next' },
    { tag: 'circle', cx: 17, cy: 20, r: 1.2 },
  ],
  columns: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M8 3.8v16.4' },
    { d: 'M8 6.6H20.2' },
    { d: 'M3.8 10H20.2M3.8 15.2H20.2' },
    { d: 'M14 6.6v13.6', part: 'divider' },
  ],
  style: [
    {
      tag: 'rect',
      x: 4.4,
      y: 4.3,
      width: 15.2,
      height: 3.5,
      rx: 1,
      part: 'head',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'cell',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'pick',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'cell',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
  ],
  virtual: [
    { d: 'M6.5 5h8M6.5 19h8', ghost: true },
    { d: 'M3.5 9.2h13.2', part: 'win-out' },
    { d: 'M3.5 14.2h13.2', part: 'win-in' },
    { d: 'M19.4 4.2v15.6' },
    {
      tag: 'rect',
      x: 18.2,
      y: 8.4,
      width: 2.4,
      height: 7.2,
      rx: 1.2,
      fill: true,
      part: 'thumb',
    },
  ],
  group: [
    { d: 'M3.2 3.4h5.4L5.9 7z', fill: true, part: 'chevron' },
    { d: 'M11 5.2h9.2' },
    { d: 'M9.2 10.2h8.6', part: 'child-a' },
    { d: 'M9.2 13.8h6', part: 'child-b' },
    { d: 'M4.1 16.3v5.4L7.7 19z', fill: true, part: 'row' },
    { d: 'M11 19h6.4', part: 'row' },
  ],
  tree: [
    { tag: 'circle', cx: 6.5, cy: 5.5, r: 1.7, fill: true },
    { d: 'M8.2 5.5H11.2V10.2H13.5', part: 'branch-a' },
    { d: 'M11.2 10.2V14.2H13.5', part: 'branch-b' },
    { tag: 'circle', cx: 15.5, cy: 10.2, r: 1.5, fill: true, part: 'leaf-a' },
    { tag: 'circle', cx: 15.5, cy: 14.2, r: 1.5, fill: true, part: 'leaf-b' },
    { tag: 'circle', cx: 6.5, cy: 20, r: 1.7, fill: true, part: 'row' },
    { d: 'M8.2 20H11.2', part: 'row' },
  ],
  selection: [
    { tag: 'rect', x: 3.2, y: 1.4, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M4.6 4.2 5.7 5.4 7.5 3.3', part: 'check' },
    { d: 'M11 4.1h9.2' },
    { tag: 'rect', x: 3.2, y: 9.2, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M11 11.9h7.4' },
    { tag: 'rect', x: 3.2, y: 17, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M11 19.7h5.6' },
  ],
  sort: [
    { d: 'M7 4.6v6.4M4.8 7.2 7 4.6l2.2 2.6', part: 'up' },
    { d: 'M7 19.4v-6M4.8 16.8 7 19.4l2.2-2.6', part: 'down' },
    { d: 'M14 5.2h6.8L18.4 9.6v3.6l-1 2-1-2V9.6z', fill: true },
  ],
  edit: [
    { tag: 'rect', x: 3, y: 4, width: 11.5, height: 16, rx: 1.8 },
    { d: 'M8.7 7.6v6.2', part: 'caret' },
    { d: 'M5.4 16.4h6.6' },
    { tag: 'circle', cx: 17.4, cy: 8, r: 0.95, fill: true },
    { tag: 'circle', cx: 20.2, cy: 8, r: 0.95, fill: true },
    { tag: 'circle', cx: 17.4, cy: 12, r: 0.95, fill: true, part: 'grip-b' },
    { tag: 'circle', cx: 20.2, cy: 12, r: 0.95, fill: true, part: 'grip-b' },
    { tag: 'circle', cx: 17.4, cy: 16, r: 0.95, fill: true, part: 'grip-c' },
    { tag: 'circle', cx: 20.2, cy: 16, r: 0.95, fill: true, part: 'grip-c' },
  ],
  display: [
    {
      tag: 'rect',
      x: 3.6,
      y: 15.6,
      width: 16.8,
      height: 4.6,
      rx: 1.2,
      fill: true,
    },
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 8.2h14M5 15.2h14' },
    { d: 'M12 8.2v7', part: 'merge' },
  ],
  slots: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 8.2h14' },
    {
      tag: 'rect',
      x: 6.2,
      y: 11,
      width: 11.6,
      height: 6.8,
      rx: 1.2,
      fill: true,
      part: 'content',
    },
    {
      tag: 'rect',
      x: 6.2,
      y: 11,
      width: 11.6,
      height: 6.8,
      rx: 1.2,
      dash: true,
      part: 'slot',
    },
  ],
  pivot: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M3 9h18M3 15h18M9 3v18M15 3v18' },
    { tag: 'circle', cx: 6, cy: 6, r: 1.5, fill: true, part: 'cell-a' },
    { tag: 'circle', cx: 12, cy: 12, r: 1.5, fill: true, part: 'cell-b' },
    { tag: 'circle', cx: 18, cy: 18, r: 1.5, fill: true, part: 'cell-c' },
  ],
  'master-detail': [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 8, rx: 2, part: 'master' },
    { d: 'M5 7h14', part: 'master-line' },
    { tag: 'rect', x: 5, y: 13, width: 14, height: 8, rx: 1.5, part: 'detail' },
    { d: 'M7 17h10', part: 'detail-line' },
    { d: 'M12 11v2', part: 'connector' },
  ],
  export: [
    { tag: 'rect', x: 4, y: 3, width: 14, height: 18, rx: 2 },
    { d: 'M8 7h6M8 11h6M8 15h4', part: 'lines' },
    { d: 'M12 14l3 3-3 3', part: 'arrow' },
    { d: 'M15 17h4', part: 'arrow-line' },
  ],
  find: [
    { tag: 'circle', cx: 10, cy: 10, r: 6, part: 'lens' },
    { d: 'M14.5 14.5L19 19', part: 'handle' },
    { d: 'M8 10h4M10 8v4', part: 'plus' },
  ],
  format: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M3 13.2h18' },
    {
      tag: 'rect',
      x: 5,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      soft: true,
      part: 'scale-a',
    },
    {
      tag: 'rect',
      x: 10,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      soft: true,
      part: 'scale-b',
    },
    {
      tag: 'rect',
      x: 15,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      part: 'scale-c',
    },
    { d: 'M7 20V16.6M5.5 17.9 7 16.4l1.5 1.5', part: 'icon-up' },
    {
      tag: 'circle',
      cx: 12,
      cy: 18.2,
      r: 1.55,
      fill: true,
      soft: true,
      part: 'icon-mid',
    },
    { d: 'M17 16.4v3.4M15.5 18.3 17 19.8l1.5-1.5', part: 'icon-down' },
  ],
  range: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    {
      tag: 'rect',
      x: 5.5,
      y: 5.5,
      width: 7.5,
      height: 7.5,
      rx: 1,
      fill: true,
      soft: true,
      part: 'tint',
    },
    {
      tag: 'rect',
      x: 5.5,
      y: 5.5,
      width: 7.5,
      height: 7.5,
      rx: 1,
      dash: true,
      part: 'selection',
    },
    {
      tag: 'rect',
      x: 11.4,
      y: 11.4,
      width: 2.4,
      height: 2.4,
      rx: 0.35,
      fill: true,
      part: 'handle',
    },
  ],
  sparkline: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 16l3-4 3 2 3-6 3 3 3-2', part: 'line' },
    {
      tag: 'rect',
      x: 5,
      y: 14,
      width: 2,
      height: 4,
      rx: 0.5,
      fill: true,
      part: 'bar-a',
    },
    {
      tag: 'rect',
      x: 9,
      y: 12,
      width: 2,
      height: 6,
      rx: 0.5,
      fill: true,
      part: 'bar-b',
    },
    {
      tag: 'rect',
      x: 13,
      y: 10,
      width: 2,
      height: 8,
      rx: 0.5,
      fill: true,
      part: 'bar-c',
    },
    {
      tag: 'rect',
      x: 17,
      y: 13,
      width: 2,
      height: 5,
      rx: 0.5,
      fill: true,
      part: 'bar-d',
    },
  ],
};

/**
 * 将图形描述转换为 SVG 节点，并传递填充、虚线与部件样式标记
 * @param {object} shape 路径、矩形或圆形的几何描述
 * @returns {import('vue').VNode} SVG 图形节点
 */
function iconShape(shape) {
  const attrs = {};

  if (shape.fill) attrs['data-fill'] = '';

  if (shape.soft) attrs['data-soft'] = '';

  if (shape.ghost) attrs['data-ghost'] = '';

  if (shape.dash) attrs['data-dash'] = '';

  if (shape.part) attrs['data-part'] = shape.part;

  if (shape.d) attrs.d = shape.d;

  if (shape.tag === 'rect') {
    attrs.x = shape.x;
    attrs.y = shape.y;
    attrs.width = shape.width;
    attrs.height = shape.height;
    attrs.rx = shape.rx;
  }

  if (shape.tag === 'circle') {
    attrs.cx = shape.cx;
    attrs.cy = shape.cy;
    attrs.r = shape.r;
  }

  return h(shape.tag || 'path', attrs);
}

const FeatureIcon = {
  props: {
    name: { type: String, required: true },
  },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          class: ['site-feature-icon', `is-${props.name}`],
          xmlns: 'http://www.w3.org/2000/svg',
          viewBox: '0 0 24 24',
          'aria-hidden': 'true',
        },
        (featureIcons[props.name] || []).map(iconShape),
      );
  },
};

export default FeatureIcon;
