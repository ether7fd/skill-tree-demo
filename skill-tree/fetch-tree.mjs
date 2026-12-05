#!/usr/bin/env node
// GitHub の Issue から機能スキルツリー用の tree.json を書き出す。
// 使い方: GITHUB_TOKEN=xxx node fetch-tree.mjs owner/repo [出力先=tree.json] [--label roadmap]
// Node.js 18 以上（fetch が標準で使えるもの）が必要。追加パッケージは不要。

import { writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const li = args.indexOf('--label');
const label = li >= 0 ? args.splice(li, 2)[1] : '';
const [repo, outPath = 'tree.json'] = args;
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
  console.error('使い方: GITHUB_TOKEN=xxx node fetch-tree.mjs owner/repo [tree.json] [--label ラベル名]');
  process.exit(1);
}

async function gh(path) {
  const r = await fetch('https://api.github.com' + path, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'feature-skill-tree',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
  });
  if (!r.ok) throw new Error(`GitHub API ${r.status}: ${path}\n${await r.text()}`);
  return r.json();
}

async function pages(path, max = 10) {
  const all = [];
  for (let p = 1; p <= max; p++) {
    const sep = path.includes('?') ? '&' : '?';
    const a = await gh(`${path}${sep}per_page=100&page=${p}`);
    all.push(...a);
    if (a.length < 100) break;
  }
  return all;
}

async function main() {
  const items = await pages(`/repos/${repo}/issues?state=all` + (label ? '&labels=' + encodeURIComponent(label) : ''));
  const issues = items.filter((i) => !i.pull_request);
  console.log(`Issue ${issues.length} 件`);

  const out = new Map();
  const idOf = (i) => {
    const rp = (i.repository_url || '').split('/repos/')[1];
    return !rp || rp.toLowerCase() === repo.toLowerCase() ? String(i.number) : `${rp}#${i.number}`;
  };
  const add = (i) => {
    const id = idOf(i);
    if (!out.has(id)) {
      out.set(id, {
        id, title: i.title, url: i.html_url, state: i.state, stateReason: i.state_reason,
        labels: (i.labels || []).map((l) => l.name || l),
        assignees: (i.assignees || []).map((a) => a.login),
        parent: null, blockedBy: [], prs: [],
      });
    }
    return out.get(id);
  };
  issues.forEach(add);

  // 要約フィールドがあれば、子や依存を持つ Issue だけ追加で問い合わせる
  const hasSub = issues.some((i) => 'sub_issues_summary' in i);
  const hasDep = issues.some((i) => 'issue_dependencies_summary' in i);
  const jobs = [];
  for (const i of issues) {
    const me = out.get(idOf(i));
    if (hasSub ? i.sub_issues_summary?.total > 0 : true) {
      jobs.push(async () => {
        for (const c of await gh(`/repos/${repo}/issues/${i.number}/sub_issues?per_page=100`)) add(c).parent = me.id;
      });
    }
    const ds = i.issue_dependencies_summary;
    if (hasDep ? (ds?.total_blocked_by ?? ds?.blocked_by ?? 0) > 0 : i.state === 'open') {
      jobs.push(async () => {
        for (const b of await gh(`/repos/${repo}/issues/${i.number}/dependencies/blocked_by?per_page=100`)) me.blockedBy.push(add(b).id);
      });
    }
  }
  let done = 0;
  const worker = async () => {
    while (jobs.length) {
      const j = jobs.shift();
      try { await j(); } catch (e) { console.warn('一部取得できませんでした:', e.message.split('\n')[0]); }
      done++;
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(`親子・依存の問い合わせ ${done} 件`);

  // PR と Issue の結び付け: 本文/タイトルの Closes #12 など、またはブランチ名 12-xxx / issue-12
  const prs = await pages(`/repos/${repo}/pulls?state=all`, 5);
  const kw = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)/gi;
  for (const p of prs) {
    const ids = new Set();
    for (const m of `${p.title || ''}\n${p.body || ''}`.matchAll(kw)) ids.add(m[1]);
    const ref = p.head?.ref || '';
    const m2 = ref.match(/^(\d+)-/) || ref.match(/(?:issue|gh)[-_/]?(\d+)/i);
    if (m2) ids.add(m2[1]);
    for (const id of ids) {
      out.get(id)?.prs.push({ number: p.number, title: p.title, url: p.html_url, state: p.state, draft: !!p.draft, merged: !!p.merged_at });
    }
  }
  console.log(`PR ${prs.length} 件を確認`);

  const data = { repo, generatedAt: new Date().toISOString(), issues: [...out.values()] };
  await writeFile(outPath, JSON.stringify(data, null, 2));
  console.log(`${outPath} に ${data.issues.length} 件を書き出しました`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
