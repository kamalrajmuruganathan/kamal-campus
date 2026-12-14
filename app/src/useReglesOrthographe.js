/**
 * Règles de la chasse aux fautes (orthographe/regles.json) et nombre de phrases par niveau,
 * chargées à la demande (src/orthographe-donnees). Utilisé par l'espace enseignant et
 * « Mes classes » pour les devoirs de chasse aux fautes.
 *
 * Renvoie { pret, regles, compte, titreRegle } :
 *  - regles : liste des règles (vide tant que rien n'est chargé ou si le réseau manque) ;
 *  - compte : { <règle>: { debutant, intermediaire, expert } } ;
 *  - titreRegle(id) : titre de la règle, ou son identifiant si elle est inconnue.
 * `actif` = false : ne charge rien (aucun devoir de chasse aux fautes à afficher).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { chargerIndexOrthographe } from './orthographe-donnees';

export function useReglesOrthographe(actif = true) {
  const [index, setIndex] = useState(null);
  const [echec, setEchec] = useState(false);

  useEffect(() => {
    if (!actif || index) return undefined;
    let annule = false;
    chargerIndexOrthographe()
      .then((d) => { if (!annule) { if (d) setIndex(d); else setEchec(true); } })
      .catch(() => { if (!annule) setEchec(true); });
    return () => { annule = true; };
  }, [actif, index]);

  const parId = useMemo(() => new Map((index?.regles ?? []).map((r) => [r.id, r])), [index]);
  const titreRegle = useCallback((id) => parId.get(id)?.titre ?? id, [parId]);

  return { pret: !!index, echec, regles: index?.regles ?? [], compte: index?.compte ?? {}, titreRegle };
}
