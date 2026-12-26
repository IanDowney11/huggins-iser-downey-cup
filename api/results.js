// Shared results store: a results.json file on the "data" branch of this repo.
// Env vars (set in Vercel): GITHUB_TOKEN, DATA_REPO (owner/name), DATA_BRANCH (default "data")
const REPO = process.env.DATA_REPO;
const BRANCH = process.env.DATA_BRANCH || 'data';
const FILE = 'results.json';
const API = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
const headers = {
  Authorization: `token ${process.env.GITHUB_TOKEN}`,
  Accept: 'application/vnd.github.v3+json',
  'User-Agent': 'fc27-cup',
};

async function load() {
  const res = await fetch(`${API}?ref=${BRANCH}&t=${Date.now()}`, { headers, cache: 'no-store' });
  if (res.status === 404) return { data: {}, sha: null };
  if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
  const json = await res.json();
  const text = Buffer.from(json.content, 'base64').toString('utf8');
  return { data: JSON.parse(text || '{}'), sha: json.sha };
}

async function save(data, sha, message) {
  const body = {
    message,
    branch: BRANCH,
    content: Buffer.from(JSON.stringify(data, null, 2)).toString('base64'),
  };
  if (sha) body.sha = sha;
  const res = await fetch(API, { method: 'PUT', headers, body: JSON.stringify(body) });
  return res;
}

function validScore(s) {
  return Number.isInteger(s) && s >= 0 && s <= 99;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const { data } = await load();
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { key, result, password, check } = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      if (!process.env.EDIT_PASSWORD || password !== process.env.EDIT_PASSWORD) {
        return res.status(401).json({ error: 'Wrong password' });
      }
      if (check) return res.status(200).json({ ok: true });
      if (typeof key !== 'string' || !/^(L:\d+-\d+|SF1|SF2|F)$/.test(key)) {
        return res.status(400).json({ error: 'Bad match key' });
      }
      let clean = null;
      if (result) {
        const h = Number(result.h), a = Number(result.a);
        if (!validScore(h) || !validScore(a)) return res.status(400).json({ error: 'Bad score' });
        clean = { h, a };
        for (const k of ['rh', 'ra']) {
          if (result[k] == null || result[k] === 0) continue;
          const n = Number(result[k]);
          if (!Number.isInteger(n) || n < 0 || n > 11) return res.status(400).json({ error: 'Bad red cards' });
          if (n) clean[k] = n;
        }
        if (key[0] !== 'L' && h === a) {
          if (result.pens !== 'h' && result.pens !== 'a') {
            return res.status(400).json({ error: 'Knockout draw needs a penalty winner' });
          }
          clean.pens = result.pens;
        }
      }

      // Read-modify-write with retry in case two people save at the same moment
      for (let attempt = 0; attempt < 4; attempt++) {
        const { data, sha } = await load();
        if (clean) data[key] = clean;
        else delete data[key];
        const r = await save(data, sha, `${clean ? 'Result' : 'Clear'} ${key}`);
        if (r.ok) return res.status(200).json(data);
        if (r.status !== 409 && r.status !== 422) throw new Error(`GitHub write failed: ${r.status}`);
      }
      return res.status(409).json({ error: 'Busy, please try again' });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
