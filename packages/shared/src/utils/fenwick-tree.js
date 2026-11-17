/** 维护尺寸前缀和，支持单点增量更新与累计尺寸定位 */
export class FenwickTree {
  /**
   * 创建指定容量的树状数组
   * @param {number} n - 元素数量
   */
  constructor(n) {
    this.n = n;
    this.tree = new Float64Array(n + 1);
    this._highestBit = n > 0 ? 1 << (31 - Math.clz32(n)) : 0;
    this._lastFindTarget = NaN;
    this._lastFindResult = 0;
  }

  /**
   * 对一基索引位置增加尺寸，忽略无效索引或非有限增量
   * @param {number} i - 一基元素索引
   * @param {number} delta - 尺寸增量
   */
  update(i, delta) {
    if (!Number.isInteger(i) || i <= 0 || i > this.n || !Number.isFinite(delta))
      return;

    for (let x = i; x <= this.n; x += x & -x) {
      this.tree[x] += delta;
    }

    this._lastFindTarget = NaN;
  }

  /**
   * 查询截至一基索引位置的累计尺寸，索引会限制在有效范围内
   * @param {number} i - 前缀末尾的一基索引
   * @returns {number} 前缀尺寸总和
   */
  query(i) {
    if (Number.isNaN(i)) return 0;

    const end = Math.max(0, Math.min(this.n, Math.floor(i)));

    let s = 0;

    for (let x = end; x > 0; x -= x & -x) {
      s += this.tree[x];
    }

    return s;
  }

  /**
   * 查询闭区间内的尺寸总和，反向区间返回零
   * @param {number} l - 区间起点的一基索引
   * @param {number} r - 区间终点的一基索引
   * @returns {number} 区间尺寸总和
   */
  range(l, r) {
    if (l > r) return 0;

    return this.query(r) - (l > 1 ? this.query(l - 1) : 0);
  }

  /**
   * 在前缀和单调时定位累计尺寸达到目标的零基索引
   * @param {number} target - 要定位的累计尺寸
   * @returns {number} 目标元素的零基索引，超过总尺寸时返回元素数量
   */
  find(target) {
    if (this.n === 0) return 0;

    if (target === this._lastFindTarget) return this._lastFindResult;

    let pos = 0;

    let acc = 0;

    let bit = this._highestBit;

    for (; bit > 0; bit >>= 1) {
      const next = pos + bit;

      if (next <= this.n && acc + this.tree[next] < target) {
        acc += this.tree[next];
        pos = next;
      }
    }

    this._lastFindTarget = target;
    this._lastFindResult = pos;

    return pos;
  }

  /**
   * 根据完整尺寸序列以线性时间重建树状数组
   * @param {Array<number>} sizes - 按元素顺序排列的尺寸
   */
  rebuild(sizes) {
    this.n = sizes.length;
    if (this.tree.length < this.n + 1 || this.n === 0) {
      this.tree = new Float64Array(this.n + 1);
    } else {
      this.tree.fill(0, 0, this.n + 1);
    }

    this._highestBit = this.n > 0 ? 1 << (31 - Math.clz32(this.n)) : 0;
    this._lastFindTarget = NaN;
    this._lastFindResult = 0;

    // 第一步：直接写入叶子值
    for (let i = 0; i < sizes.length; i += 1) {
      this.tree[i + 1] = sizes[i];
    }

    // 第二步：O(n) 向父节点传播
    for (let i = 1; i <= this.n; i += 1) {
      const parent = i + (i & -i);

      if (parent <= this.n) {
        this.tree[parent] += this.tree[i];
      }
    }
  }

  /**
   * 按完整尺寸序列扩展尾部，保留旧索引并按倍增容量摊销分配成本
   * @param {Array<number>} sizes - 保持旧前缀不变的完整尺寸序列
   */
  append(sizes) {
    const newLength = sizes.length;

    if (newLength <= this.n) return;

    if (this.tree.length <= newLength) {
      const tree = new Float64Array(
        Math.max(newLength + 1, this.tree.length * 2),
      );

      tree.set(this.tree);
      this.tree = tree;
    }

    for (let i = this.n + 1; i <= newLength; i += 1) {
      this.tree[i] =
        sizes[i - 1] + this.query(i - 1) - this.query(i - (i & -i));
      this.n = i;
    }

    this._highestBit = 1 << (31 - Math.clz32(this.n));
    this._lastFindTarget = NaN;
  }
}
