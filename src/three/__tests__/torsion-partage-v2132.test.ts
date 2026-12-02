import { describe, expect, test } from 'vitest';
import { BufferAttribute, BufferGeometry, Matrix4, Skeleton, SkinnedMesh } from 'three';
import { loadSkinnedBody } from '../../test/skin';
import { TwistRig, ownGeometry } from '../twist';

/**
 * 2.13.2 (Youssef, 2026-12-02 : « premier chargement short déchiré, après refresh tout est OK », tous les coachs).
 * Cause vérifiée : TwistRig.bind marquait la géométrie liée dans `userData.cssTwisted`, or un clone de géométrie
 * PARTAGE l'objet userData de l'original (three : `this.userData = source.userData`). Le marquage d'une copie passait donc
 * au modèle chargé et à toutes les copies suivantes : selon le nombre de fois où le coach avait déjà été construit, le
 * corps et chaque pièce de tenue étaient liés ou non aux os de torsion. Corps non lié + short lié = ourlet déchiré.
 */
function meshOf(body: ReturnType<typeof loadSkinnedBody>, geometry: BufferGeometry) {
  const m = new SkinnedMesh(geometry);
  m.bind(new Skeleton(body.bones as never, body.ibm), new Matrix4());
  return m;
}
function geometryOf(body: ReturnType<typeof loadSkinnedBody>) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(body.pos.slice(), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(body.joints), 4));
  g.setAttribute('skinWeight', new BufferAttribute(body.weights.slice(), 4));
  return g;
}

describe('2.13.2 la liaison aux os de torsion ne dépend pas de l’historique des copies', () => {
  const body = loadSkinnedBody('coaches/nael/photo.glb', 1, (n) => !/eye|lash|brow|high-poly/i.test(n));
  const twist = new TwistRig(body.root);

  test('une copie de géométrie déjà liée ne rend pas la géométrie d’origine « déjà liée »', () => {
    const loaded = geometryOf(body);
    const first = meshOf(body, loaded);
    ownGeometry(first, loaded);
    expect(first.geometry).not.toBe(loaded);
    expect(twist.bind(first)).toBeGreaterThan(0);
    // le modèle chargé reste intact : sa copie suivante se lie aussi, comme la première
    const second = meshOf(body, loaded);
    ownGeometry(second, loaded);
    expect(twist.bind(second)).toBeGreaterThan(0);
    expect(second.skeleton.bones.length).toBe(first.skeleton.bones.length);
    expect(first.skeleton.bones.length).toBeGreaterThan(body.bones.length);
  });

  test('une même géométrie n’est pas liée deux fois', () => {
    const g = geometryOf(body);
    const m = meshOf(body, g);
    expect(twist.bind(m)).toBeGreaterThan(0);
    expect(twist.bind(m)).toBe(0);
  });
});
