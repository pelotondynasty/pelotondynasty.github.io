// Rysuje stroje drużyn (kody PD2 z kreatora) do plików SVG dla strony gry.
// Użycie: node narzedzia/stroje.mjs panel/src/pd-kit.js stroje.json folder_wyjsciowy
// stroje.json = {"identyfikator-druzyny": "PD2:..."}; powstaje <id>.svg, <id>_alt.svg, <id>_ikona.svg
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const [kit, wej, wyj] = process.argv.slice(2);
vm.runInThisContext(fs.readFileSync(kit, 'utf8'), { filename: kit });
const P = globalThis.PDKit;
const stroje = JSON.parse(fs.readFileSync(wej, 'utf8'));
fs.mkdirSync(wyj, { recursive: true });
let ok = 0;
for (const [id, kod] of Object.entries(stroje)) {
  if (!/^[a-z0-9-]+$/.test(id)) continue;
  try {
    fs.writeFileSync(path.join(wyj, `${id}.svg`), P.render(kod, { size: 200 }));
    fs.writeFileSync(path.join(wyj, `${id}_alt.svg`), P.render(kod, { variant: 'alt', size: 200 }));
    fs.writeFileSync(path.join(wyj, `${id}_ikona.svg`), P.render(kod, { icon: true, size: 22 }));
    ok++;
  } catch (e) {
    console.error(`! ${id}: ${e.message}`);
  }
}
console.log(`Stroje: ${ok}/${Object.keys(stroje).length}`);
