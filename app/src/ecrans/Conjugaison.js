/**
 * Conjugaison éclair — conjuguer un verbe à une personne et à un temps donnés.
 *
 * 1. Accueil : niveau (Débutant, Intermédiaire, Expert), mode chrono facultatif, temps de la classe (statut +
 *    « S'entraîner sur ce temps »), questions ratées à revoir, record du chrono.
 * 2. Série de 10 questions (lib/conjugaison : temps et verbes au programme de la classe, questions ratées reposées) :
 *    l'élève tape la forme (avec ou sans le sujet), « Vérifier » ; correction avec la bonne réponse, les autres
 *    graphies acceptées (1990, doubles formes), un indice (accents, accord, auxiliaire, temps…) et tout le tableau du temps.
 * 3. Fin de série : score, XP (2, 3 ou 4 par bonne réponse selon le niveau, +5 si 10/10), temps et record en mode chrono.
 *
 * Données : conjugaison/verbes.json, préparé par scripts/generer-index.mjs (src/conjugaison-donnees).
 * Suivi : `profil.conjugaison` (fusionné dans cloud/fusion.js). Pas d'Alert.alert : tout est affiché dans l'écran.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import SignalerErreur from '../composants/SignalerErreur';
import { useProgression } from '../progression/Contexte';
import { useConfirmerSortie } from '../useConfirmerSortie';
import { LIBELLES_NIVEAU } from '../contenu-index';
import { sansEmoji } from '../../lib/accessibilite/index.js';
import { chargerConjugaison } from '../conjugaison-donnees';
import {
  NIVEAUX, TAILLE_SERIE, DIFFICULTES, LIBELLES_DIFFICULTE, DESCRIPTIONS_DIFFICULTE, XP_PAR_REPONSE, TEMPS_PAR_ID,
  LIBELLES_PERSONNE, etatVide, difficulteDe, tirerQuestion, corriger, invite, tableauDuTemps, tempsDuNiveau,
  statutTemps, resume, rangNiveau, formaterDuree, etapeDuTemps,
} from '../../lib/conjugaison';

const STATUTS = {
  nouveau: { libelle: 'Nouveau', icone: '⚪' },
  en_cours: { libelle: 'En cours', icone: '🟡' },
  maitrise: { libelle: 'Maîtrisé', icone: '✅' },
};
const ICONES_DIFFICULTE = { debutant: '🌱', intermediaire: '🔥', expert: '🏆' };
const ERREUR_RESEAU = 'Impossible de charger les conjugaisons. Vérifie ta connexion puis réessaie.';
const ACCENTS = ['é', 'è', 'ê', 'à', 'â', 'ç', 'î', 'ï', 'ô', 'û', 'ù', 'ë', '’'];
const VOYELLE = /^[aeiouyàâéèêîïôûh]/i;

/** « au futur simple », « à l’imparfait ». */
const auTemps = (libelle) => (VOYELLE.test(libelle) ? `à l’${libelle}` : `au ${libelle}`);
const joli = (s) => String(s).replace(/'/g, '’');

function Bouton({ t, libelle, onPress, principal = false, desactive = false, accessibilityLabel, testID, petit = false }) {
  const C = t.couleur;
  return (
    <Pressable
      testID={testID}
      onPress={desactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? sansEmoji(libelle)}
      accessibilityState={{ disabled: desactive }}
      style={({ pressed }) => ({
        paddingVertical: petit ? 8 : 12,
        paddingHorizontal: petit ? 12 : 16,
        minHeight: 44,
        justifyContent: 'center',
        borderRadius: t.rayon.m,
        borderWidth: 1,
        borderColor: principal ? C.accent : C.trait,
        backgroundColor: principal ? C.accent : C.surface,
        opacity: desactive ? 0.45 : pressed ? 0.7 : 1,
        alignItems: 'center',
        flexGrow: petit ? 0 : 1,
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

/** Interrupteur du mode chrono. */
function Interrupteur({ t, libelle, actif, onPress, testID }) {
  const C = t.couleur;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityLabel={sansEmoji(libelle)}
      accessibilityState={{ checked: actif }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 44, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: actif ? C.accent : C.trait, justifyContent: 'center', paddingHorizontal: 3 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.surface, alignSelf: actif ? 'flex-end' : 'flex-start' }} />
      </View>
      <Text style={{ color: C.texte, fontSize: t.police.normale, marginLeft: 10, flexShrink: 1 }}>{libelle}</Text>
    </Pressable>
  );
}

export default function Conjugaison({ navigation }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, noterConjugaison, terminerSerieConjugaison, choisirDifficulteConjugaison } = useProgression();
  const [tables, setTables] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [niveauChoisi, setNiveauChoisi] = useState(null);
  const [mode, setMode] = useState('accueil'); // accueil | serie | fin
  const [chrono, setChrono] = useState(false);
  const [tempsImpose, setTempsImpose] = useState(null);
  const [question, setQuestion] = useState(null);
  const [saisie, setSaisie] = useState('');
  const [resultat, setResultat] = useState(null); // { juste, attendue, autres, indice, saisie }
  const [serie, setSerie] = useState([]); // { cle, juste }
  const [bilan, setBilan] = useState(null);
  const [message, setMessage] = useState(null);
  const [, setTic] = useState(0);
  const vuesRef = useRef([]);
  const difficulteSerieRef = useRef('debutant');
  const chronoSerieRef = useRef(false);
  const dureeRef = useRef(0); // temps de réponse cumulé (ms), hors lecture des corrections
  const debutQuestionRef = useRef(0);
  const saisieRef = useRef(null);
  const defilement = useRef(null);

  useEffect(() => {
    let annule = false;
    chargerConjugaison()
      .then((d) => { if (!annule) { if (d) setTables(d); else setErreur(ERREUR_RESEAU); } })
      .catch(() => { if (!annule) setErreur(ERREUR_RESEAU); });
    return () => { annule = true; };
  }, []);

  // Chronomètre affiché (une fois par seconde, pendant qu'une question attend sa réponse).
  const attendReponse = mode === 'serie' && question && !resultat && chronoSerieRef.current;
  useEffect(() => {
    if (!attendReponse) return undefined;
    const id = setInterval(() => setTic((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [attendReponse]);

  const niveau = niveauChoisi ?? (NIVEAUX.includes(profil.niveau) || /-techno$/.test(profil.niveau ?? '') ? profil.niveau : null);
  const etat = profil.conjugaison ?? etatVide();
  const difficulte = difficulteDe(etat);
  const enCours = mode === 'serie' && serie.length > 0;
  useConfirmerSortie(navigation, enCours, 'Quitter la série ?', 'Tes réponses sont enregistrées, mais les points de la série ne seront pas comptés.');
  const verbe = useMemo(
    () => (tables && question ? tables.verbes.find((v) => v.infinitif === question.verbe) : null),
    [tables, question],
  );

  function tirer(exclure, tempsId) {
    return tirerQuestion({
      tables,
      niveau,
      difficulte: difficulteSerieRef.current,
      etat: profil.conjugaison ?? etatVide(),
      tempsId,
      exclure,
    });
  }

  function poser(q) {
    vuesRef.current = [...vuesRef.current, q.cle];
    setQuestion(q);
    setSaisie('');
    setResultat(null);
    debutQuestionRef.current = Date.now();
    setTimeout(() => saisieRef.current?.focus?.(), 50);
  }

  function demarrer(tempsId = null) {
    setMessage(null);
    difficulteSerieRef.current = difficulte;
    chronoSerieRef.current = chrono;
    dureeRef.current = 0;
    vuesRef.current = [];
    const q = tirerQuestion({ tables, niveau, difficulte, etat, tempsId, exclure: [] });
    if (!q) {
      setMessage(`Pas encore de conjugaison au niveau ${LIBELLES_DIFFICULTE[difficulte]} pour ta classe : choisis un autre niveau.`);
      return;
    }
    setTempsImpose(tempsId);
    setSerie([]);
    setBilan(null);
    setMode('serie');
    poser(q);
  }

  function verifier() {
    if (!question || resultat) return;
    if (!saisie.trim()) { setMessage('Écris ta réponse, puis touche « Vérifier ».'); return; }
    setMessage(null);
    dureeRef.current += Date.now() - debutQuestionRef.current;
    const r = corriger(tables, question, saisie);
    setResultat({ ...r, saisie: saisie.trim() });
    setSerie((s) => [...s, { cle: question.cle, juste: r.juste }]);
    noterConjugaison({ cle: question.cle, temps: question.temps, juste: r.juste });
    setTimeout(() => defilement.current?.scrollToEnd?.({ animated: true }), 50);
  }

  function suivante() {
    if (serie.length >= TAILLE_SERIE) {
      const justes = serie.filter((s) => s.juste).length;
      const chronoMs = chronoSerieRef.current ? dureeRef.current : null;
      const r = terminerSerieConjugaison({ justes, total: serie.length, difficulte: difficulteSerieRef.current, chronoMs });
      setBilan({ justes, total: serie.length, difficulte: difficulteSerieRef.current, chronoMs, ...r });
      setMode('fin');
      setQuestion(null);
      setResultat(null);
      return;
    }
    const q = tirer(vuesRef.current, tempsImpose);
    if (!q) return;
    poser(q);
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
  if (!tables) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond, justifyContent: 'center' }} edges={['bottom']}>
        <ActivityIndicator color={C.accent} />
      </SafeAreaView>
    );
  }

  const titreSection = (texte) => (
    <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800', marginTop: t.espace.l, marginBottom: t.espace.s }}>{texte}</Text>
  );

  // ─── Choix de la classe (profil sans classe, ou CP : la conjugaison commence au CE1) ───
  if (!niveau || rangNiveau(niveau) < rangNiveau('ce1')) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l }}>
          {niveau ? (
            <Text style={{ color: C.texte, fontSize: t.police.normale, marginBottom: t.espace.m }}>
              La conjugaison commence au CE1, avec le présent d’« être », d’« avoir » et des verbes en -er. Tu peux choisir une classe pour t’entraîner :
            </Text>
          ) : (
            <Text style={{ color: C.texte, fontSize: t.police.normale, marginBottom: t.espace.m }}>Choisis ta classe :</Text>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NIVEAUX.filter((n) => rangNiveau(n) >= rangNiveau('ce1')).map((n) => (
              <Bouton key={n} t={t} libelle={LIBELLES_NIVEAU[n] ?? n} onPress={() => setNiveauChoisi(n)} />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Série ───
  if (mode === 'serie' && question && verbe) {
    const repondu = resultat !== null;
    const numero = serie.length + (repondu ? 0 : 1);
    const temps = TEMPS_PAR_ID[question.temps];
    const imperatif = question.temps === 'imperatif';
    const debut = invite(question);
    const enCoursMs = dureeRef.current + (repondu ? 0 : Date.now() - debutQuestionRef.current);
    const tableau = repondu ? tableauDuTemps(tables, question.verbe, question.temps) : [];
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView ref={defilement} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60 }}>
          <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14 }}>
            {`Question ${Math.min(numero, TAILLE_SERIE)} sur ${TAILLE_SERIE} · ${LIBELLES_DIFFICULTE[difficulteSerieRef.current]}`}
            {tempsImpose ? ` · ${TEMPS_PAR_ID[tempsImpose].court}` : ''}
          </Text>
          {chronoSerieRef.current && (
            <Text testID="chrono" accessibilityLabel={`Chrono : ${formaterDuree(enCoursMs)}`} style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: 4 }}>
              {`⏱️ ${formaterDuree(enCoursMs)}`}
            </Text>
          )}

          <View testID={`question-${question.cle}`} style={{ marginTop: t.espace.m, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface }}>
            <Text style={{ color: C.texte, fontSize: t.police.normale }}>
              {'Conjugue '}
              <Text style={{ fontWeight: '800' }}>{joli(verbe.infinitif)}</Text>
              {/* « Elle a sorti la valise » : avec un complément, ces verbes prennent « avoir ». */}
              {verbe.avoirPossible && temps.compose ? ' (sans complément)' : ''}
              {` ${auTemps(temps.libelle).replace(temps.libelle, '')}`}
              <Text style={{ fontWeight: '800' }}>{temps.libelle}</Text>
              {imperatif ? `, ${LIBELLES_PERSONNE[question.personne]}.` : '.'}
            </Text>
            {question.revision && <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 4 }}>🔁 Question ratée une fois : à toi de jouer !</Text>}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: t.espace.m, flexWrap: 'wrap' }}>
              {debut ? <Text style={{ color: C.texte, fontSize: t.police.grande ?? 20, fontWeight: '700', marginRight: 8 }}>{debut}</Text> : null}
              <TextInput
                ref={saisieRef}
                testID="saisie"
                value={saisie}
                onChangeText={(v) => { if (!repondu) { setSaisie(v); if (message) setMessage(null); } }}
                onSubmitEditing={() => (repondu ? suivante() : verifier())}
                placeholder={imperatif ? 'verbe sans sujet' : '…'}
                placeholderTextColor={C.attenue}
                accessibilityLabel={`Ta réponse${debut ? ` après « ${debut} »` : ''}`}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                returnKeyType={repondu ? 'next' : 'done'}
                blurOnSubmit={false}
                style={{
                  flexGrow: 1,
                  minWidth: 160,
                  minHeight: 48,
                  backgroundColor: C.fond,
                  borderColor: repondu ? (resultat.juste ? C.succes : C.erreur) : C.trait,
                  borderWidth: 1.5,
                  borderRadius: t.rayon.m,
                  paddingHorizontal: t.espace.m,
                  color: C.texte,
                  fontSize: t.police.grande ?? 20,
                }}
              />
            </View>
            {!repondu && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: t.espace.s }}>
                {ACCENTS.map((a) => (
                  <Pressable
                    key={a}
                    onPress={() => { setSaisie((s) => s + a); saisieRef.current?.focus?.(); }}
                    accessibilityRole="button"
                    accessibilityLabel={`Ajouter ${a === '’' ? 'une apostrophe' : `la lettre ${a}`}`}
                    style={({ pressed }) => ({ minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: C.trait, backgroundColor: C.fond, opacity: pressed ? 0.6 : 1 })}
                  >
                    <Text style={{ color: C.texte, fontSize: t.police.normale }}>{a}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {!repondu && (
            <View style={{ marginTop: t.espace.l }}>
              <Bouton t={t} testID="verifier" principal libelle="Vérifier" onPress={verifier} />
              {message && <Text accessibilityLiveRegion="polite" style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.s }}>{message}</Text>}
            </View>
          )}

          {repondu && (
            <View testID="resultat" accessibilityLiveRegion="polite" style={{ marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: resultat.juste ? C.succes : C.erreur, backgroundColor: resultat.juste ? C.succesFond : C.erreurFond }}>
              <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '800' }}>{resultat.juste ? '✅ Bravo !' : '❌ Pas tout à fait'}</Text>
              {!resultat.juste && <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{`Ta réponse : ${resultat.saisie}`}</Text>}
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>
                {'Bonne réponse : '}
                <Text style={{ fontWeight: '800' }}>{resultat.attendue}</Text>
              </Text>
              {resultat.autres.length > 0 && (
                <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{`Aussi accepté : ${resultat.autres.join(' ; ')}`}</Text>
              )}
              {!resultat.juste && resultat.indice && <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.s }}>{`💡 ${resultat.indice}`}</Text>}
            </View>
          )}

          {repondu && tableau.length > 0 && (
            <View style={{ marginTop: t.espace.m, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface }}>
              <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale, marginBottom: 4 }}>{`📘 ${joli(verbe.infinitif)} ${auTemps(temps.libelle)}`}</Text>
              {tableau.map((l) => (
                <Text key={l.personne} style={{ color: C.texte, fontSize: t.police.normale, fontWeight: l.personne === question.personne ? '800' : '400' }}>{l.texte}</Text>
              ))}
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l }}>
              <Bouton t={t} testID="question-suivante" principal libelle={serie.length >= TAILLE_SERIE ? 'Voir mon résultat' : 'Question suivante ➜'} onPress={suivante} />
              <SignalerErreur
                t={t}
                chapitreId={`conjugaison/${question.verbe}`}
                niveau={niveau}
                cible={`exo:${question.cle}`}
                extrait={`${verbe.infinitif}, ${temps.libelle}, ${debut || LIBELLES_PERSONNE[question.personne]} → ${resultat.attendue}`}
                style={{ marginTop: t.espace.m }}
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Accueil (et fin de série) ───
  const r = resume(etat, niveau);
  const liste = tempsDuNiveau(niveau);
  const record = etat.chronos?.[difficulte];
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
              {bilan.points > 0 ? `+${bilan.points} XP${bilan.justes === bilan.total ? ' (bonus sans faute !)' : ''}` : 'Pas de point cette fois : relis bien les corrections.'}
            </Text>
            {bilan.chronoMs != null && (
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>
                {`⏱️ ${formaterDuree(bilan.chronoMs)}`}
                {bilan.record ? ' : nouveau record !' : bilan.justes < bilan.total ? ' (un record ne compte que pour une série sans faute)' : ''}
              </Text>
            )}
            {bilan.monteeDeNiveau && <Text style={{ color: C.succes, fontWeight: '700', marginTop: 4 }}>{`⬆️ Niveau ${bilan.niveauApres} atteint !`}</Text>}
          </View>
        )}

        <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginBottom: t.espace.s }}>Ton niveau</Text>
        <ChoixDifficulte t={t} valeur={difficulte} onChoisir={(d) => { setMessage(null); choisirDifficulteConjugaison(d); }} />

        <View style={{ marginTop: t.espace.m }}>
          <Interrupteur t={t} testID="mode-chrono" libelle="⏱️ Mode chrono (le temps de réponse est compté)" actif={chrono} onPress={() => setChrono((c) => !c)} />
          {record ? <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14 }}>{`Ton record sans faute (${LIBELLES_DIFFICULTE[difficulte]}) : ${formaterDuree(record)}`}</Text> : null}
        </View>

        <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.l }}>
          Écris la forme du verbe (tu peux taper le sujet ou non). Les accents comptent. Un temps est maîtrisé après 5 bonnes réponses de suite (et au moins 8 réponses) ; les questions ratées reviennent dans les séries suivantes.
        </Text>
        <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: t.espace.s }}>
          {`${LIBELLES_NIVEAU[niveau] ?? niveau} · ${r.maitrises} temps maîtrisé${r.maitrises > 1 ? 's' : ''} sur ${r.total}`}
          {r.aRevoir ? ` · ${r.aRevoir} question${r.aRevoir > 1 ? 's' : ''} à revoir` : ''}
          {r.reponses ? ` · ${r.justes} bonne${r.justes > 1 ? 's' : ''} réponse${r.justes > 1 ? 's' : ''} sur ${r.reponses}` : ''}
        </Text>

        <View style={{ marginTop: t.espace.l }}>
          <Bouton
            t={t}
            testID="commencer-serie"
            principal
            libelle={mode === 'fin' ? '🔁 Nouvelle série' : '▶️ Commencer une série de 10 questions'}
            onPress={() => demarrer(null)}
          />
          {message && <Text style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.s }}>{message}</Text>}
        </View>

        {titreSection('Les temps au programme')}
        {liste.map((tx) => {
          const st = statutTemps(etat, tx.id);
          const s = etat.temps?.[tx.id];
          const etape = etapeDuTemps(tx.id, niveau);
          const precision = etape?.personnes ? ' (3es personnes)' : '';
          return (
            <View key={tx.id} style={{ padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, marginBottom: t.espace.s }}>
              <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`${STATUTS[st].icone} ${tx.court}${precision}`}</Text>
              <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 2 }}>
                {STATUTS[st].libelle}
                {s?.essais ? ` · ${s.justes}/${s.essais}` : ''}
              </Text>
              <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                <Bouton
                  t={t}
                  libelle="S’entraîner sur ce temps"
                  accessibilityLabel={`S’entraîner : ${tx.court}`}
                  onPress={() => demarrer(tx.id)}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
