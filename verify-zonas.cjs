// verify-zonas.cjs — verificación del acordeón regional de #zonas.
// Uso (desde la raíz del repo, después de `npm run build`):
//   npm run verify:zonas               -> regresión (bloques A + C)
//   node verify-zonas.cjs --migration  -> además valida el alcance del rework (bloque B)
//
// Bloques:
//   A. HTML generado (dist/index.html) — corre siempre.
//   B. Alcance de la migración (git) — guard one-shot, solo con `--migration`.
//      Compara contra HEAD: una vez commiteado el rework deja de tener sentido,
//      por eso no corre por defecto.
//   C. Fuentes (encoding + contenido) — corre siempre.
//
// Los checks no dependen de valores incidentales: no cuentan imports totales ni
// exigen un número exacto de [COMPLETAR], para no fallar ante cambios legítimos.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = process.cwd();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), skipped: false, detail });
const skip = (name, why) => results.push({ name, ok: true, skipped: true, detail: why });
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const bytes = (p) => fs.readFileSync(path.join(root, p));
const sh = (cmd) => execSync(cmd, { cwd: root, encoding: 'utf8' });
const count = (str, re) => (str.match(re) || []).length;

const SLUGS = [
  'capital-federal', 'vicente-lopez', 'san-isidro', 'general-san-martin', 'tigre', 'pilar',
  'la-matanza', 'moron', 'tres-de-febrero', 'ituzaingo',
  'avellaneda', 'lanus', 'lomas-de-zamora', 'quilmes', 'berazategui', 'almirante-brown',
  'esteban-echeverria', 'ezeiza-canning', 'florencio-varela', 'la-plata',
  'partido-de-la-costa', 'san-bernardo', 'mar-de-ajo', 'pinamar', 'villa-gesell', 'mar-del-plata',
  'interior-buenos-aires',
];

// ---------- A. HTML generado (dist/index.html) ----------
if (!fs.existsSync(path.join(root, 'dist/index.html'))) {
  check('dist/index.html existe (corré `npm run build` primero)', false);
} else {
  const html = read('dist/index.html');
  const m = html.match(/<section id="zonas"[\s\S]*?<\/section>/);
  check('A1 existe <section id="zonas">', m);
  const sec = m ? m[0] : '';

  const links = [...sec.matchAll(/<a\s[^>]*href="(\/[a-z0-9-]+\/)"/g)].map((x) => x[1]);
  check('A2 hay exactamente 27 enlaces de zona dentro de #zonas', links.length === 27, `encontrados: ${links.length}`);
  const faltan = SLUGS.filter((s) => links.filter((l) => l === `/${s}/`).length !== 1);
  check('A3 los 27 slugs esperados aparecen una sola vez cada uno', faltan.length === 0, faltan.length ? `problema con: ${faltan.join(', ')}` : '');

  check('A4 hay exactamente 5 <details>', count(sec, /<details\b/g) === 5, `encontrados: ${count(sec, /<details\b/g)}`);
  check('A5 ningún <details> arranca abierto', [...sec.matchAll(/<details\b[^>]*>/g)].every((t) => !/\sopen(?=[\s>=\/])/.test(t[0].replace(/class="[^"]*"/g, ''))));
  check('A6 hay exactamente 5 <summary>', count(sec, /<summary\b/g) === 5);
  const summaries = [...sec.matchAll(/<summary\b[\s\S]*?<\/summary>/g)].map((x) => x[0]);
  check('A7 ningún heading dentro de <summary>', summaries.every((s) => !/<h[1-6]\b/.test(s)));
  check('A8 #zonas tiene un solo <h2> y ningún <h3>/<h4>', count(sec, /<h2\b/g) === 1 && count(sec, /<h[34]\b/g) === 0);
  check('A9 aria-labelledby apunta a zonas-heading y el h2 tiene ese id', /aria-labelledby="zonas-heading"/.test(sec) && /<h2[^>]*id="zonas-heading"/.test(sec));
  check('A10 no quedó el texto viejo ("A Domicilio" badge / "Ver cobertura técnica")', !/Ver cobertura t[eé]cnica/.test(sec) && !/>\s*A Domicilio\s*</.test(sec));
  check('A11 el banner de WhatsApp conserva wa.me, target _blank, rel noopener y onclick', /href="https:\/\/wa\.me\/[^"]+"/.test(sec) && /target="_blank"/.test(sec) && /rel="noopener noreferrer"/.test(sec) && /onclick=/.test(sec));
  check('A12 la sección conserva pb-24 (espacio para el CTA flotante)', /<section id="zonas"[^>]*\bpb-24\b/.test(sec));
  check('A13 no hay <script> dentro de #zonas (cero JS)', !/<script\b/.test(sec));
  check('A14 cada <summary> tiene área táctil declarada min-h-[52px]', summaries.every((s) => /min-h-\[52px\]/.test(s)));

  check('A15 la página tiene exactamente 1 <h1>', count(html, /<h1\b/g) === 1);
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || [];
  check('A16 la página tiene exactamente 1 JSON-LD', ld.length === 1, `encontrados: ${ld.length}`);
  try {
    const parsed = JSON.parse(ld[0].replace(/<script[^>]*>/, '').replace('</script>', ''));
    check('A17 el JSON-LD es válido y trae @graph', Array.isArray(parsed['@graph']));
  } catch (e) {
    check('A17 el JSON-LD es válido y trae @graph', false, e.message);
  }
  check('A18 sin placeholders ([COMPLETAR]/TODO/XXX) en index.html', !/\[COMPLETAR\]|\bTODO\b|\bXXX\b/.test(html));
  check('A19 sin atributos client: en index.html', !/client:(load|visible|idle|only)/.test(html));
}

// ---------- B. Alcance de la migración (solo con --migration) ----------
const ARCHIVOS_REWORK = ['src/pages/index.astro', 'src/styles/global.css', 'tests/mobile.spec.ts', 'src/content/zonas/lanus.md'];
const MIGRACION = process.argv.includes('--migration');
try {
  const pendiente = (f) => sh(`git status --porcelain -- "${f}"`).trim().length > 0;
  const conCambios = ARCHIVOS_REWORK.filter(pendiente);

  if (!MIGRACION) {
    skip('B (alcance de la migración)', 'guard one-shot: corré `node verify-zonas.cjs --migration` para validarlo');
  } else if (conCambios.length === 0) {
    skip('B (alcance de la migración)', 'todo commiteado: los checks de diff no aplican');
  } else {
    // package.json y AGENTS.md son archivos de integración de esta herramienta
    // (script npm + checklist), no código del sitio: se permiten en el diff.
    const ALLOWED = [...ARCHIVOS_REWORK, 'verify-zonas.cjs', 'package.json', 'AGENTS.md'];
    const PRE_EXISTING_PREFIXES = ['analisis/'];
    const changed = sh('git status --short').split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).trim().replace(/\\/g, '/').replace(/^"|"$/g, ''));
    const unexpected = changed.filter((f) => !ALLOWED.includes(f) && !PRE_EXISTING_PREFIXES.some((p) => f.startsWith(p)));
    check('B1 solo se tocaron los archivos permitidos', unexpected.length === 0, unexpected.length ? `NO permitidos: ${unexpected.join(', ')}` : '');

    const removed = (file) => {
      const line = sh(`git diff --numstat -- "${file}"`).trim().split(/\s+/);
      return { added: +line[0] || 0, removed: +line[1] || 0 };
    };

    if (pendiente('src/pages/index.astro')) {
      const diffIdx = sh('git diff -U0 -- "src/pages/index.astro"');
      const hunks = [...diffIdx.matchAll(/^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/gm)];
      const fuera = hunks.filter((h) => {
        const start = +h[1];
        const n = h[2] === undefined ? 1 : +h[2];
        return start < 651 || start + Math.max(n, 1) - 1 > 706;
      });
      check('B2 index.astro: todos los cambios están dentro de las líneas 651–706 originales', hunks.length > 0 && fuera.length === 0, fuera.length ? `hunks fuera de rango: ${fuera.map((h) => h[0]).join(' | ')}` : '');
    } else {
      skip('B2 index.astro: cambios dentro de 651–706', 'index.astro sin cambios pendientes');
    }

    if (pendiente('src/styles/global.css')) {
      check('B3 global.css: solo se agregaron líneas (0 borradas)', removed('src/styles/global.css').removed === 0);
    } else {
      skip('B3 global.css: solo líneas agregadas', 'global.css sin cambios pendientes');
    }

    if (pendiente('tests/mobile.spec.ts')) {
      // Semántico: que no se haya borrado ningún `test(` / `test.describe(`, sin importar
      // si se tocaron comentarios u otras líneas.
      const deletedTests = sh('git diff -U0 -- "tests/mobile.spec.ts"')
        .split(/\r?\n/)
        .filter((l) => /^-.*\btest(\.describe)?\s*\(/.test(l));
      check('B4 mobile.spec.ts: no se borró ningún test existente', deletedTests.length === 0, deletedTests.join(' | '));
    } else {
      skip('B4 mobile.spec.ts: ningún test borrado', 'mobile.spec.ts sin cambios pendientes');
    }

    if (pendiente('src/content/zonas/lanus.md')) {
      const lanusDiff = removed('src/content/zonas/lanus.md');
      check('B5 lanus.md: cambio acotado (máx. 10 líneas)', lanusDiff.added <= 10 && lanusDiff.removed <= 10, `+${lanusDiff.added} -${lanusDiff.removed}`);
    } else {
      skip('B5 lanus.md: cambio acotado', 'lanus.md sin cambios pendientes');
    }
  }
} catch (e) {
  check('B0 comandos git disponibles', false, e.message);
}

// ---------- C. Fuentes: formato, encoding, contenido ----------
const loneLF = (buf) => { let n = 0; for (let i = 0; i < buf.length; i++) if (buf[i] === 10 && (i === 0 || buf[i - 1] !== 13)) n++; return n; };
const crCount = (buf) => buf.filter((b) => b === 13).length;
check('C1 index.astro conserva CRLF (0 saltos LF sueltos)', loneLF(bytes('src/pages/index.astro')) === 0, `LF sueltos: ${loneLF(bytes('src/pages/index.astro'))}`);
check('C2 global.css sigue con saltos LF (no se agregaron CR)', crCount(bytes('src/styles/global.css')) <= 1, `CR: ${crCount(bytes('src/styles/global.css'))}`);
check('C3 mobile.spec.ts y lanus.md siguen con LF (0 CR)', crCount(bytes('tests/mobile.spec.ts')) === 0 && crCount(bytes('src/content/zonas/lanus.md')) === 0);

const MOJIBAKE = /Ã[\u0080-\u00BF]|â€|\uFFFD/;
for (const f of ['src/pages/index.astro', 'src/styles/global.css', 'tests/mobile.spec.ts', 'src/content/zonas/lanus.md', 'dist/index.html', 'dist/lanus/index.html']) {
  if (!fs.existsSync(path.join(root, f))) { check(`C4 ${f} existe`, false); continue; }
  const b = bytes(f);
  const bom = b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf;
  check(`C4 ${f}: UTF-8 sano (sin BOM ni caracteres rotos)`, !bom && !MOJIBAKE.test(b.toString('utf8')));
}

const idx = read('src/pages/index.astro');

// C5: el array `regiones` tiene 5 entradas (se mira solo ese bloque, no todo el archivo)
const regionesBlock = (idx.match(/const regiones = \[[\s\S]*?\n\];/) || [''])[0];
const regionesCount = count(regionesBlock, /\bnombre:\s*'/g);
check('C5 index.astro: el array regiones tiene 5 regiones', regionesCount === 5, `encontradas: ${regionesCount}`);

// C6: los imports del rework siguen presentes (se permite agregar otros) y no hay JS de isla
const IMPORTS_REQUERIDOS = [
  "import { getCollection } from 'astro:content';",
  "import Layout from '../layouts/Layout.astro';",
  "import ReviewsMarquee from '../components/ReviewsMarquee.astro';",
  "import { siteUrl, whatsappNumber, businessName } from '../config/site';",
  "import { waClickHandler } from '../lib/tracking';",
];
const importsFaltantes = IMPORTS_REQUERIDOS.filter((i) => !idx.includes(i));
check(
  'C6 index.astro: imports originales intactos y sin <script>/client:',
  importsFaltantes.length === 0 && !/client:(load|visible|idle|only)/.test(idx) && !/<script\b/.test(idx),
  importsFaltantes.length ? `falta: ${importsFaltantes.join(' | ')}` : ''
);

check('C7 index.astro: <section id="zonas"> aparece una sola vez', count(idx, /id="zonas"/g) === 1);

const css = read('src/styles/global.css');
check('C8 global.css: existe .zonas-accordion con ::details-content y prefers-reduced-motion', /\.zonas-accordion/.test(css) && /::details-content/.test(css) && /prefers-reduced-motion: no-preference/.test(css));

const spec = read('tests/mobile.spec.ts');
check('C9 mobile.spec.ts: existe el test nuevo de #zonas con 27 enlaces y 5 details', /#zonas/.test(spec) && /toHaveCount\(27\)/.test(spec) && /toHaveCount\(5\)/.test(spec));

const lanus = read('src/content/zonas/lanus.md');
check('C10 lanus.md: slug intacto', /^slug: "lanus"$/m.test(lanus));
check('C11 lanus.md: keywordPrincipal intacto', /^keywordPrincipal: "reparacion techo caido peugeot 307 lanus"$/m.test(lanus));
check('C12 lanus.md: nombreZona es "Lanús"', /^nombreZona: "Lanús"$/m.test(lanus));
check('C13 lanus.md: ya no queda "Lanus" sin tilde en el texto visible', !/Lanus/.test(lanus));
const barrios = (lanus.match(/barriosCobertura:\r?\n((?:\s+- .*\r?\n)+)/) || [, ''])[1].split(/\r?\n/).filter((l) => l.trim().startsWith('- '));
check('C14 lanus.md: barriosCobertura tiene al menos 5 barrios', barrios.length >= 5, `barrios: ${barrios.length}`);

// C15: los placeholders (si quedan) deben estar SOLO dentro de casoExitoLocal.
// Acepta 0 (caso completado) y no falla por completarlo.
const frontmatter = (lanus.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [, ''])[1];
const fmLines = frontmatter.split(/\r?\n/);
const casoStart = fmLines.findIndex((l) => /^casoExitoLocal:/.test(l));
let casoEnd = fmLines.length;
if (casoStart !== -1) {
  for (let i = casoStart + 1; i < fmLines.length; i++) {
    if (/^[A-Za-z_][A-Za-z0-9_]*\s*:/.test(fmLines[i])) { casoEnd = i; break; }
  }
}
const placeholdersFuera = fmLines
  .map((line, i) => ({ line, i }))
  .filter(({ line, i }) => /\[COMPLETAR/.test(line) && (casoStart === -1 || i < casoStart || i >= casoEnd));
check('C15 lanus.md: no hay [COMPLETAR] fuera de casoExitoLocal', placeholdersFuera.length === 0, placeholdersFuera.map((p) => `línea ${p.i + 2}: ${p.line.trim()}`).join(' | '));

const intocables = ['src/components/SEOHead.astro', 'src/pages/llms.txt.ts'];
const intocablesModificados = intocables.filter((f) => fs.existsSync(path.join(root, f)) && sh(`git status --porcelain -- "${f}"`).trim().length > 0);
check('C16 SEOHead.astro y llms.txt.ts no fueron modificados', intocablesModificados.length === 0, intocablesModificados.join(', '));

// ---------- Reporte ----------
const fails = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.skipped ? 'SKIP' : r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? '  -> ' + r.detail : ''}${r.skipped ? '  (' + r.detail + ')' : ''}`);
console.log(`\n${results.filter((r) => r.skipped).length} skip · ${results.length - fails.length}/${results.length} ok`);
if (fails.length) { console.log('\nHAY FALLAS. Corregí SOLO lo que falla y volvé a correr.'); process.exit(1); }
console.log('\nTODO OK en la verificación automática. Falta la revisión visual y los comandos npm.');
