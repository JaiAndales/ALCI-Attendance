import { createRequire } from 'node:module';
import path from 'node:path';

// Resolve the PostCSS plugin from this workspace explicitly. This avoids
// Turbopack resolving workspace-hoisted dependencies from its generated chunks.
const workspaceRequire = createRequire(path.join(process.cwd(), 'package.json'));
const tailwindPostcssPath = workspaceRequire.resolve('@tailwindcss/postcss');

export default { plugins: { [tailwindPostcssPath]: {} } };
