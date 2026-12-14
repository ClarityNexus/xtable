import { FenwickTree } from '@claritynexus/shared';

function fenwickByUpdate(sizes) {
  const ft = new FenwickTree(sizes.length);

  sizes.forEach((s, i) => ft.update(i + 1, s));

  return ft;
}

describe('FenwickTree query / range', () => {
  it('ignores invalid updates and clamps prefix boundaries', () => {
    const ft = fenwickByUpdate([1.5, 2.5, 0]);
    for (const index of [0, -1, 1.5, 4, NaN, Infinity]) ft.update(index, 100);
    for (const delta of [NaN, Infinity, -Infinity]) ft.update(1, delta);
    expect(ft.query(Infinity)).toBe(4);
    expect(ft.query(-Infinity)).toBe(0);
    expect(ft.query(NaN)).toBe(0);
    expect(ft.query(2.9)).toBe(4);
    expect(ft.range(-10, 100)).toBe(4);
    expect(ft.find(0)).toBe(0);
    expect(ft.find(-1)).toBe(0);
    expect(ft.find(1.6)).toBe(1);
    ft.update(2, -1);
    expect(ft.find(3)).toBe(1);
    expect(ft.find(3.1)).toBe(3);
  });
  it('update + query 返回正确前缀和', () => {
    const ft = new FenwickTree(5);

    [3, 1, 4, 1, 5].forEach((v, i) => ft.update(i + 1, v));

    expect(ft.query(1)).toBe(3);
    expect(ft.query(2)).toBe(4);
    expect(ft.query(3)).toBe(8);
    expect(ft.query(5)).toBe(14);
  });

  it('query(0) 为 0，range 返回区间和', () => {
    const ft = fenwickByUpdate([3, 1, 4, 1, 5]);

    expect(ft.query(0)).toBe(0);
    expect(ft.range(2, 4)).toBe(1 + 4 + 1);
    expect(ft.range(1, 5)).toBe(14);
    expect(ft.range(3, 3)).toBe(4);
  });

  it('range(l>r) 返回 0', () => {
    const ft = fenwickByUpdate([3, 1, 4]);

    expect(ft.range(3, 1)).toBe(0);
  });
});

describe('FenwickTree rebuild（扩容约定：整体重建）', () => {
  it('rebuild 与逐点 update 构建的树前缀和完全一致', () => {
    const sizes = [10, 20, 30, 40, 50, 60, 70];

    const viaRebuild = new FenwickTree(0);

    viaRebuild.rebuild(sizes);

    const viaUpdate = fenwickByUpdate(sizes);

    for (let i = 0; i <= sizes.length; i += 1) {
      expect(viaRebuild.query(i)).toBe(viaUpdate.query(i));
    }
  });

  it('rebuild 可改变容量 n（扩容/缩容）', () => {
    const ft = new FenwickTree(2);

    ft.rebuild([5, 5]);

    expect(ft.n).toBe(2);
    expect(ft.query(2)).toBe(10);

    ft.rebuild([5, 5, 5, 5]);

    expect(ft.n).toBe(4);
    expect(ft.query(4)).toBe(20);

    ft.rebuild([7]);

    expect(ft.n).toBe(1);
    expect(ft.query(1)).toBe(7);
  });

  it('rebuild([]) 得到空树', () => {
    const ft = new FenwickTree(3);

    ft.rebuild([]);

    expect(ft.n).toBe(0);
    expect(ft.query(0)).toBe(0);
    expect(ft.find(1)).toBe(0);
  });
});

describe('FenwickTree update（点改约定：单点增量）', () => {
  it('appends across power-of-two boundaries and reuses spare capacity', () => {
    const sizes = [1, 2, 3];
    const ft = fenwickByUpdate(sizes);
    ft.update(2, 5);
    sizes[1] += 5;
    for (let i = 4; i <= 128; i += 1) {
      sizes.push(i / 2);
      const oldTree = ft.tree;
      const hadCapacity = oldTree.length > sizes.length;
      ft.append(sizes);
      if (hadCapacity) expect(ft.tree).toBe(oldTree);
      const reference = fenwickByUpdate(sizes);
      for (let j = 0; j <= sizes.length; j += 1) {
        expect(ft.query(j)).toBe(reference.query(j));
      }
      const total = reference.query(reference.n);
      for (const target of [0, 1, total / 2, total, total + 1]) {
        expect(ft.find(target)).toBe(reference.find(target));
      }
    }
    ft.rebuild([9, 8]);
    ft.append([9, 8, 7, 6]);
    expect(ft.query(4)).toBe(30);
  });

  it('update 增量后 query 同步反映', () => {
    const ft = fenwickByUpdate([10, 10, 10]);

    ft.update(2, 5);

    expect(ft.query(1)).toBe(10);
    expect(ft.query(2)).toBe(25);
    expect(ft.query(3)).toBe(35);
  });

  it('update 负增量（行高变小）正确', () => {
    const ft = fenwickByUpdate([10, 10, 10]);

    ft.update(3, -4);

    expect(ft.query(3)).toBe(26);
  });
});

describe('FenwickTree find（前缀和定位，O(log n)）', () => {
  // 行高 [10,10,10]：前缀和 10/20/30
  // find(target) 返回「累积和首次 >= target」元素的 0-indexed 下标；超出总和返回 n
  it('均匀尺寸：定位到包含该偏移的元素', () => {
    const ft = fenwickByUpdate([10, 10, 10]);

    expect(ft.find(1)).toBe(0);
    expect(ft.find(10)).toBe(0);
    expect(ft.find(11)).toBe(1);
    expect(ft.find(20)).toBe(1);
    expect(ft.find(21)).toBe(2);
    expect(ft.find(30)).toBe(2);
  });

  it('target 超出总和返回 n', () => {
    const ft = fenwickByUpdate([10, 10, 10]);

    expect(ft.find(31)).toBe(3);
    expect(ft.find(999)).toBe(3);
  });

  it('非均匀尺寸定位正确', () => {
    // 前缀和：5 / 15 / 21 / 41
    const ft = fenwickByUpdate([5, 10, 6, 20]);

    expect(ft.find(1)).toBe(0);
    expect(ft.find(5)).toBe(0);
    expect(ft.find(6)).toBe(1);
    expect(ft.find(15)).toBe(1);
    expect(ft.find(16)).toBe(2);
    expect(ft.find(21)).toBe(2);
    expect(ft.find(22)).toBe(3);
    expect(ft.find(41)).toBe(3);
    expect(ft.find(42)).toBe(4);
  });

  it('单元素树', () => {
    const ft = fenwickByUpdate([42]);

    expect(ft.find(1)).toBe(0);
    expect(ft.find(42)).toBe(0);
    expect(ft.find(43)).toBe(1);
  });

  it('空树 find 返回 0', () => {
    const ft = new FenwickTree(0);

    expect(ft.find(1)).toBe(0);
  });

  it('含 0 尺寸元素（前缀和平台）定位到首个达标元素', () => {
    // 前缀和：0 / 0 / 10 / 10
    const ft = fenwickByUpdate([0, 0, 10, 0]);

    expect(ft.find(1)).toBe(2);
    expect(ft.find(10)).toBe(2);
    expect(ft.find(11)).toBe(4);
  });

  it('大规模随机尺寸：find 与线性扫描结果一致', () => {
    const sizes = Array.from({ length: 1000 }, (_, index) => (index * 37) % 50);

    const ft = new FenwickTree(0);

    ft.rebuild(sizes);

    // 线性前缀和参照
    const prefix = [0];

    sizes.forEach((s, i) => prefix.push(prefix[i] + s));

    const total = prefix[sizes.length];

    function linearFind(target) {
      for (let i = 0; i < sizes.length; i += 1) {
        if (prefix[i + 1] >= target) return i;
      }

      return sizes.length;
    }

    [1, 2, total >> 1, total - 1, total, total + 1, 12345].forEach((t) => {
      if (t >= 1) expect(ft.find(t)).toBe(linearFind(t));
    });
  });
});
