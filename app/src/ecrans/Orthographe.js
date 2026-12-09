/**
 * Chasse aux fautes — repérer la faute dans une phrase (ou dire qu'il n'y en a pas).
 *
 * 1. Accueil : règles maîtrisées / à revoir, bouton « Commencer une série », liste des règles du niveau
 *    (statut + « S'entraîner » sur une seule règle).
 * 2. Série de 10 phrases choisies par le parcours adaptatif (lib/orthographe : 3 règles en cours, révisions
 *    espacées 3, 7, 15, 30 jours) : l'élève touche le mot fautif ou « ✅ Pas de faute ».
 * 3. Après chaque réponse : phrase corrigée, règle, astuce, explication.
 * 4. Fin de série : score, XP (2 par bonne réponse, +5 si 10/10).
 *
 * Données : orthographe/regles.json + orthographe/phrases/*.json (src/orthographe-donnees).
 * Suivi : `profil.orthographe` (fusionné entre appareils dans cloud/fusion.js).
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
import { chargerOrthographe } from '../orthographe-donnees';
import {
  NIVEAUX, PAS_DE_FAUTE, TAILLE_SERIE, decouper, localiserFaute, juger, choisirPhrase, statutRegle,
  reglesDuNiveau, resume, rangNiveau, etatVide,
} from '../../lib/orthographe';

const STATUTS = {
  nouvelle: { libelle: 'Nouvelle', icone: '⚪' },
  en_cours: { libelle: 'En cours', icone: '🟡' },
  a_revoir: { libelle: 'À revoir', icone: '🔁' },
  maitrisee: { libelle: 'Maîtrisée', icone: '✅' },
};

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

/** La phrase : chaque mot est un bouton. Après la réponse, la faute est barrée et la correction affichée. */
function Phrase({ t, phrase, mots, choix, repondu, onChoisir }) {
  const C = t.couleur;
  const zone = phrase.faute ? localiserFaute(phrase, mots) : null;
  const dansFaute = (i) => zone && i >= zone.debut && i <= zone.fin;
  const elements = [];
  mots.forEach((m, i) => {
    const fautif = repondu && dansFaute(i);
    const choisi = repondu && choix === i;
    let fond = C.surface;
    let bord = C.trait;
    if (fautif) { fond = C.erreurFond; bord = C.erreur; }
    else if (choisi) { fond = C.erreurFond; bord = C.erreur; }
    elements.push(
      <Pressable
        key={`m${i}`}
        onPress={repondu ? undefined : () => onChoisir(i)}
        accessibilityRole="button"
        accessibilityLabel={`Mot ${m.coeur}`}
        style={({ pressed }) => ({
          paddingVertical: 8,
          paddingHorizontal: 10,
          minHeight: 44,
          justifyContent: 'center',
          margin: 3,
          borderRadius: t.rayon.s ?? 8,
          borderWidth: 1.5,
          borderColor: bord,
          backgroundColor: fond,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text style={{
          color: C.texte, fontSize: t.police.grande ?? 20,
          textDecorationLine: fautif ? 'line-through' : 'none',
        }}
        >
          {m.texte}
        </Text>
      </Pressable>,
    );
    // La correction s'affiche juste après le dernier mot fautif.
    if (repondu && zone && i === zone.fin && phrase.faute.correction) {
      elements.push(
        <View key="corr" style={{
          paddingVertical: 8, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center', margin: 3,
          borderRadius: t.rayon.s ?? 8, borderWidth: 1.5, borderColor: C.succes, backgroundColor: C.succesFond,
        }}
        >
          <Text style={{ color: C.succes, fontSize: t.police.grande ?? 20, fontWeight: '700' }}>{phrase.faute.correction}</Text>
        </View>,
      );
    }
  });
  return <View testID={`phrase-${phrase.id}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>{elements}</View>;
}

export default function Orthographe({ navigation }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, noterOrthographe, terminerSerieOrthographe } = useProgression();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [niveauChoisi, setNiveauChoisi] = useState(null);
  const [mode, setMode] = useState('accueil'); // accueil | serie | fin
  const [regleImposee, setRegleImposee] = useState(null);
  const [phrase, setPhrase] = useState(null);
  const [choix, setChoix] = useState(null);
  const [serie, setSerie] = useState([]); // { id, juste }
  const [bilan, setBilan] = useState(null);
  const vuesRef = useRef([]);
  const defilement = useRef(null);

  useEffect(() => {
    let annule = false;
    chargerOrthographe()
      .then((d) => {
        if (annule) return;
        if (!d) { setErreur('Impossible de charger les phrases. Vérifie ta connexion puis réessaie.'); return; }
        // Chaque phrase garde l'identifiant de sa règle.
        const phrasesParRegle = Object.fromEntries(Object.entries(d.phrases ?? {}).map(([id, l]) => [id, l.map((p) => ({ ...p, regle: id }))]));
        setDonnees({ regles: d.regles ?? [], phrasesParRegle });
      })
      .catch(() => { if (!annule) setErreur('Impossible de charger les phrases. Vérifie ta connexion puis réessaie.'); });
    return () => { annule = true; arreterParole(); };
  }, []);

  const niveau = niveauChoisi ?? (NIVEAUX.includes(profil.niveau) || /-techno$/.test(profil.niveau ?? '') ? profil.niveau : null);
  const etat = profil.orthographe ?? etatVide();
  const jour = dateLocale(new Date());
  const regles = donnees?.regles ?? [];
  const reglesParId = useMemo(() => Object.fromEntries(regles.map((r) => [r.id, r])), [regles]);
  const enCours = mode === 'serie' && serie.length > 0;
  useConfirmerSortie(navigation, enCours, 'Quitter la série ?', 'Tes réponses sont enregistrées, mais les points de la série ne seront pas comptés.');

  const mots = useMemo(() => (phrase ? decouper(phrase.texte) : []), [phrase]);
  const repondu = choix !== null;
  const juste = repondu ? juger(phrase, choix) : null;
  const regle = phrase ? reglesParId[phrase.regle] : null;
  const petit = niveau ? rangNiveau(niveau) <= rangNiveau('ce1') : false;

  function tirer(exclure, regleId) {
    const p = choisirPhrase({
      etat: profil.orthographe ?? etatVide(), regles, phrasesParRegle: donnees.phrasesParRegle, niveau, jour, regleId, exclure,
    });
    return p ?? null;
  }

  function demarrer(regleId = null) {
    arreterParole();
    setRegleImposee(regleId);
    vuesRef.current = [];
    setSerie([]);
    setBilan(null);
    setChoix(null);
    const p = tirer([], regleId);
    if (!p) return;
    vuesRef.current = [p.id];
    setPhrase(p);
    setMode('serie');
  }

  function repondre(i) {
    if (repondu || !phrase) return;
    arreterParole();
    const ok = juger(phrase, i);
    setChoix(i);
    setSerie((s) => [...s, { id: phrase.id, juste: ok }]);
    // Règle d'une classe précédente : validée plus vite (2 bonnes réponses sans erreur).
    const rapide = !!reglesParId[phrase.regle] && rangNiveau(reglesParId[phrase.regle].niveau) < rangNiveau(niveau);
    noterOrthographe({ regleId: phrase.regle, phraseId: phrase.id, juste: ok, rapide });
    setTimeout(() => defilement.current?.scrollToEnd?.({ animated: true }), 50);
  }

  function suivante() {
    arreterParole();
    if (serie.length >= TAILLE_SERIE) {
      const justes = serie.filter((s) => s.juste).length;
      const r = terminerSerieOrthographe({ justes, total: serie.length });
      setBilan({ justes, total: serie.length, ...r });
      setMode('fin');
      setPhrase(null);
      setChoix(null);
      return;
    }
    const p = tirer(vuesRef.current, regleImposee);
    if (!p) return;
    vuesRef.current = [...vuesRef.current, p.id];
    setChoix(null);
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
  if (!donnees) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond, justifyContent: 'center' }} edges={['bottom']}>
        <ActivityIndicator color={C.accent} />
      </SafeAreaView>
    );
  }

  const titreSection = (texte) => (
    <Text style={{ color: C.texte, fontSize: t.police.titre ?? 20, fontWeight: '800', marginTop: t.espace.l, marginBottom: t.espace.s }}>{texte}</Text>
  );

  // ─── Choix du niveau (profil sans classe) ───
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
    const numero = serie.length + (repondu ? 0 : 1);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView ref={defilement} contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60 }}>
          <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14 }}>
            {`Phrase ${Math.min(numero, TAILLE_SERIE)} sur ${TAILLE_SERIE}`}
            {regleImposee && reglesParId[regleImposee] ? ` · ${reglesParId[regleImposee].titre}` : ''}
          </Text>
          <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: t.espace.s, marginBottom: t.espace.m }}>
            {repondu ? (juste ? '✅ Bravo !' : '❌ Raté') : 'Touche le mot qui contient une faute, ou « Pas de faute ».'}
          </Text>

          <Phrase t={t} phrase={phrase} mots={mots} choix={choix} repondu={repondu} onChoisir={repondre} />

          {!repondu && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: t.espace.l }}>
              <Bouton t={t} testID="pas-de-faute" libelle="✅ Pas de faute" principal onPress={() => repondre(PAS_DE_FAUTE)} />
              {petit && <Bouton t={t} libelle="🔊 Écouter" onPress={() => parler(phrase.texte, 'francais')} />}
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: juste ? C.succes : C.erreur, backgroundColor: juste ? C.succesFond : C.erreurFond }}>
              <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700' }}>
                {phrase.faute
                  ? (choix === PAS_DE_FAUTE ? 'Il y avait une faute.' : juste ? 'Tu as trouvé la faute.' : 'Ce n’était pas ce mot.')
                  : (juste ? 'Exact : cette phrase est juste.' : 'Cette phrase ne contenait pas de faute.')}
              </Text>
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.s }}>{phrase.explication}</Text>
              {regle && (
                <View style={{ marginTop: t.espace.m }}>
                  <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`📘 ${regle.titre}`}</Text>
                  <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{regle.regle}</Text>
                  {regle.astuce ? <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>{`💡 ${regle.astuce}`}</Text> : null}
                </View>
              )}
            </View>
          )}

          {repondu && (
            <View style={{ marginTop: t.espace.l }}>
              <Bouton t={t} testID="phrase-suivante" principal libelle={serie.length >= TAILLE_SERIE ? 'Voir mon résultat' : 'Phrase suivante ➜'} onPress={suivante} />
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
            <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4 }}>
              {bilan.points > 0 ? `+${bilan.points} XP${bilan.justes === bilan.total ? ' (bonus sans faute !)' : ''}` : 'Pas de point cette fois : relis bien les règles ci-dessous.'}
            </Text>
            {bilan.monteeDeNiveau && <Text style={{ color: C.succes, fontWeight: '700', marginTop: 4 }}>{`⬆️ Niveau ${bilan.niveauApres} atteint !`}</Text>}
          </View>
        )}

        <Text style={{ color: C.texte, fontSize: t.police.normale }}>
          Trouve la faute dans chaque phrase. Une règle de ta classe est maîtrisée après 4 bonnes réponses de suite ; une règle des classes précédentes, après 2 bonnes réponses sans erreur. Elle revient ensuite pour une révision dans 3, 7, 15 puis 30 jours.
        </Text>
        <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: t.espace.s }}>
          {`${LIBELLES_NIVEAU[niveau] ?? niveau} · ${r.maitrisees} règle${r.maitrisees > 1 ? 's' : ''} maîtrisée${r.maitrisees > 1 ? 's' : ''} sur ${r.total}`}
          {r.aRevoir ? ` · ${r.aRevoir} à revoir aujourd’hui` : ''}
          {r.reponses ? ` · ${r.justes} bonne${r.justes > 1 ? 's' : ''} réponse${r.justes > 1 ? 's' : ''} sur ${r.reponses}` : ''}
        </Text>

        <View style={{ marginTop: t.espace.l }}>
          <Bouton t={t} testID="commencer-serie" principal libelle={mode === 'fin' ? '🔁 Nouvelle série' : '▶️ Commencer une série de 10 phrases'} onPress={() => demarrer(null)} />
        </View>

        {titreSection('Les règles')}
        {dispo.map((regleX) => {
          const st = statutRegle(etat, regleX.id, jour);
          const s = etat.regles?.[regleX.id];
          return (
            <View key={regleX.id} style={{ padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, marginBottom: t.espace.s }}>
              <Text style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale }}>{`${STATUTS[st].icone} ${regleX.titre}`}</Text>
              <Text style={{ color: C.attenue, fontSize: t.police.petite ?? 14, marginTop: 2 }}>
                {`${LIBELLES_NIVEAU[regleX.niveau] ?? regleX.niveau} · ${STATUTS[st].libelle}`}
                {s?.essais ? ` · ${s.justes}/${s.essais}` : ''}
              </Text>
              <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 6 }}>{regleX.regle}</Text>
              <View style={{ marginTop: t.espace.s, flexDirection: 'row' }}>
                <Bouton t={t} libelle="S’entraîner sur cette règle" accessibilityLabel={`S’entraîner : ${regleX.titre}`} onPress={() => demarrer(regleX.id)} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
