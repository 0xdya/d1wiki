const themeToggle = document.getElementById('theme-toggle');
const body = document.body;

const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'blue') {
    body.classList.add('blue-theme');
}

function toggleTheme() {
    body.classList.toggle('blue-theme');
    localStorage.setItem('theme', body.classList.contains('blue-theme') ? 'blue' : 'black');
}

if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
}

const tocToggleAll = document.getElementById('toc-toggle-all');
const tocList = document.getElementById('toc-list');
if (tocToggleAll && tocList) {
    tocToggleAll.addEventListener('click', () => {
        const isHidden = tocList.hidden;
        tocList.hidden = !isHidden;
        tocToggleAll.setAttribute('aria-expanded', String(isHidden));
        tocToggleAll.textContent = isHidden ? 'غلق الفهرس' : 'فتح الفهرس';
    });
}

function copyCode(btn) {
    const pre = btn.closest('.code-block')?.querySelector('pre code');
    if (!pre) return;
    navigator.clipboard.writeText(pre.innerText).then(() => {
        btn.textContent = '✓ تم';
        btn.classList.add('copied');
        setTimeout(() => {
            btn.textContent = 'نسخ';
            btn.classList.remove('copied');
        }, 1800);
    });
}

const GH_ICONS = {
    star: `<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>`,
    fork: `<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/></svg>`,
    github: `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`
};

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
    Ruby: '#701516'
};

async function loadGHMeta(repoFullName) {
    const meta = document.getElementById('gh-meta');
    if (!meta || !repoFullName) return;
    const githubUrl = `https://github.com/${repoFullName}`;
    try {
        const cacheKey = `gh-meta-${repoFullName}`;
        const cached = localStorage.getItem(cacheKey);
        let d;
        if (cached) {
            const parsed = JSON.parse(cached);
            if (Date.now() < parsed.expiry) d = parsed.data;
        }
        if (!d) {
            const res = await fetch(`https://api.github.com/repos/${repoFullName}`, {
                headers: { 'Accept': 'application/vnd.github+json' }
            });
            if (!res.ok) throw new Error();
            d = await res.json();
            localStorage.setItem(cacheKey, JSON.stringify({ data: d, expiry: Date.now() + 3600000 }));
        }
        const color = LANG_COLORS[d.language] || '#8b8b8b';
        meta.innerHTML = `
            <span>${GH_ICONS.star} ${d.stargazers_count}</span>
            <span>${GH_ICONS.fork} ${d.forks_count}</span>
            ${d.language ? `<span><span class="lang-dot" style="background:${color}"></span>${d.language}</span>` : ''}
            <a class="gh-link" href="${githubUrl}" target="_blank" rel="noopener">${GH_ICONS.github} GitHub</a>
        `;
    } catch {
        meta.innerHTML = `<a class="gh-link" href="${githubUrl}" target="_blank" rel="noopener">${GH_ICONS.github} GitHub</a>`;
    }
}
