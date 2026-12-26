import { createAliases } from '../../build/config.mjs';
import {
  createSiteOptionalAliases,
  filterPresentPackages,
  hasSitePlugins,
  hasSiteScenes,
  isOptionalWorkspacePackage,
  isWorkspacePackagePresent,
} from '../../optional-packages.mjs';

describe('optional workspace packages', () => {
  it('treats private plugins, scenes and mdesign3 as optional', () => {
    expect(isOptionalWorkspacePackage('plugin-pivot')).toBe(true);
    expect(isOptionalWorkspacePackage('manufacturing-scenes')).toBe(true);
    expect(isOptionalWorkspacePackage('ui-mdesign3')).toBe(true);
    expect(isOptionalWorkspacePackage('xtable')).toBe(false);
  });

  it('keeps public packages and drops missing optional aliases', () => {
    const filtered = filterPresentPackages({
      shared: ['locales'],
      xtable: ['locales', 'utils'],
      'plugin-pivot': ['locales', 'utils'],
      'manufacturing-scenes': [],
      'ui-mdesign3': [],
    });

    expect(filtered.shared).toEqual(['locales']);
    expect(filtered.xtable).toEqual(['locales', 'utils']);
    expect(Boolean(filtered['plugin-pivot'])).toBe(
      isWorkspacePackagePresent('plugin-pivot'),
    );
    expect(() =>
      createAliases({
        shared: ['locales'],
        xtable: ['locales', 'utils'],
        'plugin-pivot': ['locales', 'utils'],
        'manufacturing-scenes': [],
        'ui-mdesign3': [],
      }),
    ).not.toThrow();
  });

  it('resolves site optional modules for the current checkout', () => {
    const aliases = Object.fromEntries(
      createSiteOptionalAliases().map(({ find, replacement }) => [
        find,
        replacement,
      ]),
    );

    expect(aliases['@clarity-site/optional-plugins']).toMatch(
      hasSitePlugins() ? /plugins\.full\.js$/ : /plugins\.stub\.js$/,
    );
    expect(aliases['@clarity-site/optional-scenes']).toMatch(
      hasSiteScenes() ? /scenes\.full\.js$/ : /scenes\.stub\.js$/,
    );
  });
});
