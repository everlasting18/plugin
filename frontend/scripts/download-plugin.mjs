/**
 * Build plugin ZIP for download
 * Run: node scripts/download-plugin.mjs
 */
import { execSync } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync, rmSync, readFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const pluginDir = resolve(root, '../wp-content/plugins/contentai-plugin');
const outputPath = resolve(root, 'public/plugin.zip');

// Build plugin frontend
console.log('Building plugin frontend...');
execSync('npm run build', { cwd: pluginDir, stdio: 'inherit' });

// Verify dist exists
const distDir = resolve(pluginDir, 'dist');
if (!existsSync(distDir)) {
  console.error('Plugin dist/ not found after build.');
  process.exit(1);
}

// WordPress requires ZIP to contain a top-level contentai-plugin/ folder
const tempDir = resolve(root, '.tmp-plugin-zip');
const pluginTemp = resolve(tempDir, 'contentai-plugin');

if (existsSync(tempDir)) rmSync(tempDir, { recursive: true });
if (existsSync(outputPath)) rmSync(outputPath);
mkdirSync(pluginTemp, { recursive: true });

console.log('Copying plugin files...');
const EXCLUDE = [
  'node_modules', 'src', '.git', '.gitignore',
  'package.json', 'package-lock.json', 'vite.config.js',
  'CLAUDE.md', '*.log',
];
const excludeFlags = EXCLUDE.map(e => `--exclude="${e}"`).join(' ');
execSync(`rsync -a ${excludeFlags} "${pluginDir}/" "${pluginTemp}/"`, { stdio: 'pipe' });

console.log('Creating plugin ZIP...');
execSync(`zip -r "${outputPath}" contentai-plugin`, { cwd: tempDir, stdio: 'inherit' });

rmSync(tempDir, { recursive: true });

const size = (readFileSync(outputPath).length / 1024).toFixed(1);
console.log(`Done! Plugin ZIP: ${outputPath} (${size} KB)`);
