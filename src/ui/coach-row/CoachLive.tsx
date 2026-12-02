import { Suspense, lazy, useCallback } from 'react';
import type { ComboPlayer, PlayerEvents } from '../../engine';
import type { DisciplineId } from '../../domain/types';
import { ALL_COACHES } from '../../domain/coaches/catalog';
import { useProfile } from '../../store/profile';
import { useSettings } from '../../store/settings';
import { StageGuard } from '../components/StageGuard';

const CoachStage = lazy(() => import('../../three/CoachStage').then((m) => ({ default: m.CoachStage })));

const NO_EVENTS: PlayerEvents = {};

/**
 * 2.14.0 (Youssef, 2026-12-02 : « utiliser la scène 3D dans les petites fenêtres de sélection de coach, dynamique à chaque
 * changement de discipline… utilise toujours les composants déjà en place »): la fenêtre du coach choisi montre la même scène
 * 3D que l'Accueil (CoachStage : le coach en garde, avec la tenue de la discipline). Une seule scène
 * est montée pour toute la rangée (choix « Coach choisi en 3D, autres en visage » : six scènes à la fois ne tiendraient pas sur
 * un portable) ; quand on choisit un autre coach, la scène reste montée et change de coach (`champion`), elle ne se recrée pas.
 * Chargée à la demande (Three.js reste hors du premier écran) ; avant son premier dessin, le visage reste visible dessous.
 */
export default function CoachLive({ championId, discipline }: { championId: string; discipline: DisciplineId }) {
  const champion = ALL_COACHES.find((c) => c.id === championId);
  const guard = useProfile((s) => s.profile.guard);
  const quality = useSettings((s) => s.settings.quality);
  // la garde naturelle, avec le repos discret du moteur (respiration, appuis)
  const onPlayer = useCallback((p: ComboPlayer) => {
    p.setSequence([], 0);
    p.play();
  }, []);
  if (!champion) return null;
  return (
    <StageGuard place="choix-coach-fenetre">
      <Suspense fallback={null}>
        {/* `quiet` : fenêtre secondaire, elle n'écrit pas les sondes de la scène principale et cadre le coach entier ; sans ambiance
            (l'emblème et la fumée ne se voient pas à cette taille, et chaque ambiance garde ses propres textures) */}
        <CoachStage champion={champion.id} coach={champion.coach} backdrop="dark" quiet discipline={discipline} southpaw={guard === 'gaucher'} cameraAngle={25} quality={quality} events={NO_EVENTS} onPlayer={onPlayer} />
      </Suspense>
    </StageGuard>
  );
}
