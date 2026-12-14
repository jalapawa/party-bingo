// Runs after `expo export --platform web`. Makes the export work on GitHub Pages:
// - 404.html: a copy of index.html, so a reload on /party-bingo/board still opens the game.
// - .nojekyll: stops Pages from hiding folders that start with "_" (Expo puts its JS in _expo/).
import { copyFileSync, writeFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
writeFileSync('dist/.nojekyll', '');
console.log('Web export ready for GitHub Pages: dist/404.html and dist/.nojekyll added');
