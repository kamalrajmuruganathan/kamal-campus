/**
 * Chasse aux fautes — repérer la faute dans une phrase (ou dire qu'il n'y en a pas).
 *
 * 1. Accueil : choix du niveau (Débutant, Intermédiaire, Expert), règles maîtrisées / à revoir,
 *    « Commencer une série », liste des règles de la classe (statut + « S'entraîner » sur une seule règle).
 * 2. Série de 10 phrases choisies par le parcours adaptatif (lib/orthographe : 3 règles en cours, révisions
 *    espacées 3, 7, 15, 30 jours) :
 *    - Débutant / Intermédiaire : l'élève touche le mot fautif, ou « ✅ Pas de faute » ;
 *    - Expert : il peut y avoir plusieurs fautes ; l'élève touche tous les mots fautifs puis « Valider »
 *      (aucun mot touché = pas de faute).
 * 3. Après chaque réponse : phrase corrigée (fautes barrées, corrections en vert), règle, astuce, explication.
 * 4. Fin de série : score, XP (2, 3 ou 4 par bonne réponse selon le niveau, +5 si 10/10).
 *
 * Devoir donné par un professeur (Espace enseignant, paramètre de navigation `devoir` =
 * { id, regle, niveau, nb, classeNom }) : un encadré « Devoir » propose la série imposée (cette
 * règle, ce niveau, `nb` phrases) ; à la fin, le score est envoyé au professeur
 * (cloud/enseignant : rendreDevoirOrthographe), avec un message clair si l'envoi échoue.
 *
 * Données : orthographe/regles.json + orthographe/phrases/<règle>/*.json, un fichier par règle et par niveau
 * chargé à la demande (src/orthographe-donnees). Suivi : `profil.orthographe` (fusionné dans cloud/fusion.js).
 * Pas d'Alert.alert (sans effet sur le web) : tout est affiché dans l'écran.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import SignalerErreur from '../composants/SignalerErreur';
import { useProgression } from '../progression/Contexte';
import { useConfirmerSortie } from '../useConfirmerSortie';
import { LIBELLES_NIVEAU } from '../contenu-index';
import { parler, arreterParole } from '../parole';
import { sansEmoji } from '../../lib/accessibilite/index.js';
import { dateLocale } from '../../lib/serie';
import { chargerIndexOrthographe, chargerPhrasesOrthographe } from '../orthographe-donnees';
import { rendreDevoirOrthographe } from '../cloud/enseignant';
import { libelleDevoir } from '../../lib/enseignant';
import {
  NIVEAUX, PAS_DE_FAUTE, TAILLE_SERIE, DIFFICULTES, LIBELLES_DIFFICULTE, DESCRIPTIONS_DIFFICULTE, XP_PAR_REPONSE,
  decouper, localiserFautes, juger, jugerSelection, choisirPhrase, statutRegle, reglesDuNiveau, resume, rangNiveau,
  etatVide, fautesDe, difficulteDe, reglesACharger,
} from '../../lib/orthographe';

const STATUTS = {
  nouvelle: { libelle: 'Nouvelle', icone: '⚪' },
  en_cours: { libelle: 'En cours', icone: '🟡' },
  a_revoir: { libelle: 'À revoir', icone: '🔁' },
  maitrisee: { libelle: 'Maîtrisée', icone: '✅' },
};
const ICONES_DIFFICULTE = { debutant: '🌱', intermediaire: '🔥', expert: '🏆' };
const ERREUR_RESEAU = 'Impossible de charger les phrases. Vérifie ta connexion puis réessaie.';

function Bouton({ t, libelle, onPress, principal = false, desactive = false, accessibilityLabel, testID }) {
  const C = t.couleur;
  return (
    <Pressable
      testID={testID}
      onPress={desactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? sansEmoji(libelle)}
      accessibilityState={{ disabled: desactive }}
      style={({ pressed }) => ({
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: t.rayon.m,
        borderWidth: 1,
        borderColor: principal ? C.accent : C.trait,
        backgroundColor: principal ? C.accent : C.surface,
        opacity: desactive ? 0.45 : pressed ? 0.7 : 1,
        alignItems: 'center',
        flexGrow: 1,
      })}
    >
      <Text style={{ color: principal ? C.accentTexte : C.texte, fontWeight: '700', fontSize: t.police.normale }}>{libelle}</Text>
    </Pressable>
  );
}

/** Choix du niveau : trois pastilles. */
function ChoixDifficulte({ t, valeur, onChoisir }) {
  const C = t.couleur;
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
        {DIFFICULTES.map((d) => {
          const actif = d === valeur;
          return (
            <Pressable
              key={d}
              testID={`difficulte-${d}`}
              onPress={() => onChoisir(d)}
              accessibilityRole="radio"
              accessibilityLabel={`Niveau ${LIBELLES_DIFFICULTE[d]}`}
              accessibilityState={{ selected: actif, checked: actif }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 48,
                paddingVertical: 10,
                paddingHorizontal: 6,
                borderRadius: t.rayon.m,
                borderWidth: 2,
                borderColor: actif ? C.accent : C.trait,
                backgroundColor: actif ? C.accent : C.surface,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ color: actif ? C.accentTexte : C.texte, fontWeight: '700', fontSize: t.police.normale, textAlign: 'center' }}>
                {`${ICONES_DIFFICULTE[d]} ${LIBELLES_DIFFICULTE[d]}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 6 }}>
        {`${DESCRIPTIONS_DIFFICULTE[valeur]} ${XP_PAR_REPONSE[valeur]} XP par bonne réponse.`}
      </Text>
    </View>
  );
}

/**
 * La phrase : chaque mot est un bouton. Avant la réponse, les mots touchés (expert) sont encadrés ;
 * après, les fautes sont barrées, leur correction affichée en vert, les mots touchés à tort marqués.
 */
function Phrase({ t, phrase, mots, selection, repondu, onToucher }) {
  const C = t.couleur;
  const zones = localiserFautes(phrase, mots) ?? [];
  const zoneDe = (i) => zones.find((z) => i >= z.debut && i <= z.fin);
  const elements = [];
  mots.forEach((m, i) => {
    const z = repondu ? zoneDe(i) : null;
    const touche = selection.includes(i);
    let fond = C.surface;
    let bord = C.trait;
    if (z) { fond = C.erreurFond; bord = C.erreur; }
    else if (touche && repondu) { fond = C.surface; bord = C.erreur; }
    else if (touche) { fond = C.surface; bord = C.accent; }
    elements.push(
      <Pressable
        key={`m${i}`}
        onPress={repondu ? undefined : () => onToucher(i)}
        accessibilityRole="button"
        accessibilityLabel={`Mot ${m.coeur}`}
        accessibilityState={{ selected: touche }}
        style={({ pressed }) => ({
          paddingVertical: 8,
          paddingHorizontal: 10,
          minHeight: 44,
          justifyContent: 'center',
          margin: 3,
          borderRadius: t.rayon.s ?? 8,
          borderWidth: touche ? 3 : 1.5,
          borderColor: bord,
          backgroundColor: fond,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text style={{ color: C.texte, fontSize: t.police.grande ?? 20, textDecorationLine: z ? 'line-through' : 'none' }}>
          {`${m.texte}${repondu && touche && !z ? ' ✗' : ''}`}
        </Text>
      </Pressable>,
    );
    // La correction s'affiche juste après le dernier mot de chaque faute.
    if (z && i === z.fin && z.faute.correction) {
      elements.push(
        <View
          key={`corr${i}`}
          style={{
            paddingVertical: 8, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center', margin: 3,
            borderRadius: t.rayon.s ?? 8, borderWidth: 1.5, borderColor: C.succes, backgroundColor: C.succesFond,
          }}
        >
          <Text style={{ color: C.succes, fontSize: t.police.grande ?? 20, fontWeight: '700' }}>{z.faute.correction}</Text>
        </View>,
      );
    }
  });
  return <View testID={`phrase-${phrase.id}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>{elements}</View>;
}

/** Message après la réponse. */
function messageReponse(phrase, resultat, expert) {
  const n = fautesDe(phrase).length;
  if (!expert) {
    if (!n) return resultat.juste ? 'Exact : cette phrase est juste.' : 'Cette phrase ne contenait pas de faute.';
    if (resultat.juste) return 'Tu as trouvé la faute.';
    return resultat.pasDeFaute ? 'Il y avait une faute.' : 'Ce n’était pas ce mot.';
  }
  if (!n) return resultat.juste ? 'Exact : cette phrase est juste.' : 'Cette phrase ne contenait pas de faute.';
  const trouvees = resultat.trouvees.filter(Boolean).length;
  const libelle = n === 1 ? 'la faute' : `les ${n} fautes`;
  if (resultat.juste) return `Bravo, tu as trouvé ${libelle}.`;
  const morceaux = [`Il y avait ${n === 1 ? 'une faute' : `${n} fautes`} : tu en as trouvé ${trouvees}.`];
  if (resultat.enTrop.length) morceaux.push(`${resultat.enTrop.length === 1 ? 'Un mot touché était juste' : `${resultat.enTrop.length} mots touchés étaient justes`} (marqué${resultat.enTrop.length > 1 ? 's' : ''} ✗).`);
  return morceaux.join(' ');
}

export default function Orthographe({ navigation, route }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, noterOrthographe, terminerSerieOrthographe, choisirDifficulteOrthographe } = useProgression();
  const [index, setIndex] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [niveauChoisi, setNiveauChoisi] = useState(null);
  const [mode, setMode] = useState('accueil'); // accueil | serie | fin
  const [regleImposee, setRegleImposee] = useState(null);
  const [phrase, setPhrase] = useState(null);
  const [selection, setSelection] = useState([]);
  const [resultat, setResultat] = useState(null); // { juste, trouvees, enTrop, pasDeFaute }
  const [serie, setSerie] = useState([]); // { id, juste }
  const [bilan, setBilan] = useState(null);
  const [message, setMessage] = useState(null);
  const vuesRef = useRef([]);
  const phrasesRef = useRef({}); // { <règle>: [phrases] } du niveau de la série en cours
  const difficulteSerieRef = useRef('debutant');
  const tailleRef = useRef(TAILLE_SERIE); // nombre de phrases de la série en cours
  const devoirRef = useRef(null); // devoir de la série en cours (ou null)
  const defilement = useRef(null);
  const devoir = route?.params?.devoir ?? null;
  const [envoi, setEnvoi] = useState(null); // { etat: 'envoi' | 'ok' | 'echec', message?, justes, total, devoirId }

  useEffect(() => {
    let annule = false;
    chargerIndexOrthographe()
      .then((d) => { if (!annule) { if (d) setIndex(d); else setErreur(ERREUR_RESEAU); } })
      .catch(() => { if (!annule) setErreur(ERREUR_RESEAU); });
    return () => { annule = true; arreterParole(); };
  }, []);

  const niveau = niveauChoisi ?? (NIVEAUX.includes(profil.niveau) || /-techno$/.test(profil.niveau ?? '') ? profil.niveau : null);
  const etat = profil.orthographe ?? etatVide();
  const difficulte = difficulteDe(etat);
  const jour = dateLocale(new Date());
  const regles = index?.regles ?? [];
  const compte = index?.compte ?? {};
  const reglesParId = useMemo(() => Object.fromEntries(regles.map((r) => [r.id, r])), [regles]);
  const enCours = mode === 'serie' && serie.length > 0;
  useConfirmerSortie(navigation, enCours, 'Quitter la série ?', devoirRef.current
    ? 'Tes réponses sont enregistrées, mais les points de la série ne seront pas comptés et ton résultat ne sera pas envoyé à ton professeur.'
    : 'Tes réponses sont enregistrées, mais les points de la série ne seront pas comptés.');

  const expert = difficulteSerieRef.current === 'expert';
  const mots = useMemo(() => (phrase ? decouper(phrase.texte) : []), [phrase]);
  const repondu = resultat !== null;
  const regle = phrase ? reglesParId[phrase.regle] : null;
  const autresRegles = phrase
    ? [...new Set(fautesDe(phrase).map((f) => f.regle).filter((id) => id && id !== phrase.regle && reglesParId[id]))].map((id) => reglesParId[id])
    : [];
  const petit = niveau ? rangNiveau(niveau) <= rangNiveau('ce1') : false;
  /** Règles qui ont des phrases au niveau choisi. */
  const avecPhrases = (diff) => regles.filter((r) => (compte[r.id]?.[diff] ?? 0) > 0);

  function tirer(exclure, regleId) {
    return choisirPhrase({
      etat: profil.orthographe ?? etatVide(),
      regles: avecPhrases(difficulteSerieRef.current),
      phrasesParRegle: phrasesRef.current,
      niveau,
      jour,
      regleId,
      exclure,
    }) ?? null;
  }

  /** Options : { difficulte, taille, devoir } (série d'un devoir : niveau et nombre de phrases imposés). */
  async function demarrer(regleId = null, options = {}) {
    arreterParole();
    setMessage(null);
    const diff = options.difficulte ?? difficulte;
    const dispo = avecPhrases(diff);
    if (regleId && !(compte[regleId]?.[diff] > 0)) {
      setMessage(options.devoir
        ? 'Les phrases de ce devoir sont introuvables : préviens ton professeur.'
        : `Pas encore de phrases au niveau ${LIBELLES_DIFFICULTE[diff]} pour cette règle : choisis un autre niveau.`);
      return;
    }
    const ids = reglesACharger({ etat, regles: dispo, niveau, jour, regleId });
    if (!ids.length) {
      setMessage(`Pas encore de phrases au niveau ${LIBELLES_DIFFICULTE[diff]} pour ta classe : choisis un autre niveau.`);
      return;
    }
    setChargement(true);
    const listes = await Promise.all(ids.map((id) => chargerPhrasesOrthographe(id, diff)));
    setChargement(false);
    phrasesRef.current = Object.fromEntries(ids.map((id, i) => [id, listes[i]]));
    difficulteSerieRef.current = diff;
    tailleRef.current = Math.min(Math.max(Math.round(Number(options.taille)) || TAILLE_SERIE, 1), 20);
    devoirRef.current = options.devoir ?? null;
    setEnvoi(null);
    setRegleImposee(regleId);
    vuesRef.current = [];
    setSerie([]);
    setBilan(null);
    setSelection([]);
    setResultat(null);
    const p = tirer([], regleId);
    if (!p) { setMessage(ERREUR_RESEAU); return; }
    vuesRef.current = [p.id];
    setPhrase(p);
    setMode('serie');
  }

  function enregistrer(res) {
    setResultat(res);
    setSerie((s) => [...s, { id: phrase.id, juste: res.juste }]);
    // Règle d'une classe précédente : validée plus vite (2 bonnes réponses sans erreur).
    const rapide = !!reglesParId[phrase.regle] && rangNiveau(reglesParId[phrase.regle].niveau) < rangNiveau(niveau);
    noterOrthographe({ regleId: phrase.regle, phraseId: phrase.id, juste: res.juste, rapide });
    setTimeout(() => defilement.current?.scrollToEnd?.({ animated: true }), 50);
  }

  /** Débutant / intermédiaire : un mot touché (ou « Pas de faute ») = la réponse. */
  function repondreUnMot(i) {
    if (repondu || !phrase) return;
    arreterParole();
    setSelection(i === PAS_DE_FAUTE ? [] : [i]);
    const juste = juger(phrase, i);
    enregistrer({ juste, trouvees: [juste], enTrop: [], pasDeFaute: i === PAS_DE_FAUTE });
  }

  /** Expert : toucher un mot le sélectionne ou le désélectionne. */
  function basculer(i) {
    if (repondu) return;
    setSelection((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  }

  function validerSelection() {
    if (repondu || !phrase) return;
    arreterParole();
    const r = jugerSelection(phrase, selection);
    enregistrer({ ...r, pasDeFaute: selection.length === 0 });
  }

  /** Envoie le score de la série au professeur (devoir). */
  async function envoyerDevoir(devoirId, justes, total) {
    setEnvoi({ etat: 'envoi', devoirId, justes, total });
    const r = await rendreDevoirOrthographe(devoirId, justes, total);
    setEnvoi(r.ok ? { etat: 'ok', devoirId, justes, total } : { etat: 'echec', message: r.message, raison: r.raison, devoirId, justes, total });
  }

  function suivante() {
    arreterParole();
    if (serie.length >= tailleRef.current) {
      const justes = serie.filter((s) => s.juste).length;
      const r = terminerSerieOrthographe({ justes, total: serie.length, difficulte: difficulteSerieRef.current });
      setBilan({ justes, total: serie.length, difficulte: difficulteSerieRef.current, devoir: !!devoirRef.current, ...r });
      if (devoirRef.current) envoyerDevoir(devoirRef.current.id, justes, serie.length);
      setMode('fin');
      setPhrase(null);
      setResultat(null);
      setSelection([]);
      return;
    }
    const p = tirer(vuesRef.current, regleImposee);
    if (!p) return;
    vuesRef.current = [...vuesRef.current, p.id];
    setResultat(null);
    setSelection([]);
    setPhrase(p);
    defilement.current?.scrollTo?.({ y: 0, animated: false });
  }

  // ─── Chargement / erreurs ───
  if (erreur) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <View style={{ padding: t.espace.l }}>
          <Text style={{ color: C.erreur, fontSize: t.police.normale }}>{erreur}</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!index) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond, justifyContent: 'center' }} edges={['bottom']}>
        <ActivityIndicator color={C.accent} />
      </SafeAreaView>
    );
  }

  const titreSection = (texte) => (
    <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800', marginTop: t.espace.l, marginBottom: t.espace.s }}>{texte}</Text>
  );

  // ─── Choix de la classe (profil sans classe) ───
  if (!niveau) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l }}>
          <Text style={{ color: C.texte, fontSize: t.police.normale, marginBottom: t.espace.m }}>Choisis ta classe :</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NIVEAUX.map((n) => (
              <Bouton key={n} t={t} libelle={LIBELLES_NIVEAU[n] ?? n} onPress={() => setNiveauChoisi(n)} />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Série ───
  if (mode === 'serie' && phrase) {
    const taille = tailleRef.current;
    const numero = serie.length + (repondu ? 0 : 1);
    const consigne = expert
      ? 'Touche tous les mots qui contiennent une faute (il peut y en avoir plusieurs, ou aucune), puis valide.'
      : 'Touche le mot qui contient une faute, ou « Pas de faute ».';
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView ref={defilement} contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60 }}>
          <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14 }}>
            {`Phrase ${Math.min(numero, taille)} sur ${taille} · ${LIBELLES_DIFFICULTE[difficulteSerieRef.current]}`}
            {regleImposee && reglesParId[regleImposee] ? ` · ${reglesParId[regleImposee].titre}` : ''}
            {devoirRef.current ? ' · Devoir' : ''}
          </Text>
          <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: t.espace.s, marginBottom: t.espace.m }}>
            {repondu ? (resultat.juste ? '✅ Bravo !' : '❌ Raté') : consigne}
          </Text>

          <Phrase
            t={t}
            phrase={phrase}
            mots={mots}
            selection={selection}
            repondu={repondu}
            onToucher={expert ? basculer : repondreUnMot}
          />

          {!repondu && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: t.espace.l }}>
              {expert ? (
                <Bouton
                  t={t}
                  testID="valider-selection"
                  principal
                  libelle={selection.length
                    ? `Valider (${selection.length} mot${selection.length > 1 ? 's' : ''} touché${selection.length > 1 ? 's' : ''})`
                    : '✅ Pas de faute'}
                  onPress={validerSelection}
                />
              ) : (
                <Bouton t={t} testID="pas-de-faute" libelle="✅ Pas de faute" principal onPress={() => repondreUnMot(PAS_DE_FAUTE)} />
              )}
              {petit && <Bouton t={t} libelle="🔊 Écouter" onPress={() => parler(phrase.texte, 'francais')} />}
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: resultat.juste ? C.succes : C.erreur, backgroundColor: resultat.juste ? C.succesFond : C.erreurFond }}>
              <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700' }}>{messageReponse(phrase, resultat, expert)}</Text>
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.s }}>{phrase.explication}</Text>
              {[regle, ...autresRegles].filter(Boolean).map((rg) => (
                <View key={rg.id} style={{ marginTop: t.espace.m }}>
                  <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`📘 ${rg.titre}`}</Text>
                  <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{rg.regle}</Text>
                  {rg.astuce ? <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{`💡 ${rg.astuce}`}</Text> : null}
                </View>
              ))}
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l }}>
              <Bouton t={t} testID="phrase-suivante" principal libelle={serie.length >= taille ? 'Voir mon résultat' : 'Phrase suivante ➜'} onPress={suivante} />
              <SignalerErreur t={t} chapitreId={`orthographe/${phrase.regle}`} niveau={niveau} cible={`exo:${phrase.id}`} extrait={phrase.texte} style={{ marginTop: t.espace.m }} />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Accueil (et fin de série) ───
  const r = resume(etat, regles, niveau, jour);
  const dispo = reglesDuNiveau(regles, niveau).slice().sort((a, b) => rangNiveau(a.niveau) - rangNiveau(b.niveau));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60 }}>
        {mode === 'fin' && bilan && (
          <View testID="bilan-serie" style={{ padding: t.espace.m, borderRadius: t.rayon.m, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, marginBottom: t.espace.m }}>
            <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800' }}>
              {`${bilan.justes === bilan.total ? '🏆' : '🎯'} ${bilan.justes} / ${bilan.total}`}
            </Text>
            <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 2 }}>{`Niveau ${LIBELLES_DIFFICULTE[bilan.difficulte]}`}</Text>
            <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>
              {bilan.points > 0 ? `+${bilan.points} XP${bilan.justes === bilan.total ? ' (bonus sans faute !)' : ''}` : 'Pas de point cette fois : relis bien les règles ci-dessous.'}
            </Text>
            {bilan.monteeDeNiveau && <Text style={{ color: C.succes, fontWeight: '700', marginTop: 4 }}>{`⬆️ Niveau ${bilan.niveauApres} atteint !`}</Text>}
            {bilan.devoir && envoi ? (
              <View testID="envoi-devoir" style={{ marginTop: t.espace.s }}>
                <Text style={{ color: envoi.etat === 'echec' ? C.erreur : envoi.etat === 'ok' ? C.succes : C.attenue, fontSize: t.police.normale, fontWeight: '700' }}>
                  {envoi.etat === 'envoi'
                    ? 'Envoi du résultat à ton professeur…'
                    : envoi.etat === 'ok'
                      ? `📤 Résultat envoyé à ton professeur : ${envoi.justes} / ${envoi.total}.`
                      : envoi.message}
                </Text>
                {envoi.etat === 'echec' && envoi.raison === 'erreur' ? (
                  <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                    <Bouton t={t} testID="renvoyer-devoir" libelle="Réessayer l’envoi" onPress={() => envoyerDevoir(envoi.devoirId, envoi.justes, envoi.total)} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}

        {devoir ? (
          <View testID="devoir-orthographe" style={{ padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 2, borderColor: C.accent, backgroundColor: C.surface, marginBottom: t.espace.m }}>
            <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '800' }}>
              {`📋 Devoir${devoir.classeNom ? ` · ${devoir.classeNom}` : ''}`}
            </Text>
            <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>
              {libelleDevoir({ type: 'orthographe', regle: devoir.regle, niveau: devoir.niveau, nb_exercices: devoir.nb }, { titreRegle: (id) => reglesParId[id]?.titre ?? id })}
            </Text>
            {reglesParId[devoir.regle] ? (
              <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 4 }}>{reglesParId[devoir.regle].regle}</Text>
            ) : null}
            <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 4 }}>
              À la fin de la série, ton score est envoyé à ton professeur.
            </Text>
            <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
              <Bouton
                t={t}
                testID="commencer-devoir"
                principal
                desactive={chargement}
                libelle={chargement ? 'Chargement…' : bilan?.devoir ? '🔁 Refaire le devoir' : '▶️ Commencer le devoir'}
                onPress={() => demarrer(devoir.regle, { difficulte: devoir.niveau, taille: devoir.nb, devoir })}
              />
            </View>
            {message && <Text style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.s }}>{message}</Text>}
          </View>
        ) : null}

        <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginBottom: t.espace.s }}>Ton niveau</Text>
        <ChoixDifficulte t={t} valeur={difficulte} onChoisir={(d) => { setMessage(null); choisirDifficulteOrthographe(d); }} />

        <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.l }}>
          Trouve les fautes dans chaque phrase. Une règle de ta classe est maîtrisée après 4 bonnes réponses de suite ; une règle des classes précédentes, après 2 bonnes réponses sans erreur. Elle revient ensuite pour une révision dans 3, 7, 15 puis 30 jours.
        </Text>
        <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: t.espace.s }}>
          {`${LIBELLES_NIVEAU[niveau] ?? niveau} · ${r.maitrisees} règle${r.maitrisees > 1 ? 's' : ''} maîtrisée${r.maitrisees > 1 ? 's' : ''} sur ${r.total}`}
          {r.aRevoir ? ` · ${r.aRevoir} à revoir aujourd’hui` : ''}
          {r.reponses ? ` · ${r.justes} bonne${r.justes > 1 ? 's' : ''} réponse${r.justes > 1 ? 's' : ''} sur ${r.reponses}` : ''}
        </Text>

        <View style={{ marginTop: t.espace.l }}>
          <Bouton
            t={t}
            testID="commencer-serie"
            principal
            desactive={chargement}
            libelle={chargement ? 'Chargement…' : mode === 'fin' ? '🔁 Nouvelle série' : '▶️ Commencer une série de 10 phrases'}
            onPress={() => demarrer(null)}
          />
          {message && !devoir && <Text style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.s }}>{message}</Text>}
        </View>

        {titreSection('Les règles')}
        {dispo.map((regleX) => {
          const st = statutRegle(etat, regleX.id, jour);
          const s = etat.regles?.[regleX.id];
          const nb = compte[regleX.id]?.[difficulte] ?? 0;
          return (
            <View key={regleX.id} style={{ padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, marginBottom: t.espace.s }}>
              <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`${STATUTS[st].icone} ${regleX.titre}`}</Text>
              <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 2 }}>
                {`${LIBELLES_NIVEAU[regleX.niveau] ?? regleX.niveau} · ${STATUTS[st].libelle}`}
                {s?.essais ? ` · ${s.justes}/${s.essais}` : ''}
                {` · ${nb} phrase${nb > 1 ? 's' : ''} (${LIBELLES_DIFFICULTE[difficulte]})`}
              </Text>
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 6 }}>{regleX.regle}</Text>
              <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                <Bouton
                  t={t}
                  libelle="S’entraîner sur cette règle"
                  accessibilityLabel={`S’entraîner : ${regleX.titre}`}
                  desactive={!nb || chargement}
                  onPress={() => demarrer(regleX.id)}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
