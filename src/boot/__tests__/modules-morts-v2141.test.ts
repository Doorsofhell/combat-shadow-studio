import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

/**
 * 2.14.1 (Youssef, 2026-12-07 : « le tri des fichiers inutilisés comme lot à part »): no module of `src/` is left that nothing imports.
 * The imports are followed from `src/main.tsx` and from the files that tools/build and scripts/ read in `src/`. What only the tests
 * and the measure tools import is listed below, with its reason: it is not in the published bundle either way, and its tests stay.
 * A new orphan fails this test: remove it (move it to `_ARCHIVES_HORS_APPLICATION/code-mort/`) or, if a test or a tool needs it, list it here.
 */
const TEST_ONLY: Record<string, string> = {
  'src/coach/llm.ts': 'branche LLM optionnelle du Coach IA, testée dans coach.test.ts, jamais montée',
  'src/domain/biomech/sheets/index.ts': 'fiches biomécaniques des pilotes, lues par biomech.test.ts',
  'src/domain/biomech/sheets/pilotes.ts': 'idem',
  'src/engine/audit.ts': 'mesures du moteur (glissement, intrusions), lues par les tests et src/test/animAudit.ts',
  'src/engine/fluidity.ts': 'mesure de fluidité, lue par fluidity.test.ts',
  'src/engine/integrity.ts': 'contrôle d’intégrité, lu par integrity.test.ts et registry.ts',
  'src/engine/registry.ts': 'registre des mouvements, lu par registry.test.ts',
  'src/store/timer.ts': 'minuteur, lu par store.test.ts',
  'src/ui/theme/disciplines.ts': 'palette des disciplines, lue par disciplines.test.ts',
};

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f).replace(/\\/g, '/')]));
const IMPORT = /(?:from\s+|import\s*\(\s*|import\s+|new URL\(\s*)['"](\.[^'"]*)['"]/g;

describe('modules de src/ : aucun orphelin', () => {
  const files = new Set(walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.d.ts')));
  const resolve = (from: string, spec: string) => {
    const base = normalize(join(dirname(from), spec)).replace(/\\/g, '/');
    return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => base + e).find((p) => files.has(p));
  };
  const reach = () => {
    const seen = new Set<string>();
    const todo = ['src/main.tsx'];
    // what the build tools and scripts read in src/
    for (const d of ['tools/build', 'scripts']) {
      if (!existsSync(d)) continue;
      for (const f of walk(d).filter((x) => /\.(ts|mjs|js)$/.test(x))) {
        for (const m of readFileSync(f, 'utf8').matchAll(/['"][^'"]*?(src\/[^'"]+?)(?:\.tsx?)?['"]/g)) {
          const hit = ['.ts', '.tsx', '/index.ts'].map((e) => m[1] + e).find((p) => files.has(p));
          if (hit) todo.push(hit);
        }
      }
    }
    while (todo.length) {
      const p = todo.pop()!;
      if (seen.has(p) || !files.has(p)) continue;
      seen.add(p);
      for (const m of readFileSync(p, 'utf8').matchAll(IMPORT)) {
        const r = resolve(p, m[1]);
        if (r) todo.push(r);
      }
    }
    return seen;
  };

  it('chaque module est atteint depuis l’application, ou figure dans la liste des modules de test avec sa raison', () => {
    const seen = reach();
    const orphans = [...files].filter((f) => !seen.has(f) && !/(__tests__|\.test\.|^src\/test\/)/.test(f)).sort();
    expect(orphans).toEqual(Object.keys(TEST_ONLY).sort());
  });

  it('la liste des modules de test n’en garde aucun qui a disparu', () => {
    for (const f of Object.keys(TEST_ONLY)) expect(files.has(f), f).toBe(true);
  });
});
