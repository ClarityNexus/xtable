import { buildUiPackage } from '../../../devkit/build/ui-package.mjs';

await buildUiPackage(import.meta.url);
