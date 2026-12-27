import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { Marked } from 'marked';
import hljs from 'highlight.js';

const ROOT = process.cwd();
const WIKI_DIR = path.join(ROOT, 'wiki');
const DOCS_DIR = path.join(ROOT, 'docs');
const GITHUB_USER = '0xdya';

const CALLOUT_MAP = {
  NOTE: { cls: 'note-purple', label: 'ملاحظة' },
  IMPORTANT: { cls: 'note-purple', label: 'مهم' },
  TIP: { cls: 'note-green', label: 'نصيحة' },
  WARNING: { cls: 'note-yellow', label: 'تحذير' },
  CAUTION: { cls: 'note-red', label: 'تنبيه' },
};

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function slugifyHeading(text, usedIds) {
  const clean = text
    .replace(/<[^>]*>/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-') || 'section';

  let candidate = clean;
  let i = 2;
  while (usedIds.has(candidate)) {
    candidate = `${clean}-${i++}`;
  }
  usedIds.add(candidate);
  return candidate;
}

function extractFirstH1AndSummary(markdown) {
  const lines = markdown.split(/\r?\n/);
  let h1 = null;
  let h1LineIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^#\s+(.+)$/);
    if (match) {
      h1 = match[1].trim();
      h1LineIndex = i;
    }
    break;
  }

  let body = markdown;
  if (h1LineIndex !== -1) {
    lines.splice(h1LineIndex, 1);
    body = lines.join('\n').replace(/^\s+/, '');
  }

  const paraLines = [];
  for (const line of body.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) {
      if (paraLines.length > 0) break;
      continue;
    }
    if (t.startsWith('#') || t.startsWith('```') || t.startsWith('>') || t.startsWith('|') || t.startsWith('- ') || t.startsWith('* ')) {
      if (paraLines.length > 0) break;
      continue;
    }
    paraLines.push(t);
  }

  const summary = paraLines
    .join(' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();

  return { h1, body, summary };
}

function renderMarkdown(markdownBody, options) {
  const headings = [];
  const usedIds = new Set();
  const marked = new Marked({ gfm: true, breaks: false });

  const renderer = {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      const plain = html.replace(/<[^>]*>/g, '').trim();
      const id = slugifyHeading(plain, usedIds);

      if (depth === 2 || depth === 3) {
        headings.push({ depth, id, text: plain });
      }

      const gifHtml =
        depth === 2 && options.icon && options.icon !== 'none'
          ? `<img class="heading-gif" width="18" height="18" src="../gif/${escapeHtml(options.icon)}" alt="" aria-hidden="true"> `
          : '';

      return `<h${depth} id="${escapeHtml(id)}">${gifHtml}${html} <a class="heading-anchor" href="#${escapeHtml(id)}" aria-label="رابط القسم">#</a></h${depth}>\n`;
    },

    code({ text, lang }) {
      const language = (lang || '').trim().split(/\s+/)[0];
      let highlighted;
      if (language && hljs.getLanguage(language)) {
        highlighted = hljs.highlight(text, { language }).value;
      } else {
        highlighted = hljs.highlightAuto(text).value;
      }
      const displayLang = escapeHtml(language || 'text');
      const langClass = language ? `language-${escapeHtml(language)}` : '';
      return `
<div class="code-block">
  <div class="code-block-header">
    <span>${displayLang}</span>
    <button type="button" class="copy-btn" onclick="copyCode(this)">نسخ</button>
  </div>
  <pre><code class="hljs ${langClass}">${highlighted}</code></pre>
</div>\n`;
    },

    table(token) {
      const headers = token.header.map((cell) =>
        this.parser.parseInline(cell.tokens).replace(/<[^>]*>/g, '').trim()
      );

      let headerHtml = '<tr>';
      for (const cell of token.header) {
        const align = cell.align ? ` style="text-align:${cell.align}"` : '';
        headerHtml += `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
      }
      headerHtml += '</tr>';

      let bodyHtml = '';
      for (const row of token.rows) {
        bodyHtml += '<tr>';
        row.forEach((cell, idx) => {
          const align = cell.align ? ` style="text-align:${cell.align}"` : '';
          const label = escapeHtml(headers[idx] || '');
          bodyHtml += `<td data-label="${label}"${align}>${this.parser.parseInline(cell.tokens)}</td>`;
        });
        bodyHtml += '</tr>';
      }

      return `
<div tabindex="0" role="region" aria-label="جدول" class="table-wrapper">
  <table>
    <thead>${headerHtml}</thead>
    <tbody>${bodyHtml}</tbody>
  </table>
</div>\n`;
    },

    blockquote({ tokens }) {
      const innerHtml = this.parser.parse(tokens);
      const match = innerHtml.match(/^\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*([\s\S]*?)<\/p>([\s\S]*)$/i);
      if (match) {
        const kind = match[1].toUpperCase();
        const cfg = CALLOUT_MAP[kind] || CALLOUT_MAP.NOTE;
        const firstPara = match[2].trim() ? `<p>${match[2].trim()}</p>` : '';
        const rest = match[3] || '';
        return `
<div class="note ${cfg.cls}">
  <div class="note-title">${cfg.label}</div>
  <div class="note-content">${firstPara}${rest}</div>
</div>\n`;
      }
      return `<blockquote>${innerHtml}</blockquote>\n`;
    },
  };

  marked.use({ renderer });
  const html = marked.parse(markdownBody);
  return { html, headings };
}

function buildTocHtml(headings) {
  if (headings.length < 3) return '';

  const groups = [];
  for (const h of headings) {
    if (h.depth === 2 || groups.length === 0) {
      groups.push({ parent: h, children: [] });
    } else {
      groups[groups.length - 1].children.push(h);
    }
  }

  const items = groups
    .map(({ parent, children }) => {
      const parentLink = `<a href="#${escapeHtml(parent.id)}">${escapeHtml(parent.text)}</a>`;
      if (children.length === 0) {
        return `<li class="toc-item">${parentLink}</li>`;
      }
      const subItems = children
        .map((c) => `<li><a href="#${escapeHtml(c.id)}">${escapeHtml(c.text)}</a></li>`)
        .join('\n          ');
      return `<li class="toc-item">
          <details open class="toc-group">
            <summary>${parentLink}</summary>
            <ul class="toc-sublist">
              ${subItems}
            </ul>
          </details>
        </li>`;
    })
    .join('\n        ');

  return `
      <nav class="toc" aria-label="محتويات الصفحة">
        <div class="toc-header">
          <div class="toc-title">📑 محتويات الصفحة</div>
          <button type="button" class="toc-toggle-all" id="toc-toggle-all" aria-expanded="true">غلق الفهرس</button>
        </div>
        <ul class="toc-list" id="toc-list">
          ${items}
        </ul>
      </nav>`;
}

function buildFooterHtml(article) {
  const repoFull = article.repo;
  const githubUrl = repoFull ? `https://github.com/${repoFull}` : `https://github.com/${GITHUB_USER}/d1wiki`;
  const aboutHtml =
    article.footerAbout ||
    `مقال تقني منشور ضمن موسوعة <strong>d1wiki</strong> — دليل موحد للمقالات والسكربتات والمشاريع مفتوحة المصدر.`;

  const distBtns = [];
  if (article.npm) {
    const npmUrl = article.npm.startsWith('http') ? article.npm : `https://www.npmjs.com/package/${article.npm}`;
    distBtns.push(`<a href="${escapeHtml(npmUrl)}" target="_blank" rel="noopener" class="wf-btn">npm</a>`);
  }
  if (article.jsdelivr) {
    distBtns.push(`<a href="${escapeHtml(article.jsdelivr)}" target="_blank" rel="noopener" class="wf-btn">jsDelivr</a>`);
  }

  return `
      <footer class="wf">
        <div class="wf-main">
          <div>
            <div class="wf-label">${escapeHtml(article.slug)}</div>
            <p class="wf-desc">${aboutHtml}</p>
          </div>
          <div class="wf-links">
            <div class="wf-group">
              <p class="wf-group-label">المشروع</p>
              <div class="wf-btns">
                ${
                  repoFull
                    ? `<a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener" class="wf-btn wf-btn-star">★ نجمة على GitHub</a>
                       <a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener" class="wf-btn">الكود المصدري</a>`
                    : `<a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener" class="wf-btn">مستودع d1wiki</a>`
                }
                <a href="../" class="wf-btn">كل المقالات</a>
              </div>
            </div>
            ${
              distBtns.length
                ? `<div class="wf-group">
                    <p class="wf-group-label">التوزيع</p>
                    <div class="wf-btns">${distBtns.join('\n                ')}</div>
                  </div>`
                : ''
            }
          </div>
        </div>
        <div class="wf-bottom">
          <span class="wf-credit">
            صُنع بواسطة <a href="https://0xdya.vercel.app" target="_blank" rel="noopener">@ضياء‌الدين</a>
          </span>
          <button type="button" class="wf-btn wf-theme" id="theme-toggle">
            ◐ تغيير الثيم
          </button>
        </div>
      </footer>`;
}

function renderArticlePage(article, contentHtml, headings) {
  const tocHtml = article.toc ? buildTocHtml(headings) : '';
  const subtitleHtml = article.description
    ? `<p class="article-subtitle">${escapeHtml(article.description)}</p>`
    : '';
  const repoScript = article.repo
    ? `<script>loadGHMeta(${JSON.stringify(article.repo)});</script>`
    : '';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(article.lang)}" dir="${escapeHtml(article.dir)}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(article.title)} — d1wiki</title>
  <meta name="author" content="0xdya">
  <meta name="description" content="${escapeHtml(article.description || article.title)}">
  <meta property="og:title" content="${escapeHtml(article.title)} — d1wiki">
  <meta property="og:description" content="${escapeHtml(article.description || article.title)}">
  <meta property="og:type" content="article">
  <link rel="icon" href="../d1logo.png" type="image/png">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css">
  <link rel="stylesheet" href="../css/style.css">
</head>
<body>
  <div class="container">
    <nav class="topbar">
      <div class="topbar-content">
        <a href="../" class="topbar-brand">d1wiki</a>
        <div class="gh-meta" id="gh-meta">
          ${article.repo ? '<div class="gh-loading-bar"></div>' : '<a class="gh-link" href="../">الرئيسية</a>'}
        </div>
      </div>
    </nav>

    <main class="content">
      <div class="breadcrumb">
        <a href="../">d1wiki</a>
        <span>/</span>
        <span>${escapeHtml(article.title)}</span>
      </div>

      <h1 class="article-title">${escapeHtml(article.title)}</h1>
      ${subtitleHtml}
      ${tocHtml}

      <article class="markdown-body">
        ${contentHtml}
      </article>

      ${buildFooterHtml(article)}
    </main>
  </div>

  <script src="../js/script.js"></script>
  ${repoScript}
</body>
</html>
`;
}

function renderIndexPage(articles) {
  const articlesJson = JSON.stringify(
    articles.map((a) => ({
      slug: a.slug,
      title: a.title,
      description: a.description,
      repo: a.repo || null,
      showContributors: a.showContributors,
      date: a.date,
      tags: a.tags,
      articlePath: `./${a.slug}/`,
    })),
    null,
    2
  );

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>d1wiki</title>
  <meta name="author" content="0xdya">
  <meta http-equiv="Content-Language" content="ar">
  <meta name="description" content="موقع عربي أشارك فيه شروحاتي التقنية">
  <meta name="keywords" content="d1wiki, d1, wiki, 0xdya">
  <meta name="robots" content="index, follow">
  <meta property="og:title" content="d1wiki">
  <meta property="og:description" content="موقع عربي أشارك فيه شروحاتي التقنية">
  <meta property="og:image" content="https://d1wiki.vercel.app/d1logo.png">
  <meta property="og:url" content="https://d1wiki.vercel.app/">
  <meta property="og:type" content="website">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="icon" href="./d1logo.png" type="image/png">
  <link rel="canonical" href="https://d1wiki.vercel.app/">
  <link href="https://cdn.jsdelivr.net/npm/fork-corner/dist/fork-corner.min.css" rel="stylesheet" />
  <style>
    :root {
      --bg: #080808;
      --surface: #0a0a0a;
      --surface-secondary: #21262d;
      --border: #ffffff14;
      --border-hover: #88888888;
      --text-main: #c9d1d9;
      --text-muted: #8b949e;
      --accent: #f0f6fc;
      --link: #58a6ff;
      --purple: #a855f7;
      --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
      --radius: 8px;
      --transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }

    *, *::before, *::after { box-sizing: border-box; }

    body {
      font-family: var(--font-sans);
      background-color: var(--bg);
      margin: 0;
      color: var(--text-main);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      width: 100%;
      max-width: 840px;
      margin: 0 auto;
      padding: 60px 22px;
      min-height: 100vh;
    }

    .header {
      text-align: center;
      margin-bottom: 40px;
      position: relative;
    }

    .header h1 {
      font-size: 3rem;
      font-weight: 900;
      margin: 0 0 10px;
      color: var(--accent);
      letter-spacing: -1px;
    }

    .header p {
      margin: 0;
      color: var(--text-muted);
      font-size: 1.1rem;
    }

    .header::after {
      content: "";
      display: block;
      width: 60px;
      height: 4px;
      background: var(--purple);
      margin: 28px auto 0;
      border-radius: 2px;
    }

    .search-bar {
      margin-bottom: 28px;
    }

    .search-input {
      width: 100%;
      padding: 12px 16px;
      background: var(--surface);
      border: 1px dashed var(--border);
      border-radius: var(--radius);
      color: var(--accent);
      font-family: inherit;
      font-size: 1rem;
      outline: none;
      transition: border-color var(--transition);
    }

    .search-input:focus {
      border-style: solid;
      border-color: var(--purple);
    }

    .search-input::placeholder {
      color: var(--text-muted);
    }

    .articles { display: grid; gap: 24px; }

    .card {
      background: transparent;
      border: 1px dashed var(--border);
      border-radius: 8px;
      padding: 24px;
      transition: all var(--transition);
    }

    .card:hover {
      border-color: var(--border-hover);
      border-style: solid;
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .card h2 {
      font-size: 1.55rem;
      margin: 0;
      color: var(--accent);
      font-weight: 800;
    }

    .card h2 a {
      color: inherit;
      text-decoration: none;
    }

    .card h2 a:hover {
      color: var(--link);
    }

    .lang-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--text-muted);
    }

    .lang-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }

    .card p {
      font-size: 1.1rem;
      color: var(--text-main);
      margin: 0 0 18px;
      opacity: 0.9;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 16px;
    }

    .tag {
      font-size: 12px;
      color: var(--text-muted);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      padding: 2px 10px;
      border-radius: 999px;
    }

    .gh-stats {
      display: flex;
      gap: 20px;
      font-size: 14px;
      color: var(--text-muted);
      margin-bottom: 18px;
      flex-wrap: wrap;
    }

    .gh-stats span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 15px;
      padding-top: 18px;
      border-top: 1px solid var(--border);
    }

    .card-footer .updated {
      font-size: 13px;
      color: var(--text-muted);
    }

    .card-actions { display: flex; gap: 12px; }

    .btn {
      display: inline-flex;
      align-items: center;
      padding: 8px 18px;
      text-decoration: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      transition: all var(--transition);
    }

    .btn-primary {
      background: var(--accent);
      color: var(--bg) !important;
    }

    .btn-ghost {
      background: var(--surface-secondary);
      color: var(--accent);
      border: 1px solid var(--border);
    }

    .btn:hover { opacity: 0.9; transform: translateY(-1px); }

    .contributors {
      margin: 18px 0;
      padding: 12px;
      background: rgba(168, 85, 247, 0.05);
      border-right: 3px solid var(--purple);
    }

    .contributors-title {
      font-size: 0.85rem;
      color: var(--purple);
      margin-bottom: 10px;
      font-weight: 700;
    }

    .contributors-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .contributor-item {
      display: flex;
      align-items: center;
      gap: 8px;
      text-decoration: none;
      color: var(--text-main);
      font-size: 12px;
      padding: 4px 4px 4px 8px;
      border-radius: 200px;
      border: 1px solid var(--border);
      background: var(--surface);
      transition: border-color var(--transition);
    }

    .contributor-item:hover { border-color: var(--purple); }

    .contributor-avatar {
      width: 22px;
      height: 22px;
      border-radius: 50%;
    }

    .empty-state {
      text-align: center;
      padding: 40px 20px;
      color: var(--text-muted);
      border: 1px dashed var(--border);
      border-radius: var(--radius);
    }

    .footer {
      margin-top: 80px;
      padding: 40px 0;
      border-top: 1px solid var(--border);
      text-align: center;
      font-size: 0.95rem;
      color: var(--text-muted);
    }

    .footer a { color: var(--link); text-decoration: none; }
  </style>
</head>
<body>

<a href="https://github.com/0xdya/d1wiki" target="_blank" id="fork-corner"
   class="fork-corner fc-size-small fc-pos-tr fc-animate-grow fc-theme-github"></a>

<div class="container">
  <div class="header">
    <h1>d1wiki</h1>
    <p>دليل موحد لكل المقالات والسكربتات التي أكتبها</p>
  </div>

  <div class="search-bar">
    <input type="search" id="wiki-search" class="search-input" placeholder="ابحث في المقالات والشروحات..." aria-label="ابحث في المقالات">
  </div>

  <div class="articles" id="projects-container"></div>

  <div class="footer">developed by <a href="https://0xdya.vercel.app/">@0xdya</a></div>
</div>

<script>
const ARTICLES = ${articlesJson};

const LANG_COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572A5',
  Rust: '#dea584',
  Go: '#00ADD8',
  Shell: '#89e051',
  Bash: '#89e051',
  CSS: '#563d7c',
  HTML: '#e34c26',
  C: '#555555',
  Lua: '#000080',
  Ruby: '#701516',
  default: '#8b8b8b',
};

const ICONS = {
  star: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>',
  fork: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/></svg>',
};

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('ar-DZ', { year: 'numeric', month: 'short', day: 'numeric' });
}

function createCard(article) {
  const safeId = article.slug.replace(/[^a-zA-Z0-9_-]/g, '-');
  const div = document.createElement('div');
  div.className = 'card';
  div.id = 'card-' + safeId;

  const tagsHtml = article.tags && article.tags.length
    ? '<div class="tags">' + article.tags.map(t => '<span class="tag">#' + t + '</span>').join('') + '</div>'
    : '';

  const ghBtn = article.repo
    ? '<a class="btn btn-ghost" href="https://github.com/' + article.repo + '" target="_blank" rel="noopener">GitHub</a>'
    : '';

  div.innerHTML = \`
    <div class="card-header">
      <h2><a href="\${article.articlePath}">\${article.title}</a></h2>
    </div>
    <p id="desc-\${safeId}">\${article.description || ''}</p>
    \${tagsHtml}
    <div class="gh-stats" id="stats-\${safeId}" style="display:none"></div>
    \${article.showContributors && article.repo ? '<div class="contributors" id="contributors-' + safeId + '"></div>' : ''}
    <div class="card-footer">
      <span class="updated" id="updated-\${safeId}">\${article.date ? 'تاريخ النشر: ' + formatDate(article.date) : ''}</span>
      <div class="card-actions">
        \${ghBtn}
        <a class="btn btn-primary" href="\${article.articlePath}">اقرأ المزيد</a>
      </div>
    </div>
  \`;
  return { div, safeId };
}

async function fetchRepo(repoFull) {
  const cacheKey = 'gh-repo-' + repoFull;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    const { data, expiry } = JSON.parse(cached);
    if (Date.now() < expiry) return data;
  }
  const res = await fetch('https://api.github.com/repos/' + repoFull);
  if (!res.ok) throw new Error(res.status);
  const data = await res.json();
  localStorage.setItem(cacheKey, JSON.stringify({ data, expiry: Date.now() + 3600000 }));
  return data;
}

async function fetchContributors(repoFull) {
  const res = await fetch('https://api.github.com/repos/' + repoFull + '/contributors');
  if (!res.ok) return [];
  return res.json();
}

function renderList(filter = '') {
  const container = document.getElementById('projects-container');
  container.innerHTML = '';
  const q = filter.trim().toLowerCase();

  const filtered = ARTICLES.filter(a => {
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      (a.description || '').toLowerCase().includes(q) ||
      (a.tags || []).some(t => t.toLowerCase().includes(q))
    );
  });

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty-state">لا توجد مقالات مطابقة للبحث.</div>';
    return;
  }

  for (const article of filtered) {
    const { div, safeId } = createCard(article);
    container.appendChild(div);

    if (article.repo) {
      fetchRepo(article.repo).then(data => {
        const header = div.querySelector('.card-header');
        const stats = document.getElementById('stats-' + safeId);
        const updated = document.getElementById('updated-' + safeId);
        const desc = document.getElementById('desc-' + safeId);

        if (!article.description && data.description) desc.textContent = data.description;
        if (data.language && !header.querySelector('.lang-badge')) {
          const badge = document.createElement('span');
          badge.className = 'lang-badge';
          badge.innerHTML = '<span class="lang-dot" style="background:' + (LANG_COLORS[data.language] || LANG_COLORS.default) + '"></span>' + data.language;
          header.appendChild(badge);
        }
        stats.innerHTML = \`
          <span>\${ICONS.star} \${data.stargazers_count.toLocaleString('ar')}</span>
          <span>\${ICONS.fork} \${data.forks_count.toLocaleString('ar')}</span>
          \${data.license ? '<span>📄 ' + data.license.spdx_id + '</span>' : ''}
        \`;
        stats.style.display = 'flex';
        updated.textContent = 'آخر تحديث: ' + formatDate(data.pushed_at);

        if (article.showContributors) {
          fetchContributors(article.repo).then(users => {
            const cEl = document.getElementById('contributors-' + safeId);
            if (!cEl || !users.length) return;
            cEl.innerHTML = '<div class="contributors-title">المساهمون:</div><div class="contributors-list">' +
              users.map(u => \`<a href="\${u.html_url}" target="_blank" rel="noopener" class="contributor-item"><img src="\${u.avatar_url}" alt="\${u.login}" class="contributor-avatar"><span>\${u.login}</span></a>\`).join('') +
              '</div>';
          });
        }
      }).catch(() => {});
    }
  }
}

document.getElementById('wiki-search').addEventListener('input', (e) => renderList(e.target.value));
renderList();
</script>
<script src="https://cdn.jsdelivr.net/npm/fork-corner/dist/fork-corner.min.js" defer></script>
</body>
</html>
`;
}

function render404Page() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 — d1wiki</title>
  <link rel="icon" href="/d1logo.png" type="image/png">
  <link rel="stylesheet" href="/css/style.css">
  <style>
    .not-found {
      min-height: 80vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 16px;
    }
    .not-found-code {
      font-family: var(--font-mono);
      font-size: 4.5rem;
      font-weight: 900;
      color: var(--note-purple-border);
      line-height: 1;
    }
    .not-found p {
      text-indent: 0;
      color: var(--text-muted);
      max-width: 420px;
    }
  </style>
</head>
<body>
  <div class="container">
    <main class="not-found">
      <div class="not-found-code">404</div>
      <h1>الصفحة غير موجودة</h1>
      <p>يبدو أن الرابط الذي تحاول الوصول إليه غير متوفر أو تم نقله.</p>
      <a href="/" class="wf-btn wf-btn-star">العودة إلى الرئيسية</a>
    </main>
  </div>
</body>
</html>
`;
}

function main() {
  if (!fs.existsSync(WIKI_DIR)) {
    fs.mkdirSync(WIKI_DIR, { recursive: true });
  }

  const files = fs
    .readdirSync(WIKI_DIR)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'));

  const articles = [];

  for (const file of files) {
    const filePath = path.join(WIKI_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    const stat = fs.statSync(filePath);
    const { data, content } = matter(raw);

    if (data.draft === true) continue;

    const baseSlug = file.replace(/\.md$/i, '').trim().toLowerCase().replace(/\s+/g, '-');
    const slug = (data.slug || baseSlug).toString().trim();
    const { h1, body, summary } = extractFirstH1AndSummary(content);

    const title = data.title || h1 || slug;
    const description = data.subtitle || data.description || summary || '';
    const lang = data.lang || 'ar';
    const dir = data.dir || (lang === 'ar' ? 'rtl' : 'ltr');
    const repoRaw = data.repo ? String(data.repo).trim() : '';
    const repo = repoRaw ? (repoRaw.includes('/') ? repoRaw : `${GITHUB_USER}/${repoRaw}`) : '';

    const article = {
      slug,
      title,
      description,
      repo,
      showContributors: Boolean(data.showContributors),
      lang,
      dir,
      date: data.date ? new Date(data.date).toISOString() : stat.mtime.toISOString(),
      order: typeof data.order === 'number' ? data.order : 999,
      tags: Array.isArray(data.tags) ? data.tags : [],
      icon: data.icon || '4.gif',
      npm: data.npm || '',
      jsdelivr: data.jsdelivr || '',
      footerAbout: data.footerAbout || '',
      toc: data.toc !== false,
    };

    const { html, headings } = renderMarkdown(body, { icon: article.icon });
    const outDir = path.join(DOCS_DIR, slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), renderArticlePage(article, html, headings), 'utf8');

    articles.push(article);
    console.log(`✓ Built docs/${slug}/index.html`);
  }

  articles.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return new Date(b.date) - new Date(a.date);
  });

  fs.writeFileSync(path.join(DOCS_DIR, 'articles.json'), JSON.stringify(articles, null, 2), 'utf8');
  fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), renderIndexPage(articles), 'utf8');
  fs.writeFileSync(path.join(DOCS_DIR, '404.html'), render404Page(), 'utf8');

  console.log(`✓ Built docs/index.html (${articles.length} articles)`);
}

main();
