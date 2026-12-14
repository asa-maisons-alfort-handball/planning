// Ajoute « ?v=… » aux imports entre modules (from './x.js', import '../y.js') : voir scripts/build.mjs
export const versionImports = (src, v) => src.replace(/((?:from|import)\s*')(\.{1,2}\/[\w./-]+\.js)'/g, `$1$2?v=${v}'`);
