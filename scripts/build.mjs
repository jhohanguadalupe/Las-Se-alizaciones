import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(s, d);
    } else {
      await fs.copyFile(s, d);
    }
  }
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  // Vendor Three.js ES modules locally so Cloudflare Pages & local browsers need zero CDN/bundler
  const vendorDest = path.join(ROOT, 'public', 'vendor', 'three');
  await fs.mkdir(vendorDest, { recursive: true });
  await fs.copyFile(
    path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.min.js'),
    path.join(vendorDest, 'three.module.min.js')
  );
  await fs.copyFile(
    path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'),
    path.join(vendorDest, 'OrbitControls.js')
  );

  await fs.copyFile(path.join(ROOT, 'index.html'), path.join(DIST, 'index.html'));
  await copyDir(path.join(ROOT, 'src'), path.join(DIST, 'src'));
  await copyDir(path.join(ROOT, 'public'), DIST);

  console.log('Static Cloudflare Pages bundle built cleanly in dist/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
