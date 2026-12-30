import { vi } from 'vitest';
import { config } from '@vue/test-utils';
import { UI_ADAPTER_KEY } from '../../packages/shared/src/components/ui';
import { testUiAdapter } from '../helpers/unit/ui-adapter';

testUiAdapter.MessageBox.confirm = vi.fn();

config.global.provide[UI_ADAPTER_KEY] = testUiAdapter;

// 兼容既有测试文件中的 jest.* 调用（jest.fn / jest.spyOn / jest.mock 等）
globalThis.jest = vi;

// jsdom 未实现的浏览器 API 桩
class ResizeObserverStub {
  observe() {}

  unobserve() {}

  disconnect() {}
}

class IntersectionObserverStub {
  constructor() {
    this.root = null;
  }

  observe() {}

  unobserve() {}

  disconnect() {}

  takeRecords() {
    return [];
  }
}

globalThis.ResizeObserver = globalThis.ResizeObserver || ResizeObserverStub;

globalThis.IntersectionObserver =
  globalThis.IntersectionObserver || IntersectionObserverStub;

if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = () => {};
}
