/**
 * Calcul mental chronométré, du CP à la Terminale.
 *
 * 1. Accueil : classe (celle du profil, modifiable), niveau (Débutant, Intermédiaire, Expert),
 *    records de la classe et du niveau, dernières parties, choix du mode :
 *    - « Série de 10 » : 10 questions, chronomètre qui tourne, score et temps ;
 *    - « 60 secondes » : un maximum de bonnes réponses en une minute.
 * 2. Partie : la question, la réponse tapée au clavier numérique de l'écran (chiffres, virgule,
 *    signe moins dès la 5e, barre de fraction dès la 6e ; le clavier de l'ordinateur marche aussi sur
 *    le web). « Valider » passe tout de suite à la question suivante et affiche si la précédente
 *    était juste (sinon, la bonne réponse).
 * 3. Bilan : score, temps, XP, nouveau record ou record à battre, correction de chaque question.
 *
 * Questions : lib/calculMental (réponses exactes recalculées par les tests). Suivi :
 * `profil.calculMental` (records, historique), fusionné dans cloud/fusion.js.
 * Pas d'Alert.alert (sans effet sur le web) : tout est affiché dans l'écran.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import { useProgression } from '../progression/Contexte';
import { useConfirmerSortie } from '../useConfirmerSortie';
import { LIBELLES_NIVEAU } from '../contenu-index';
import { sansEmoji } from '../../lib/accessibilite/index.js';
import {
  CLASSES, DIFFICULTES, LIBELLES_DIFFICULTE, DESCRIPTIONS_DIFFICULTE, LIBELLES_MODE, TAILLE_SERIE, DUREE_CHRONO,
  XP_PAR_BONNE, BONUS_SANS_FAUTE, classeValide, clavierDe, creerTirage, juger, reponseAttendue, recordDe,
  difficulteDe, formaterTemps,
} from '../../lib/calculMental';

const ICONES_DIFFICULTE = { debutant: '🌱', intermediaire: '🔥', expert: '🏆' };
const NB = ' ';

function Bouton({ t, libelle, onPress, principal = false, desactive = false, testID, accessibilityLabel }) {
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
      <Text style={{ color: principal ? C.accentTexte : C.texte, fontWeight: '700', fontSize: t.police.normale, textAlign: 'center' }}>{libelle}</Text>
    </Pressable>
  );
}

/** Texte d'un record : « 9/10 en 41,2 s » ou « 14 bonnes réponses ». */
function texteRecord(r, mode) {
  if (!r) return 'pas encore de record';
  if (mode === 'chrono') return `${r.justes} bonne${r.justes > 1 ? 's' : ''} réponse${r.justes > 1 ? 's' : ''}`;
  return `${r.justes}/${r.total} en ${formaterTemps(r.temps)}`;
}

/** Clavier numérique de l'écran (pas de clavier du téléphone qui cache la question). */
function Clavier({ t, touches, onTouche }) {
  const C = t.couleur;
  const lignes = [
    ['7', '8', '9'],
    ['4', '5', '6'],
    ['1', '2', '3'],
    [touches.moins ? '−' : null, '0', touches.virgule ? ',' : null],
  ];
  if (touches.fraction) lignes[3].push('/');
  const NOMS = { '−': 'moins', ',': 'virgule', '/': 'barre de fraction', '⌫': 'effacer' };
  const touche = (k, i) => (k === null ? <View key={`v${i}`} style={{ flex: 1 }} /> : (
    <Pressable
      key={k}
      testID={`touche-${k}`}
      onPress={() => onTouche(k)}
      accessibilityRole="button"
      accessibilityLabel={NOMS[k] ?? k}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 52,
        borderRadius: t.rayon.m,
        borderWidth: 1,
        borderColor: C.trait,
        backgroundColor: pressed ? C.trait : C.surface,
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Text style={{ color: C.texte, fontSize: t.police.grande, fontWeight: '700' }}>{k}</Text>
    </Pressable>
  ));
  return (
    <View style={{ gap: 8 }}>
      {lignes.map((l, i) => <View key={`l${i}`} style={{ flexDirection: 'row', gap: 8 }}>{l.map(touche)}</View>)}
    </View>
  );
}

export default function CalculMental({ navigation }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, terminerCalculMental, choisirDifficulteCalcul } = useProgression();

  const classeProfil = classeValide(profil.niveau) ?? classeValide(profil.niveauParDefaut);
  const [classeChoisie, setClasseChoisie] = useState(null);
  const [choixClasse, setChoixClasse] = useState(false);
  const classe = classeChoisie ?? classeProfil;
  const difficulte = difficulteDe(profil.calculMental);

  const [phase, setPhase] = useState('accueil'); // accueil | jeu | fin
  const [mode, setMode] = useState('serie');
  const [question, setQuestion] = useState(null);
  const [saisie, setSaisie] = useState('');
  const [message, setMessage] = useState(null);
  const [reponses, setReponses] = useState([]); // { question, saisie, juste }
  const [maintenant, setMaintenant] = useState(Date.now());
  const [bilan, setBilan] = useState(null);
  const tirageRef = useRef(null);
  const debutRef = useRef(0);
  const finieRef = useRef(false);
  const partieRef = useRef({ classe: null, difficulte: 'debutant', mode: 'serie' });
  const reponsesRef = useRef([]);

  const enJeu = phase === 'jeu';
  useConfirmerSortie(navigation, enJeu && reponses.length > 0, 'Quitter la partie ?', 'Les points de cette partie ne seront pas comptés.');

  // Tests de bout en bout seulement : la question affichée et sa réponse.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.__KC_E2E__) {
      window.__kcCalcul = question ? { id: question.id, enonce: question.enonce, reponse: reponseAttendue(question) } : null;
    }
  }, [question]);

  const terminer = useCallback(() => {
    if (finieRef.current) return;
    finieRef.current = true;
    const p = partieRef.current;
    const liste = reponsesRef.current;
    const justes = liste.filter((r) => r.juste).length;
    const temps = p.mode === 'chrono' ? DUREE_CHRONO * 1000 : Date.now() - debutRef.current;
    const res = terminerCalculMental({ classe: p.classe, difficulte: p.difficulte, mode: p.mode, justes, total: liste.length, temps });
    setBilan({ ...p, justes, total: liste.length, temps, ...res });
    setQuestion(null);
    setPhase('fin');
  }, [terminerCalculMental]);

  // Chronomètre : affichage rafraîchi, fin automatique du mode « 60 secondes ».
  useEffect(() => {
    if (!enJeu) return undefined;
    const id = setInterval(() => {
      const n = Date.now();
      setMaintenant(n);
      if (partieRef.current.mode === 'chrono' && n - debutRef.current >= DUREE_CHRONO * 1000) terminer();
    }, 200);
    return () => clearInterval(id);
  }, [enJeu, terminer]);

  const commencer = (m) => {
    partieRef.current = { classe, difficulte, mode: m };
    tirageRef.current = creerTirage(classe, difficulte);
    reponsesRef.current = [];
    finieRef.current = false;
    debutRef.current = Date.now();
    setMode(m);
    setReponses([]);
    setSaisie('');
    setMessage(null);
    setBilan(null);
    setMaintenant(Date.now());
    setQuestion(tirageRef.current());
    setPhase('jeu');
  };

  const touches = clavierDe(classe);

  const valider = useCallback(() => {
    if (!question || finieRef.current) return;
    if (!saisie.trim()) return;
    const j = juger(question, saisie);
    if (!j.lisible) {
      setMessage(`Écris un nombre, par exemple 12${touches.virgule ? `${touches.fraction ? `${NB};` : ' ou'} 3,5` : ''}${touches.fraction ? ' ou 3/4' : ''}.`);
      return;
    }
    const entree = { question, saisie: saisie.trim(), juste: j.juste };
    reponsesRef.current = [...reponsesRef.current, entree];
    setReponses(reponsesRef.current);
    setSaisie('');
    setMessage(null);
    if (partieRef.current.mode === 'serie' && reponsesRef.current.length >= TAILLE_SERIE) { terminer(); return; }
    if (partieRef.current.mode === 'chrono' && Date.now() - debutRef.current >= DUREE_CHRONO * 1000) { terminer(); return; }
    setQuestion(tirageRef.current());
  }, [question, saisie, terminer, touches.virgule, touches.fraction]);

  const toucher = useCallback((k) => {
    setMessage(null);
    if (k === '⌫') { setSaisie((s) => s.slice(0, -1)); return; }
    setSaisie((s) => {
      if (s.length >= 14) return s;
      if (k === '−') return s.startsWith('−') ? s.slice(1) : `−${s}`; // change le signe
      if (k === ',' && s.split('/').pop().includes(',')) return s; // une seule virgule par nombre
      if (k === '/' && (s.includes('/') || !/\d$/.test(s))) return s;
      return s + k;
    });
  }, []);

  // Web : le clavier de l'ordinateur marche aussi (chiffres, virgule ou point, -, /, Entrée, Retour arrière).
  useEffect(() => {
    if (!enJeu || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const ecouter = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (/^\d$/.test(k)) toucher(k);
      else if ((k === ',' || k === '.') && touches.virgule) toucher(',');
      else if ((k === '-' || k === '−') && touches.moins) toucher('−');
      else if (k === '/' && touches.fraction) toucher('/');
      else if (k === 'Backspace') toucher('⌫');
      else if (k === 'Enter') valider();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', ecouter);
    return () => window.removeEventListener('keydown', ecouter);
  }, [enJeu, toucher, valider, touches.virgule, touches.moins, touches.fraction]);

  const records = useMemo(() => (classe ? {
    serie: recordDe(profil.calculMental, classe, difficulte, 'serie'),
    chrono: recordDe(profil.calculMental, classe, difficulte, 'chrono'),
  } : {}), [profil.calculMental, classe, difficulte]);

  // ─── Choix de la classe ───
  if (!classe || choixClasse) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l }}>
          <Text style={{ color: C.texte, fontSize: t.police.normale, marginBottom: t.espace.m }}>Choisis ta classe :</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CLASSES.map((n) => (
              <Bouton key={n} t={t} testID={`classe-${n}`} libelle={LIBELLES_NIVEAU[n] ?? n} principal={n === classe} onPress={() => { setClasseChoisie(n); setChoixClasse(false); }} />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Partie ───
  if (phase === 'jeu' && question) {
    const ecoule = Math.max(0, maintenant - debutRef.current);
    const restant = Math.max(0, DUREE_CHRONO - Math.floor(ecoule / 1000));
    const justes = reponses.filter((r) => r.juste).length;
    const derniere = reponses[reponses.length - 1];
    const entete = mode === 'serie'
      ? `Question ${reponses.length + 1} sur ${TAILLE_SERIE} · ${LIBELLES_DIFFICULTE[partieRef.current.difficulte]}`
      : `${justes} bonne${justes > 1 ? 's' : ''} réponse${justes > 1 ? 's' : ''} · ${LIBELLES_DIFFICULTE[partieRef.current.difficulte]}`;
    const calculPur = question.type === 'calcul';
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l, paddingBottom: 40, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text testID="entete-partie" style={{ color: C.attenue, fontSize: t.police.petite, flexShrink: 1 }}>{entete}</Text>
            <Text
              testID="chrono"
              accessibilityLabel={mode === 'chrono' ? `${restant} secondes restantes` : `${Math.floor(ecoule / 1000)} secondes`}
              style={{ color: mode === 'chrono' && restant <= 10 ? C.erreur : C.texte, fontSize: t.police.moyenne, fontWeight: '800' }}
            >
              {mode === 'chrono' ? `⏱️ ${restant}${NB}s` : `⏱️ ${formaterTemps(ecoule).replace(/,\d/, '')}`}
            </Text>
          </View>

          {derniere ? (
            <View testID="retour" style={{ marginTop: t.espace.s, padding: 8, borderRadius: t.rayon.m, backgroundColor: derniere.juste ? C.succesFond : C.erreurFond }}>
              <Text style={{ color: derniere.juste ? C.succes : C.erreur, fontWeight: '700', fontSize: t.police.petite }}>
                {derniere.juste ? '✅ Juste !' : `❌ ${derniere.question.correction}`}
              </Text>
            </View>
          ) : <View style={{ height: 36, marginTop: t.espace.s }} />}

          <View
            testID="question"
            accessibilityLiveRegion="polite"
            style={{ marginTop: t.espace.m, padding: t.espace.l, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, alignItems: 'center' }}
          >
            <Text style={{ color: C.texte, fontSize: calculPur ? t.police.titre : t.police.moyenne, fontWeight: calculPur ? '800' : '600', textAlign: 'center' }}>
              {calculPur ? `${question.enonce} = ?` : question.enonce}
            </Text>
          </View>

          <View
            testID="saisie"
            accessibilityLabel={`Ta réponse : ${saisie || 'vide'}`}
            style={{ marginTop: t.espace.m, minHeight: 56, borderRadius: t.rayon.m, borderWidth: 2, borderColor: C.accent, backgroundColor: C.fond, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
          >
            <Text style={{ color: saisie ? C.texte : C.attenue, fontSize: t.police.titre, fontWeight: '700' }}>{saisie || '…'}</Text>
            {question.unite ? <Text style={{ color: C.texte, fontSize: t.police.grande, marginLeft: 6 }}>{question.unite}</Text> : null}
          </View>
          {message ? <Text style={{ color: C.erreur, marginTop: 6, fontSize: t.police.petite }}>{message}</Text> : null}

          <View style={{ marginTop: t.espace.m }}>
            <Clavier t={t} touches={touches} onTouche={toucher} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Bouton t={t} testID="touche-effacer" libelle="⌫ Effacer" accessibilityLabel="Effacer" onPress={() => toucher('⌫')} />
              <Bouton t={t} testID="valider" libelle="Valider" principal desactive={!saisie} onPress={valider} />
            </View>
          </View>
          {mode === 'chrono' ? (
            <Pressable onPress={terminer} accessibilityRole="button" style={{ marginTop: t.espace.l, alignSelf: 'center', padding: 8 }}>
              <Text style={{ color: C.attenue, textDecorationLine: 'underline' }}>Arrêter maintenant</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Bilan ───
  if (phase === 'fin' && bilan) {
    const b = bilan;
    const titre = b.mode === 'serie'
      ? `${b.justes} / ${b.total} en ${formaterTemps(b.temps)}`
      : `${b.justes} bonne${b.justes > 1 ? 's' : ''} réponse${b.justes > 1 ? 's' : ''} en 60${NB}s`;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
        <ScrollView contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60, maxWidth: 620, width: '100%', alignSelf: 'center' }}>
          <View testID="bilan" style={{ padding: t.espace.l, borderRadius: t.rayon.m, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, alignItems: 'center' }}>
            <Text style={{ color: C.attenue, fontSize: t.police.petite }}>
              {`${LIBELLES_MODE[b.mode]} · ${LIBELLES_NIVEAU[b.classe] ?? b.classe} · ${LIBELLES_DIFFICULTE[b.difficulte]}`}
            </Text>
            <Text style={{ color: C.texte, fontSize: t.police.titre, fontWeight: '800', marginTop: 6, textAlign: 'center' }}>{titre}</Text>
            {b.mode === 'chrono' && b.total > b.justes ? (
              <Text style={{ color: C.attenue, marginTop: 4 }}>{`${b.total - b.justes} erreur${b.total - b.justes > 1 ? 's' : ''}`}</Text>
            ) : null}
            <Text style={{ color: C.succes, fontSize: t.police.grande, fontWeight: '800', marginTop: t.espace.s }}>{`+${b.points} XP`}</Text>
            {b.nouveauRecord ? (
              <Text testID="nouveau-record" style={{ color: C.texte, fontSize: t.police.moyenne, fontWeight: '700', marginTop: t.espace.s }}>🏆 Nouveau record personnel !</Text>
            ) : b.ancien ? (
              <Text style={{ color: C.attenue, marginTop: t.espace.s }}>{`Ton record : ${texteRecord(b.ancien, b.mode)}`}</Text>
            ) : null}
            {b.monteeDeNiveau ? <Text style={{ color: C.accent, marginTop: 6, fontWeight: '700' }}>{`Niveau ${b.niveauApres} atteint !`}</Text> : null}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: t.espace.m }}>
            <Bouton t={t} testID="rejouer" libelle="🔁 Rejouer" principal onPress={() => commencer(b.mode)} />
            <Bouton t={t} libelle="Changer de niveau" onPress={() => setPhase('accueil')} />
          </View>

          <Text style={{ color: C.texte, fontSize: t.police.moyenne, fontWeight: '800', marginTop: t.espace.l, marginBottom: t.espace.s }}>Correction</Text>
          {reponses.length === 0 ? <Text style={{ color: C.attenue }}>Aucune réponse donnée.</Text> : null}
          {reponses.map((r, i) => (
            <View key={`r${i}`} testID={`correction-${i + 1}`} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.trait }}>
              <Text style={{ color: C.texte, fontSize: t.police.normale }}>
                {`${r.juste ? '✅' : '❌'} ${r.question.type === 'calcul' ? `${r.question.enonce} = ?` : r.question.enonce}`}
              </Text>
              <Text style={{ color: r.juste ? C.succes : C.erreur, fontSize: t.police.petite, marginTop: 2 }}>
                {r.juste ? `Ta réponse : ${r.saisie}${r.question.unite ? `${NB}${r.question.unite}` : ''}` : `Ta réponse : ${r.saisie} · Correction : ${r.question.correction}`}
              </Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Accueil ───
  const historique = (profil.calculMental?.historique ?? []).slice(0, 5);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: t.espace.l, paddingBottom: 60, maxWidth: 620, width: '100%', alignSelf: 'center' }}>
        <Text style={{ color: C.texte, fontSize: t.police.normale }}>
          Calcule de tête et tape ta réponse le plus vite possible. Les questions suivent le programme de ta classe.
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.espace.m }}>
          <Text testID="classe-actuelle" style={{ color: C.texte, fontSize: t.police.moyenne, fontWeight: '700' }}>{`Classe : ${LIBELLES_NIVEAU[classe] ?? classe}`}</Text>
          <Pressable testID="changer-classe" onPress={() => setChoixClasse(true)} accessibilityRole="button" style={{ padding: 8 }}>
            <Text style={{ color: C.accent, fontWeight: '700' }}>Changer</Text>
          </Pressable>
        </View>

        <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: t.espace.m, marginBottom: t.espace.s }}>Ton niveau</Text>
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
          {DIFFICULTES.map((d) => {
            const actif = d === difficulte;
            return (
              <Pressable
                key={d}
                testID={`difficulte-${d}`}
                onPress={() => choisirDifficulteCalcul(d)}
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
        <Text style={{ color: C.attenue, fontSize: t.police.petite, marginTop: 6 }}>
          {`${DESCRIPTIONS_DIFFICULTE[difficulte]} ${XP_PAR_BONNE[difficulte]}${NB}XP par bonne réponse, +${BONUS_SANS_FAUTE}${NB}XP pour une série sans faute.`}
        </Text>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: t.espace.l }}>
          <Bouton t={t} testID="mode-serie" libelle={`▶️ ${LIBELLES_MODE.serie}`} principal onPress={() => commencer('serie')} />
          <Bouton t={t} testID="mode-chrono" libelle={`⏱️ ${LIBELLES_MODE.chrono}`} principal onPress={() => commencer('chrono')} />
        </View>

        <View testID="records" style={{ marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait }}>
          <Text style={{ color: C.texte, fontWeight: '700', marginBottom: 4 }}>{`🏆 Tes records (${LIBELLES_NIVEAU[classe] ?? classe}, ${LIBELLES_DIFFICULTE[difficulte]})`}</Text>
          <Text style={{ color: C.attenue }}>{`Série de 10 : ${texteRecord(records.serie, 'serie')}`}</Text>
          <Text style={{ color: C.attenue }}>{`60 secondes : ${texteRecord(records.chrono, 'chrono')}`}</Text>
        </View>

        {historique.length ? (
          <View style={{ marginTop: t.espace.l }}>
            <Text style={{ color: C.texte, fontWeight: '700', marginBottom: 4 }}>Dernières parties</Text>
            {historique.map((h) => (
              <Text key={h.id} style={{ color: C.attenue, fontSize: t.police.petite, paddingVertical: 2 }}>
                {`${new Date(h.date).toLocaleDateString('fr-FR')} · ${LIBELLES_NIVEAU[h.classe] ?? h.classe} · ${LIBELLES_DIFFICULTE[h.difficulte] ?? ''} · `
                  + `${h.mode === 'chrono' ? `${h.justes} en 60${NB}s` : `${h.justes}/${h.total} en ${formaterTemps(h.temps)}`} · +${h.points}${NB}XP`}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

