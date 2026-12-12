/**
 * History 模式站点路由：尊重 Vite BASE_URL，供 Pages 子路径部署。
 */

/**
 * @returns {string} Vite base，恒以 / 结尾
 */
export function getBaseUrl() {
  return import.meta.env.BASE_URL || '/';
}

/**
 * 生成带 base 的站内绝对路径
 * @param {string} path 站内路径，如 `/docs/overview` 或 `/`
 * @param {string} [hash] 页内锚点（不含 #）
 * @returns {string} 可用于 href / history 的 URL
 */
export function siteHref(path = '/', hash = '') {
  const normalized =
    !path || path === '/'
      ? '/'
      : `/${String(path).replace(/^\/+/, '').replace(/\/+$/, '')}`;

  const base = getBaseUrl();

  const full =
    normalized === '/'
      ? base
      : `${base.replace(/\/$/, '')}${normalized}`;

  const fragment = hash ? `#${String(hash).replace(/^#/, '')}` : '';

  return `${full}${fragment}`;
}

/**
 * 从当前地址读取站内 path 与锚点（已去掉 base）
 * @returns {{ path: string, anchor: string }}
 */
export function readSiteRoute() {
  const base = getBaseUrl().replace(/\/$/, '');

  let { pathname } = window.location;

  if (base && pathname.startsWith(base)) {
    pathname = pathname.slice(base.length) || '/';
  }

  if (!pathname.startsWith('/')) pathname = `/${pathname}`;

  return {
    path: pathname.replace(/\/+$/, '') || '/',
    anchor: window.location.hash.replace(/^#/, ''),
  };
}

/**
 * push/replace 站内地址并通知监听方（popstate）
 * @param {string} path 站内路径
 * @param {{ hash?: string, replace?: boolean }} [options]
 */
export function navigateSite(path, options = {}) {
  const url = siteHref(path, options.hash || '');

  const current = `${window.location.pathname}${window.location.hash}`;

  if (url === current) return;

  if (options.replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);

  window.dispatchEvent(new PopStateEvent('popstate'));
}

/**
 * 将 `#/docs/x#y` 或 `/docs/x#y` 解析为 path + hash
 * @param {string} href
 * @returns {{ path: string, hash: string } | null}
 */
export function parseSiteHref(href) {
  if (!href) return null;

  if (href.startsWith('#/')) {
    const body = href.slice(1);
    const index = body.indexOf('#', 1);

    if (index === -1) return { path: body || '/', hash: '' };

    return { path: body.slice(0, index) || '/', hash: body.slice(index + 1) };
  }

  if (href.startsWith('/') || href.startsWith(getBaseUrl())) {
    try {
      const url = new URL(href, window.location.origin);

      const base = getBaseUrl().replace(/\/$/, '');

      let path = url.pathname;

      if (base && path.startsWith(base)) path = path.slice(base.length) || '/';

      return {
        path: path.replace(/\/+$/, '') || '/',
        hash: url.hash.replace(/^#/, ''),
      };
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * 拦截同站 SPA 链接，改为 history 跳转（保留修饰键新开页）
 * @param {MouseEvent} event
 */
export function onSiteLinkClick(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const target = event.target;

  if (!(target instanceof Element)) return;

  const anchor = target.closest('a[href]');

  if (
    !(anchor instanceof HTMLAnchorElement) ||
    anchor.target === '_blank' ||
    anchor.hasAttribute('download')
  ) {
    return;
  }

  const href = anchor.getAttribute('href');

  if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) return;

  // 纯页内锚点（如 #start）交给原有处理器
  if (href.startsWith('#') && !href.startsWith('#/')) return;

  let url;

  try {
    url = new URL(href.startsWith('#/') ? href.slice(1) : href, window.location.href);
  } catch {
    return;
  }

  if (url.origin !== window.location.origin) return;

  const parsed = parseSiteHref(
    href.startsWith('#/')
      ? href
      : `${url.pathname}${url.hash}`,
  );

  if (!parsed) return;

  const root = parsed.path.split('/').filter(Boolean)[0];

  if (parsed.path !== '/' && !['docs', 'examples'].includes(root)) return;

  event.preventDefault();
  navigateSite(parsed.path, { hash: parsed.hash });
}
