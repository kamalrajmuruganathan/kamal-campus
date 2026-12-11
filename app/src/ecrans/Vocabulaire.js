/**
 * Vocabulaire — apprendre les mots en anglais, espagnol, allemand et italien.
 *
 * 1. Accueil : choix de la langue et du niveau (Débutant, Intermédiaire, Expert), mots maîtrisés / à revoir,
 *    « Commencer une série » (thèmes mélangés), liste des thèmes de la classe (« S'entraîner » sur un thème).
 * 2. Série de 10 questions (lib/vocabulaire) : QCM, traduction du français vers la langue, de la langue vers le
 *    français, phrase à trous. Mots à revoir d'abord (révision espacée 1, 3, 7, 15, 30 jours), puis nouveaux mots.
 * 3. Après chaque réponse : correction (accents, article, genre), bouton « Écouter » (voix de la langue),
 *    « Signaler une erreur ».
 * 4. Fin de série : score, XP (2, 3 ou 4 par bonne réponse selon le niveau, +5 si 10/10).
 *
 * Données : vocabulaire/<langue>/<thème>.json, chargées à la demande (src/vocabulaire-donnees).
 * Suivi : `profil.vocabulaire` (fusionné dans cloud/fusion.js). Pas d'Alert.alert : tout est affiché dans l'écran.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import SignalerErreur from '../composants/SignalerErreur';
import { useProgression } from '../progression/Contexte';
import { useConfirmerSortie } from '../useConfirmerSortie';
import { LIBELLES_NIVEAU } from '../contenu-index';
import { parler, arreterParole } from '../parole';
import { sansEmoji } from '../../lib/accessibilite/index.js';
import { dateLocale } from '../../lib/serie';
import { chargerThemesVocabulaire, chargerMotsVocabulaire } from '../vocabulaire-donnees';
import {
  LANGUES, LIBELLES_LANGUE, DRAPEAUX, DIFFICULTES, LIBELLES_DIFFICULTE, DESCRIPTIONS_DIFFICULTE, XP_PAR_REPONSE,
  TAILLE_SERIE, NIVEAUX, LIBELLES_GENRE, etatVide, langueDe, difficulteDe, themesDuNiveau, themesACharger, statutTheme,
  motsDuNiveau, choisirMots, creerQuestion, jugerQuestion, resumeAccueil, sansPrecision,
} from '../../lib/vocabulaire';

const ICONES_DIFFICULTE = { debutant: '🌱', intermediaire: '🔥', expert: '🏆' };
const ERREUR_RESEAU = 'Impossible de charger les mots. Vérifie ta connexion puis réessaie.';
/** Lettres à toucher pour écrire les accents sans clavier adapté. */
const LETTRES = {
  espagnol: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'],
  allemand: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'],
  italien: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
};
const themeDuMot = (id) => String(id).slice(3, -4);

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

/** Pastilles de choix (langue ou niveau). */
function Pastilles({ t, options, valeur, onChoisir, libelle, prefixe, etiquette }) {
  const C = t.couleur;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const actif = o === valeur;
        return (
          <Pressable
            key={o}
            testID={`${prefixe}-${o}`}
            onPress={() => onChoisir(o)}
            accessibilityRole="radio"
            accessibilityLabel={`${etiquette} ${sansEmoji(libelle(o))}`}
            accessibilityState={{ selected: actif, checked: actif }}
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: 120,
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
            <Text style={{ color: actif ? C.accentTexte : C.texte, fontWeight: '700', fontSize: t.police.normale, textAlign: 'center' }}>{libelle(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Le mot ou l'expression attendue, avec son genre (noms espagnols, allemands, italiens). */
function detailMot(mot) {
  const genre = mot.genre ? ` (${LIBELLES_GENRE[mot.genre]})` : '';
  return `${mot.mot}${genre} = ${mot.fr}`;
}

export default function Vocabulaire({ navigation }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, noterVocabulaire, reglerVocabulaire, terminerSerieVocabulaire } = useProgression();
  const etat = profil.vocabulaire ?? etatVide();
  const langue = langueDe(etat);
  const difficulte = difficulteDe(etat);
  const [themes, setThemes] = useState(null); // thèmes de la langue (index)
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [niveauChoisi, setNiveauChoisi] = useState(null);
  const [mode, setMode] = useState('accueil'); // accueil | serie | fin
  const [questions, setQuestions] = useState([]);
  const [rang, setRang] = useState(0);
  const [saisie, setSaisie] = useState('');
  const [resultat, setResultat] = useState(null); // { juste, message?, remarque?, forme, choix? }
  const [serie, setSerie] = useState([]); // { id, juste }
  const [bilan, setBilan] = useState(null);
  const [message, setMessage] = useState(null);
  const themeSerieRef = useRef(null);
  const difficulteSerieRef = useRef('debutant');
  const langueSerieRef = useRef('anglais');
  const defilement = useRef(null);

  useEffect(() => {
    let annule = false;
    setThemes(null);
    setErreur(null);
    chargerThemesVocabulaire(langue)
      .then((d) => { if (!annule) { if (d) setThemes(d); else setErreur(ERREUR_RESEAU); } })
      .catch(() => { if (!annule) setErreur(ERREUR_RESEAU); });
    return () => { annule = true; };
  }, [langue]);
  useEffect(() => () => arreterParole(), []);

  const niveau = niveauChoisi ?? (NIVEAUX.includes(profil.niveau) || /-techno$/.test(profil.niveau ?? '') ? profil.niveau : null);
  const jour = dateLocale(new Date());
  const enCours = mode === 'serie' && serie.length > 0;
  useConfirmerSortie(navigation, enCours, 'Quitter la série ?', 'Tes réponses sont enregistrées, mais les points de la série ne seront pas comptés.');

  const dispo = useMemo(() => (themes && niveau ? themesDuNiveau(themes, niveau) : []), [themes, niveau]);
  const question = mode === 'serie' ? questions[rang] : null;
  const repondu = resultat !== null;
  const titresParId = useMemo(() => Object.fromEntries((themes ?? []).map((x) => [x.id, x.titre])), [themes]);

  async function demarrer(themeId = null) {
    arreterParole();
    setMessage(null);
    const diff = difficulte;
    const ids = themeId ? [themeId] : themesACharger({ etat, themes: dispo, niveau, jour, difficulte: diff });
    if (!ids.length) { setMessage('Pas encore de mots pour ta classe à ce niveau.'); return; }
    setChargement(true);
    const listes = await Promise.all(ids.map((id) => chargerMotsVocabulaire(langue, id)));
    setChargement(false);
    const lots = Object.fromEntries(ids.map((id, i) => [id, listes[i] ?? []]));
    const pool = ids.flatMap((id) => motsDuNiveau(lots[id], diff));
    if (!pool.length) { setMessage(ERREUR_RESEAU); return; }
    const mots = choisirMots({ etat, mots: pool, jour });
    const qs = mots.map((m) => creerQuestion(m, { langue, difficulte: diff, lot: lots[themeDuMot(m.id)] ?? pool }));
    themeSerieRef.current = themeId;
    difficulteSerieRef.current = diff;
    langueSerieRef.current = langue;
    setQuestions(qs);
    setRang(0);
    setSerie([]);
    setBilan(null);
    setSaisie('');
    setResultat(null);
    setMode('serie');
  }

  function repondre(valeur) {
    if (repondu || !question) return;
    arreterParole();
    const r = jugerQuestion(question, valeur);
    setResultat({ ...r, choix: question.type === 'qcm' ? Number(valeur) : null });
    setSerie((s) => [...s, { id: question.id, juste: r.juste }]);
    noterVocabulaire({ motId: question.motId, juste: r.juste });
    setTimeout(() => defilement.current?.scrollToEnd?.({ animated: true }), 50);
  }

  function suivante() {
    arreterParole();
    if (rang + 1 >= questions.length) {
      const justes = serie.filter((s) => s.juste).length;
      const theme = themeSerieRef.current;
      const titre = `Vocabulaire ${LIBELLES_LANGUE[langueSerieRef.current].toLowerCase()}${theme && titresParId[theme] ? ` — ${titresParId[theme]}` : ''}`;
      const r = terminerSerieVocabulaire({ langue: langueSerieRef.current, theme, titre, justes, total: serie.length, difficulte: difficulteSerieRef.current });
      setBilan({ justes, total: serie.length, difficulte: difficulteSerieRef.current, ...r });
      setMode('fin');
      setQuestions([]);
      setResultat(null);
      return;
    }
    setRang((x) => x + 1);
    setResultat(null);
    setSaisie('');
    defilement.current?.scrollTo?.({ y: 0, animated: false });
  }

  // ─── Choix de la classe (profil sans classe) ───
  if (!niveau) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l }}>
          <Text style={{ color: C.texte, fontSize: t.police.normale, marginBottom: t.espace.m }}>Choisis ta classe :</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NIVEAUX.map((n) => <Bouton key={n} t={t} libelle={LIBELLES_NIVEAU[n] ?? n} onPress={() => setNiveauChoisi(n)} />)}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Série ───
  if (mode === 'serie' && question) {
    const L = question.langue;
    const enLangue = question.type === 'langue-vers-fr' || (question.type === 'qcm' && question.sens === 'langue') || question.type === 'trous';
    const saisieAttendue = question.type !== 'qcm';
    const lettres = saisieAttendue && question.type !== 'langue-vers-fr' ? LETTRES[L] ?? [] : [];
    const motQ = question.mot;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView ref={defilement} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60 }}>
          <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14 }}>
            {`Question ${rang + 1} sur ${questions.length} · ${LIBELLES_LANGUE[L]} · ${LIBELLES_DIFFICULTE[difficulteSerieRef.current]}`}
            {themeSerieRef.current && titresParId[themeSerieRef.current] ? ` · ${titresParId[themeSerieRef.current]}` : ''}
          </Text>
          <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: t.espace.s }}>
            {repondu ? (resultat.juste ? '✅ Bravo !' : '❌ Raté') : question.consigne}
          </Text>

          <View testID={`question-${question.id}`} style={{ marginTop: t.espace.m, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface }}>
            <Text style={{ color: C.texte, fontSize: t.police.grande ?? 22, fontWeight: '700' }}>{question.enonce}</Text>
            {question.type === 'trous' && (
              <Text style={{ color: C.attenue, fontSize: t.police.normale, marginTop: 6 }}>{`Indice : ${question.aide}`}</Text>
            )}
            {enLangue && question.type !== 'trous' && (
              <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                <Bouton t={t} petit libelle="🔊 Écouter" accessibilityLabel="Écouter le mot" onPress={() => parler(motQ.mot, L)} />
              </View>
            )}
          </View>

          {question.type === 'qcm' && (
            <View style={{ marginTop: t.espace.m, gap: 8 }}>
              {question.choix.map((c, i) => {
                const bon = repondu && i === question.bonne;
                const faux = repondu && i === resultat.choix && !resultat.juste;
                return (
                  <Pressable
                    key={`${i}-${c}`}
                    testID={`choix-${i}`}
                    onPress={() => repondre(i)}
                    disabled={repondu}
                    accessibilityRole="button"
                    accessibilityLabel={c}
                    style={({ pressed }) => ({
                      padding: 14, minHeight: 48, borderRadius: t.rayon.m, borderWidth: 2,
                      borderColor: bon ? C.succes : faux ? C.erreur : C.trait,
                      backgroundColor: bon ? C.succesFond : faux ? C.erreurFond : C.surface,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '600' }}>{`${bon ? '✅ ' : faux ? '❌ ' : ''}${c}`}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {saisieAttendue && (
            <View style={{ marginTop: t.espace.m }}>
              <TextInput
                testID="saisie"
                value={saisie}
                onChangeText={setSaisie}
                editable={!repondu}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                onSubmitEditing={() => repondre(saisie)}
                placeholder={question.type === 'langue-vers-fr' ? 'Ta réponse en français' : `Ta réponse en ${LIBELLES_LANGUE[L].toLowerCase()}`}
                placeholderTextColor={C.attenue}
                accessibilityLabel="Ta réponse"
                style={{
                  borderWidth: 2, borderColor: repondu ? (resultat.juste ? C.succes : C.erreur) : C.trait, borderRadius: t.rayon.m,
                  padding: 12, fontSize: t.police.grande ?? 20, color: C.texte, backgroundColor: C.surface, minHeight: 48,
                }}
              />
              {!repondu && lettres.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {lettres.map((l) => (
                    <Pressable
                      key={l}
                      onPress={() => setSaisie((s) => s + l)}
                      accessibilityRole="button"
                      accessibilityLabel={`Ajouter la lettre ${l}`}
                      style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: t.rayon.s ?? 8, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, opacity: pressed ? 0.6 : 1 })}
                    >
                      <Text style={{ color: C.texte, fontSize: t.police.grande ?? 20 }}>{l}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {!repondu && (
                <View style={{ marginTop: t.espace.m, flexDirection: 'row' }}>
                  <Bouton t={t} testID="verifier" principal libelle="Vérifier" desactive={!saisie.trim()} onPress={() => repondre(saisie)} />
                </View>
              )}
            </View>
          )}

          {repondu && (
            <View testID="correction" style={{ marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: resultat.juste ? C.succes : C.erreur, backgroundColor: resultat.juste ? C.succesFond : C.erreurFond }}>
              {resultat.message ? <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700' }}>{resultat.message}</Text> : null}
              {resultat.remarque ? <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{`💡 ${resultat.remarque}`}</Text> : null}
              {question.type === 'trous' && <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 6 }}>{question.phrase}</Text>}
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 6 }}>{`📘 ${detailMot(motQ)}`}</Text>
              {motQ.accepte?.length ? (
                <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 4 }}>{`Aussi accepté : ${motQ.accepte.join(', ')}`}</Text>
              ) : null}
              <View style={{ marginTop: t.espace.s, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Bouton t={t} petit libelle="🔊 Écouter" accessibilityLabel={`Écouter en ${LIBELLES_LANGUE[L].toLowerCase()}`} onPress={() => parler(question.type === 'trous' ? question.phrase : motQ.mot, L)} />
              </View>
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l }}>
              <Bouton t={t} testID="question-suivante" principal libelle={rang + 1 >= questions.length ? 'Voir mon résultat' : 'Question suivante ➜'} onPress={suivante} />
              <SignalerErreur
                t={t}
                chapitreId={`vocabulaire/${L}/${themeDuMot(question.motId)}`}
                niveau={niveau}
                cible={`exo:${question.motId}`}
                extrait={`${motQ.mot} = ${sansPrecision(motQ.fr)}`}
                style={{ marginTop: t.espace.m }}
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Accueil (et fin de série) ───
  const r = resumeAccueil(etat, jour);
  const historique = (Array.isArray(etat.historique) ? etat.historique : []).slice(0, 5);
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
              {bilan.points > 0 ? `+${bilan.points} XP${bilan.justes === bilan.total ? ' (bonus sans faute !)' : ''}` : 'Pas de point cette fois : les mots ratés reviendront demain.'}
            </Text>
            {bilan.monteeDeNiveau && <Text style={{ color: C.succes, fontWeight: '700', marginTop: 4 }}>{`⬆️ Niveau ${bilan.niveauApres} atteint !`}</Text>}
          </View>
        )}

        <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginBottom: t.espace.s }}>Ta langue</Text>
        <Pastilles
          t={t}
          options={LANGUES}
          valeur={langue}
          prefixe="langue"
          etiquette="Langue"
          libelle={(l) => `${DRAPEAUX[l]} ${LIBELLES_LANGUE[l]}`}
          onChoisir={(l) => { setMessage(null); if (mode === 'fin') setMode('accueil'); reglerVocabulaire({ langue: l }); }}
        />

        <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: t.espace.l, marginBottom: t.espace.s }}>Ton niveau</Text>
        <Pastilles
          t={t}
          options={DIFFICULTES}
          valeur={difficulte}
          prefixe="difficulte"
          etiquette="Niveau"
          libelle={(d) => `${ICONES_DIFFICULTE[d]} ${LIBELLES_DIFFICULTE[d]}`}
          onChoisir={(d) => { setMessage(null); reglerVocabulaire({ difficulte: d }); }}
        />
        <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 6 }}>
          {`${DESCRIPTIONS_DIFFICULTE[difficulte]} ${XP_PAR_REPONSE[difficulte]} XP par bonne réponse.`}
        </Text>

        <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.l }}>
          {`Séries de ${TAILLE_SERIE} questions : QCM, traductions dans les deux sens et phrases à trous. Un mot est maîtrisé après 4 bonnes réponses espacées ; il revient ensuite pour une révision. Les accents comptent (en allemand, « ss » est accepté pour « ß »).`}
        </Text>
        <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: t.espace.s }}>
          {`${LIBELLES_NIVEAU[niveau] ?? niveau} · ${r.maitrises} mot${r.maitrises > 1 ? 's' : ''} maîtrisé${r.maitrises > 1 ? 's' : ''}`}
          {r.aRevoir ? ` · ${r.aRevoir} à revoir aujourd’hui` : ''}
        </Text>

        {erreur ? (
          <Text style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.l }}>{erreur}</Text>
        ) : !themes ? (
          <ActivityIndicator color={C.accent} style={{ marginTop: t.espace.l }} />
        ) : (
          <>
            <View style={{ marginTop: t.espace.l }}>
              <Bouton
                t={t}
                testID="commencer-serie"
                principal
                desactive={chargement}
                libelle={chargement ? 'Chargement…' : mode === 'fin' ? '🔁 Nouvelle série' : `▶️ Commencer une série de ${TAILLE_SERIE} mots`}
                onPress={() => demarrer(null)}
              />
              {message && <Text style={{ color: C.erreur, fontSize: t.police.normale, marginTop: t.espace.s }}>{message}</Text>}
            </View>

            <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800', marginTop: t.espace.l, marginBottom: t.espace.s }}>Les thèmes</Text>
            {dispo.map((th) => {
              const st = statutTheme(etat, th, difficulte, jour);
              return (
                <View key={th.id} testID={`theme-${th.id}`} style={{ padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, marginBottom: t.espace.s }}>
                  <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`${st.total && st.maitrises === st.total ? '✅' : st.aRevoir ? '🔁' : st.vus ? '🟡' : '⚪'} ${th.titre}`}</Text>
                  <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 2 }}>
                    {`${LIBELLES_NIVEAU[th.classe] ?? th.classe} · ${st.maitrises} / ${st.total} mot${st.total > 1 ? 's' : ''} maîtrisé${st.maitrises > 1 ? 's' : ''} (${LIBELLES_DIFFICULTE[difficulte]})`}
                    {st.aRevoir ? ` · ${st.aRevoir} à revoir` : ''}
                  </Text>
                  <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                    <Bouton
                      t={t}
                      libelle="S’entraîner sur ce thème"
                      accessibilityLabel={`S’entraîner : ${th.titre}`}
                      desactive={!st.total || chargement}
                      onPress={() => demarrer(th.id)}
                    />
                  </View>
                </View>
              );
            })}
          </>
        )}

        {historique.length > 0 && (
          <View style={{ marginTop: t.espace.l }}>
            <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800', marginBottom: t.espace.s }}>Mes dernières séries</Text>
            {historique.map((h) => (
              <Text key={h.id} style={{ color: C.texte, fontSize: t.police.normale, marginBottom: 4 }}>
                {`${DRAPEAUX[h.langue] ?? ''} ${String(h.date).slice(8, 10)}/${String(h.date).slice(5, 7)} · ${h.justes} / ${h.total} · ${LIBELLES_DIFFICULTE[h.difficulte] ?? ''} · +${h.points} XP`}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

