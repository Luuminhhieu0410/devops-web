// Converts the Notion export under "../Developer knowledge base" into clean
// Docusaurus docs under ./docs — stripping Notion hashes, slugifying Vietnamese
// names, rebuilding the folder hierarchy, and rewriting internal .md links.
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'Developer knowledge base');
const ROOT_INDEX = path.join(PROJECT_ROOT, 'Developer knowledge base b591347111ce82e291e7812ff417771c.md');
const OUT_DIR = path.join(__dirname, 'docs');

const HASH_RE = /\s+[0-9a-f]{32}$/i; // trailing Notion id on a name (no extension)

// macOS stores filenames as NFD; decodeURIComponent yields NFC. Normalize all
// path-map keys/lookups to NFC so diacritic filenames match.
const key = p => path.resolve(p).normalize('NFC');

function stripHash(name) {
  return name.replace(/\.md$/i, '').replace(HASH_RE, '');
}

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[⇆→]/g, '-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

// ---- Walk the source tree, collect nodes -------------------------------------
// A node = { srcPath, title, slug, children: [], hasContent }
function buildTree() {
  function walk(mdFile, srcFolder) {
    const title = stripHash(path.basename(mdFile));
    const node = { srcPath: mdFile, title, slug: slugify(title), children: [] };
    // companion folder holding children is named with the title (hash stripped)
    const childFolder = path.join(path.dirname(mdFile), title);
    if (srcFolder && fs.existsSync(childFolder) && fs.statSync(childFolder).isDirectory()) {
      const childMds = fs.readdirSync(childFolder)
        .filter(f => f.toLowerCase().endsWith('.md'))
        .sort();
      for (const cm of childMds) {
        node.children.push(walk(path.join(childFolder, cm), childFolder));
      }
    }
    return node;
  }

  // root index lists top-level sections in order
  const topMds = fs.readdirSync(SRC_DIR)
    .filter(f => f.toLowerCase().endsWith('.md'))
    .sort();
  const root = { srcPath: ROOT_INDEX, title: stripHash(path.basename(ROOT_INDEX)), slug: 'intro', children: [] };
  for (const m of topMds) {
    root.children.push(walk(path.join(SRC_DIR, m), SRC_DIR));
  }
  return root;
}

// ---- Assign output paths -----------------------------------------------------
// Leaf -> docs/<...>/<slug>.md ; node with children -> docs/<...>/index.md inside a folder
function assignOutputs(root) {
  const srcToOut = new Map(); // absolute src .md path -> { outFile, docDir }

  // root index becomes docs/intro.md
  srcToOut.set(key(root.srcPath), { outFile: path.join(OUT_DIR, 'intro.md'), outRel: 'intro.md' });

  function assign(node, parentDir, parentRel) {
    if (node.children.length > 0) {
      const dir = path.join(parentDir, node.slug);
      const rel = parentRel ? `${parentRel}/${node.slug}` : node.slug;
      srcToOut.set(key(node.srcPath), {
        outFile: path.join(dir, 'index.md'),
        outRel: `${rel}/index.md`,
        category: { dir, title: node.title },
      });
      node.children.forEach(c => assign(c, dir, rel));
    } else {
      srcToOut.set(key(node.srcPath), {
        outFile: path.join(parentDir, `${node.slug}.md`),
        outRel: parentRel ? `${parentRel}/${node.slug}.md` : `${node.slug}.md`,
      });
    }
  }
  root.children.forEach(c => assign(c, OUT_DIR, ''));
  return srcToOut;
}

// ---- Rewrite content ---------------------------------------------------------
// Only matches links whose URL ends in .md (+ optional #anchor). The URL body
// tolerates one level of balanced parens — Notion paths like
// "Serverless Cloud (GCP ⇆ AWS)/... (Apr 2026) <hash>.md" contain literal parens.
const LINK_RE = /\[([^\]]+)\]\(((?:[^()]|\([^()]*\))*?\.md(?:#[^)]*)?)\)/g;

function rewriteLinks(content, srcMdPath, srcToOut) {
  return content.replace(LINK_RE, (full, text, target) => {
    if (/^(https?:|mailto:|#)/i.test(target)) return full;
    if (!/\.md/i.test(target)) return full;
    let decoded;
    try { decoded = decodeURIComponent(target.split('#')[0]); } catch { decoded = target.split('#')[0]; }
    const absTarget = key(path.join(path.dirname(srcMdPath), decoded));
    const dest = srcToOut.get(absTarget);
    if (!dest) {
      console.warn('  [warn] unresolved link:', target, 'in', path.basename(srcMdPath));
      return full;
    }
    const fromDir = path.dirname(srcToOut.get(key(srcMdPath)).outFile);
    let relLink = path.relative(fromDir, dest.outFile).split(path.sep).join('/');
    if (!relLink.startsWith('.')) relLink = './' + relLink;
    return `[${text}](${relLink})`;
  });
}

function addFrontmatter(content, position, label) {
  const fm = ['---', `sidebar_position: ${position}`, `sidebar_label: ${JSON.stringify(label)}`, '---', '', ''].join('\n');
  return fm + content;
}

// ---- Run ---------------------------------------------------------------------
function emptyDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const root = buildTree();
const srcToOut = assignOutputs(root);
emptyDir(OUT_DIR);

let count = 0;
function emit(node, position) {
  const dest = srcToOut.get(key(node.srcPath));
  fs.mkdirSync(path.dirname(dest.outFile), { recursive: true });
  let content = fs.readFileSync(node.srcPath, 'utf8');
  content = rewriteLinks(content, node.srcPath, srcToOut);

  if (node.children.length > 0) {
    // write _category_.json for the folder
    const catFile = path.join(dest.category.dir, '_category_.json');
    fs.writeFileSync(catFile, JSON.stringify({
      label: dest.category.title,
      position,
      link: { type: 'doc', id: 'index' },
    }, null, 2) + '\n');
    content = addFrontmatter(content, position, node.title);
  } else {
    content = addFrontmatter(content, position, node.title);
  }
  fs.writeFileSync(dest.outFile, content);
  count++;
  node.children.forEach((c, i) => emit(c, i + 1));
}

// root index -> intro.md with slug /
{
  const dest = srcToOut.get(key(root.srcPath));
  let content = fs.readFileSync(root.srcPath, 'utf8');
  content = rewriteLinks(content, root.srcPath, srcToOut);
  content = ['---', 'sidebar_position: 0', 'slug: /', 'sidebar_label: "Trang chủ"', '---', '', ''].join('\n') + content;
  fs.writeFileSync(dest.outFile, content);
  count++;
}
root.children.forEach((c, i) => emit(c, i + 1));

console.log(`Converted ${count} documents into ${path.relative(PROJECT_ROOT, OUT_DIR)}`);
