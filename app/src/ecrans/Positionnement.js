/**
 * 🧭 Test de positionnement : environ 15 questions sur tous les chapitres de l'année d'une matière
 * (dans l'ordre du programme), sans correction pendant le test, avec « Je ne sais pas ».
 * À la fin : chapitres prioritaires (à travailler, puis fragiles) et chapitres acquis.
 * Logique : lib/positionnement ; historique : profil.positionnements (10 derniers, synchronisé).
 */
import { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import VisionneuseFiche from '../composants/VisionneuseFiche';
import { useProgression } from '../progression/Contexte';
import { useConfirmerSortie } from '../useConfirmerSortie';
import { chargerQcm } from '../useContenu';
import {
  CHAPITRES, chapitreParId, niveaux, parcoursDe, LIBELLES_NIVEAU, LIBELLES_PARCOURS,
} from '../contenu-index';
import { dateLocale } from '../../lib/serie';
import {
  repartir, composerTest, bilanTest, messageBilan, entreeHistorique, ajouterHistorique, NE_SAIT_PAS,
} from '../../lib/positionnement';

const LETTRES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const nomNiveau = (n) => LIBELLES_NIVEAU[n] ?? n;
const nomParcours = (p) => LIBELLES_PARCOURS[p] ?? p;
const chapitresDuParcours = (niveau, parcours) =>
  CHAPITRES.filter((c) => c.niveau === niveau && c.parcours === parcours && (c.nbQuestions ?? 0) > 0);

function Puce({ t, on, children, onPress, label }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{
        borderWidth: 1, borderColor: on ? t.couleur.accent : t.couleur.trait,
        backgroundColor: on ? t.couleur.accent : 'transparent', borderRadius: t.rayon.m,
        paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, marginBottom: 8, minHeight: 40, justifyContent: 'center',
      }}
    >
      <Text style={{ color: on ? t.couleur.accentTexte : t.couleur.texte, fontWeight: '700', fontSize: t.police.petite }}>{children}</Text>
    </Pressable>
  );
}

function Bouton({ t, children, onPress, discret, desactive }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 48, borderRadius: t.rayon.m, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14,
        marginTop: t.espace.m, backgroundColor: discret ? 'transparent' : t.couleur.accent,
        borderWidth: discret ? 1 : 0, borderColor: t.couleur.trait, opacity: desactive ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: discret ? t.couleur.texte : t.couleur.accentTexte, fontWeight: '800', fontSize: t.police.normale, textAlign: 'center' }}>{children}</Text>
    </Pressable>
  );
}

export default function Positionnement({ navigation }) {
  const t = useTheme();
  const C = t.couleur;
  const { profil, definirReglages } = useProgression();
  const historique = Array.isArray(profil?.positionnements) ? profil.positionnements : [];

  const classes = useMemo(() => niveaux(), []);
  const [niveau, setNiveau] = useState(classes.includes(profil?.niveauParDefaut) ? profil.niveauParDefaut : null);
  const [parcours, setParcours] = useState(null);
  const [phase, setPhase] = useState('choix'); // choix | chargement | test | bilan
  const [questions, setQuestions] = useState([]);
  const [reponses, setReponses] = useState([]);
  const [erreur, setErreur] = useState('');
  const [bilan, setBilan] = useState(null);

  useConfirmerSortie(navigation, phase === 'test', 'Quitter le test ?', 'Tes réponses seront perdues.');

  const listeParcours = useMemo(() => (niveau ? parcoursDe(niveau)
    .filter((p) => chapitresDuParcours(niveau, p.parcours).length >= 3)
    .sort((a, b) => nomParcours(a.parcours).localeCompare(nomParcours(b.parcours), 'fr')) : []), [niveau]);

  async function commencer() {
    setErreur('');
    const chapitres = chapitresDuParcours(niveau, parcours);
    const repartition = repartir(chapitres.map((c) => c.id));
    setPhase('chargement');
    const charges = await Promise.all(repartition.map(async ({ id }) => {
      try {
        const qcm = await chargerQcm(id);
        return { id, questions: (qcm && qcm.questions) || [] };
      } catch {
        return { id, questions: [] };
      }
    }));
    const test = composerTest(charges, repartition, Date.now());
    if (test.length < 5) {
      setErreur('Impossible de charger les questions. Vérifie ta connexion, puis réessaie.');
      setPhase('choix');
      return;
    }
    setQuestions(test);
    setReponses([]);
    setPhase('test');
  }

  function repondre(indice) {
    const suivantes = [...reponses, indice];
    setReponses(suivantes);
    if (suivantes.length < questions.length) return;
    const ordre = chapitresDuParcours(niveau, parcours).map((c) => c.id);
    const b = bilanTest(questions, suivantes, ordre);
    setBilan(b);
    setPhase('bilan');
    const date = dateLocale(new Date());
    definirReglages({
      positionnements: ajouterHistorique(profil?.positionnements, entreeHistorique({
        id: `${date}-${niveau}-${parcours}-${Date.now().toString(36)}`, date, niveau, parcours, bilan: b,
      })),
    });
  }

  const texteAttenue = { color: C.attenue, fontSize: t.police.petite, lineHeight: 20 };

  // ── Choix de la classe et de la matière ──────────────────────────────────
  if (phase === 'choix' || phase === 'chargement') {
    const dernier = historique[0];
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.fond }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <Text style={texteAttenue}>
            Environ 15 questions sur tout le programme de l’année, pour savoir par où commencer. Pas de note, pas de
            correction pendant le test : si tu ne sais pas, touche « Je ne sais pas ».
          </Text>
          {dernier ? (
            <View style={{ marginTop: 12, padding: 12, borderRadius: t.rayon.m, backgroundColor: C.surface }}>
              <Text style={{ color: C.texte, fontSize: t.police.petite }}>
                Dernier test : {nomParcours(dernier.parcours)} ({nomNiveau(dernier.niveau)}), {dernier.justes}/{dernier.total} — {dernier.priorites.length} chapitre{dernier.priorites.length > 1 ? 's' : ''} prioritaire{dernier.priorites.length > 1 ? 's' : ''}.
              </Text>
            </View>
          ) : null}

          <Text accessibilityRole="header" aria-level={2} style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale, marginTop: 18, marginBottom: 8 }}>Ta classe</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {classes.map((n) => (
              <Puce key={n} t={t} on={n === niveau} label={nomNiveau(n)} onPress={() => { setNiveau(n); setParcours(null); }}>{nomNiveau(n)}</Puce>
            ))}
          </View>

          {niveau ? (
            <>
              <Text accessibilityRole="header" aria-level={2} style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale, marginTop: 14, marginBottom: 8 }}>La matière</Text>
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {listeParcours.map((p) => (
                  <Puce key={p.parcours} t={t} on={p.parcours === parcours} label={nomParcours(p.parcours)} onPress={() => setParcours(p.parcours)}>
                    {nomParcours(p.parcours)}
                  </Puce>
                ))}
              </View>
            </>
          ) : null}

          {erreur ? <Text accessibilityLiveRegion="polite" style={{ color: C.erreur, marginTop: 10 }}>{erreur}</Text> : null}
          {phase === 'chargement'
            ? <ActivityIndicator style={{ marginTop: 20 }} color={C.accent} />
            : <Bouton t={t} desactive={!niveau || !parcours} onPress={commencer}>Commencer le test</Bouton>}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Questions ────────────────────────────────────────────────────────────
  if (phase === 'test') {
    const i = reponses.length;
    const { question, chapitreId } = questions[i];
    const chap = chapitreParId(chapitreId);
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.fond }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <Text style={texteAttenue}>Question {i + 1} sur {questions.length}{chap ? ` · ${chap.titre}` : ''}</Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.surface, marginTop: 6, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${Math.round((i / questions.length) * 100)}%`, backgroundColor: C.accent }} />
          </View>
          <VisionneuseFiche key={`q${i}`} markdown={question.enonce} style={{ marginTop: t.espace.s }} />
          {question.choix.map((choix, k) => (
            <Pressable
              key={`${i}-${k}`}
              onPress={() => repondre(k)}
              accessibilityRole="button"
              accessibilityLabel={`Réponse ${LETTRES[k]}`}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'flex-start', backgroundColor: C.surface, borderColor: C.trait,
                borderWidth: 1, borderRadius: t.rayon.m, padding: t.espace.m, marginTop: t.espace.s, opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ color: C.attenue, fontWeight: '800', fontSize: t.police.moyenne, marginRight: t.espace.s }}>{LETTRES[k]}</Text>
              <View style={{ flex: 1 }}><VisionneuseFiche markdown={choix} inerte /></View>
            </Pressable>
          ))}
          <Bouton t={t} discret onPress={() => repondre(NE_SAIT_PAS)}>🤷 Je ne sais pas</Bouton>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Bilan ────────────────────────────────────────────────────────────────
  const statutTexte = { a_travailler: '🔴 À travailler', fragile: '🟠 Fragile', acquis: '🟢 Acquis' };
  const detail = new Map(bilan.chapitres.map((c) => [c.chapitreId, c]));
  const LigneChapitre = ({ id }) => {
    const c = chapitreParId(id);
    const d = detail.get(id);
    return (
      <Pressable
        onPress={() => c && navigation.navigate('Chapitre', { id, titre: c.titre })}
        accessibilityRole="button"
        accessibilityLabel={`${c ? c.titre : id}, ${statutTexte[d.statut]}, ouvrir le chapitre`}
        style={({ pressed }) => ({
          paddingVertical: 10, paddingHorizontal: 12, borderRadius: t.rayon.m, backgroundColor: C.surface,
          marginTop: 8, opacity: pressed ? 0.7 : 1, flexDirection: 'row', alignItems: 'center',
        })}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '650' }}>{c ? c.titre : id}</Text>
          <Text style={{ color: C.attenue, fontSize: t.police.minuscule }}>{statutTexte[d.statut]} · {d.justes}/{d.total}</Text>
        </View>
        <Text aria-hidden style={{ color: C.attenue, fontSize: 20 }}>›</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <Text accessibilityRole="header" aria-level={2} style={{ color: C.texte, fontSize: 28, fontWeight: '800' }}>
          {bilan.justes} / {bilan.total}
        </Text>
        <Text style={{ color: C.texte, fontSize: t.police.normale, marginTop: 4, lineHeight: 22 }}>{messageBilan(bilan.pourcentage)}</Text>

        <Text accessibilityRole="header" aria-level={2} style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale, marginTop: 20 }}>
          📌 Tes chapitres prioritaires ({bilan.priorites.length})
        </Text>
        {bilan.priorites.length === 0
          ? <Text style={[texteAttenue, { marginTop: 6 }]}>Aucun : tout est acquis sur les questions posées. Bravo !</Text>
          : bilan.priorites.map((id) => <LigneChapitre key={id} id={id} />)}

        {bilan.acquis.length ? (
          <>
            <Text accessibilityRole="header" aria-level={2} style={{ color: C.texte, fontWeight: '700', fontSize: t.police.normale, marginTop: 20 }}>
              ✅ Déjà acquis ({bilan.acquis.length})
            </Text>
            {bilan.acquis.map((id) => <LigneChapitre key={id} id={id} />)}
          </>
        ) : null}

        <Text style={[texteAttenue, { marginTop: 14 }]}>
          Ce test pose peu de questions par chapitre : c’est une première indication, pas une note. Refais-le dans quelques semaines pour voir tes progrès.
        </Text>
        <Bouton t={t} discret onPress={() => { setPhase('choix'); setBilan(null); }}>Refaire un test</Bouton>
      </ScrollView>
    </SafeAreaView>
  );
}
