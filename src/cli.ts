#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

async function fetchWithNodeFetch(url: string) {
  const nf = require('node-fetch');
  return nf.default ? nf.default(url, { headers: { Accept: 'application/json' } }) : nf(url, { headers: { Accept: 'application/json' } });
}

async function main(): Promise<void> {
  const raw = process.argv[2];
  if (!raw) {
    console.error('Usage: npx install <libraryID>[/<component>]');
    process.exitCode = 2;
    return;
  }

  const parts = raw.split('/');
  const libraryID = parts[0];
  const isSingle = parts.length === 2;
  const name = isSingle ? parts[1] : undefined;

  const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001/api';

  const url = isSingle
    ? `${BACKEND_URL.replace(/\/$/, '')}/components/${encodeURIComponent(libraryID)}/${encodeURIComponent(name!)}`
    : `${BACKEND_URL.replace(/\/$/, '')}/components/${encodeURIComponent(libraryID)}`;

  console.log(isSingle
    ? `Fetching component ${libraryID}/${name} from ${url} ...`
    : `Fetching all components for ${libraryID} from ${url} ...`);

  const globalFetch: any = (global as any).fetch;

  let res: any;
  try {
    if (globalFetch) {
      res = await globalFetch(url, { headers: { Accept: 'application/json' } });
    } else {
      res = await fetchWithNodeFetch(url);
    }
  } catch (err: any) {
    console.error('Network error while fetching component:', err?.message ?? err);
    process.exitCode = 4;
    return;
  }

  if (!res.ok) {
    console.error(`Backend returned status ${res.status} ${res.statusText}`);
    try {
      const text = await res.text();
      if (text) console.error('Response body:', text.slice(0, 1000));
    } catch {}
    process.exitCode = 5;
    return;
  }

  let body: any;
  try {
    body = await res.json();
  } catch (err: any) {
    console.error('Failed to parse JSON from backend:', err?.message ?? err);
    process.exitCode = 6;
    return;
  }


  if (isSingle) {
    if (!body || typeof body !== 'object' || !body.files || typeof body.files !== 'object') {
      console.error('Backend response missing expected `files` object for single component. Expected: { files: { "path/to/file": "content" } }');
      process.exitCode = 7;
      return;
    }

    const baseDir = path.join(process.cwd(), 'src', 'component', 'ui', name!);
    try {
      fs.mkdirSync(baseDir, { recursive: true });
    } catch (err: any) {
      console.error('Failed to create destination directory:', err?.message ?? err);
      process.exitCode = 8;
      return;
    }

    const files = body.files as Record<string, string>;
    const written: string[] = [];
    for (const relPath of Object.keys(files)) {
      const content = files[relPath];
      const dest = path.join(baseDir, relPath);
      const dir = path.dirname(dest);
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(dest, content, 'utf8');
        written.push(dest);
      } catch (err: any) {
        console.error('Failed to write file', dest, err?.message ?? err);
        process.exitCode = 9;
        return;
      }
    }

    console.log(`Component ${libraryID}/${name} installed to ${baseDir}`);
    for (const f of written) console.log('  -', path.relative(process.cwd(), f));
    return;
  }

  if (body && typeof body === 'object' && body.components && typeof body.components === 'object') {
    const comps = body.components as Record<string, any>;
    for (const compName of Object.keys(comps)) {
      const comp = comps[compName];
      if (!comp || typeof comp !== 'object' || !comp.files || typeof comp.files !== 'object') {
        console.warn(`Skipping component ${compName}: invalid shape`);
        continue;
      }
      const baseDir = path.join(process.cwd(), 'src', 'component', 'ui', compName);
      try {
        fs.mkdirSync(baseDir, { recursive: true });
      } catch (err: any) {
        console.error('Failed to create destination directory:', err?.message ?? err);
        process.exitCode = 8;
        return;
      }
      const files = comp.files as Record<string, string>;
      for (const relPath of Object.keys(files)) {
        const content = files[relPath];
        const dest = path.join(baseDir, relPath);
        const dir = path.dirname(dest);
        try {
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(dest, content, 'utf8');
          console.log(`Installed ${compName}/${relPath}`);
        } catch (err: any) {
          console.error('Failed to write file', dest, err?.message ?? err);
          process.exitCode = 9;
          return;
        }
      }
    }
    console.log(`Library ${libraryID} installed under src/component/ui/`);
    return;
  }

  if (body && typeof body === 'object' && body.files && typeof body.files === 'object') {
    const files = body.files as Record<string, string>;
    const grouped: Record<string, Record<string, string>> = {};
    for (const key of Object.keys(files)) {
      const idx = key.indexOf('/');
      if (idx <= 0) {
        console.warn(`Skipping file with unexpected key (no component prefix): ${key}`);
        continue;
      }
      const compName = key.slice(0, idx);
      const rel = key.slice(idx + 1);
      grouped[compName] = grouped[compName] || {};
      grouped[compName][rel] = files[key];
    }
    for (const compName of Object.keys(grouped)) {
      const baseDir = path.join(process.cwd(), 'src', 'component', 'ui', compName);
      try {
        fs.mkdirSync(baseDir, { recursive: true });
      } catch (err: any) {
        console.error('Failed to create destination directory:', err?.message ?? err);
        process.exitCode = 8;
        return;
      }
      for (const relPath of Object.keys(grouped[compName])) {
        const content = grouped[compName][relPath];
        const dest = path.join(baseDir, relPath);
        const dir = path.dirname(dest);
        try {
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(dest, content, 'utf8');
          console.log(`Installed ${compName}/${relPath}`);
        } catch (err: any) {
          console.error('Failed to write file', dest, err?.message ?? err);
          process.exitCode = 9;
          return;
        }
      }
    }
    console.log(`Library ${libraryID} installed under src/component/ui/`);
    return;
  }

  console.error('Backend response did not contain `components` nor `files` in a recognizable shape for library install.');
  process.exitCode = 7;
}

// run
main().catch(err => {
  console.error('Unexpected error:', err && err.stack ? err.stack : err);
  process.exit(1);
});
