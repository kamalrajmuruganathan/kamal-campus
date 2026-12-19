/**
 * Écran d'accueil — 4 onglets en bas (Accueil, S’entraîner, Examens, Ensemble) pour que l'élève ne se perde pas.
 * L'onglet Accueil : prochaine action, matières de la classe, progression, défis. Les autres : cartes rangées par rubrique.
 *
 * ⚠️ Point de conception important : on ne demande PAS « ta filière ».
 * Les filières S/ES/L n'existent plus. En Première générale, deux programmes
 * de maths coexistent (spécialité, ou maths intégrées à l'enseignement
 * scientifique) : l'élève choisit son PARCOURS, pas une filière.
 */

import { useTheme } from '../useTheme';
import { useState, useMemo, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { listerDemandesRecues, ecouterAmities, publierScoreSiBesoin } from '../cloud/social';
import { tacheDuJour } from '../../lib/controle';
import { View, Text, ScrollView, Pressable, useColorScheme, StyleSheet } from 'react-native';
import { useSombre } from '../useSombre';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, couleurMatiere } from '../theme';
import { Carte } from '../composants/communs';
import { niveaux, parcoursDe, LIBELLES_NIVEAU, LIBELLES_PARCOURS, CHAPITRES } from '../contenu-index';
import { useProgression } from '../progression/Contexte';
import { niveauPourXp } from '../../lib/progression';
import { mascotteNiveau } from '../../lib/mascotte';
import { serieAffichee, dateLocale } from '../../lib/serie';
import { quetesDuJour, quetesFaites } from '../../lib/quetes';
import { prochaineAction } from '../coach';
import { useLangue } from '../i18n';
import { resume as resumeCarnet, depuisAnciennesErreurs } from '../../lib/carnet';
import { resumeAccueil as resumeOrtho } from '../../lib/orthographe';
import { resumeAccueil as resumeCalcul } from '../../lib/calculMental/resume.js';
import { resumeAccueil as resumeConj } from '../../lib/conjugaison';
import { resumeAccueil as resumeVoca } from '../../lib/vocabulaire';
import { defisDeLaSemaine, nombreReussis } from '../../lib/defisSemaine';
import { etatDuJour, libelleSeance, planActif } from '../../lib/vacances';
import { sessionsDuJour } from '../../lib/stats';
import { useResumeDevoirs } from '../useDevoirs';

export default function Accueil({ navigation }) {
  const t = useTheme();
  const { profil } = useProgression();
  const { L } = useLangue();
  const resumeDevoirs = useResumeDevoirs();
  const [niveau, setNiveau] = useState(profil.niveauParDefaut ?? null);
  // Onglet affiché (gardé quand on revient d'un autre écran).
  const [onglet, setOnglet] = useState('accueil');
  const prog = niveauPourXp(profil.xp);
  const masc = mascotteNiveau(prog.niveau);
  const jourA = dateLocale(new Date());
  const action = useMemo(() => prochaineAction(profil, jourA), [profil, jourA]);
  const xpJour = profil.jourCourant === jourA ? profil.xpDuJour : 0;
  const activitesJour = sessionsDuJour(profil.historique, jourA);
  const quetes = quetesDuJour({ objectif: profil.objectifQuotidien || 50, xpJour, activitesJour });
  const dimanche = new Date().getDay() === 0; // bilan de la semaine mis en avant le dimanche
  const serie = serieAffichee(profil.dernierJourValide, profil.serieJours, dateLocale(new Date()));

  // Demandes d'ami en attente : rechargées à chaque retour sur l'accueil (pastille sur « Amis »).
  const [nbDemandes, setNbDemandes] = useState(0);
  // Mise à jour en direct (temps réel) + filet de sécurité toutes les 60 s tant que l'accueil est affiché.
  useFocusEffect(useCallback(() => {
    let actif = true;
    const charger = () => listerDemandesRecues().then((d) => { if (actif) setNbDemandes(d.length); }).catch(() => {});
    charger();
    const arreter = ecouterAmities(charger);
    const minuterie = setInterval(charger, 60000);
    return () => { actif = false; arreter(); clearInterval(minuterie); };
  }, []));

  // XP de la semaine publiés pour le classement entre amis (au plus toutes les 5 minutes).
  useFocusEffect(useCallback(() => { publierScoreSiBesoin(profil); }, [profil]));

  // Contrôle à préparer : tâche du jour du plan de révision le plus proche.
  const ctrl = useMemo(() => tacheDuJour(profil, jourA), [profil, jourA]);
  // Défis de la semaine et révisions de vacances.
  const defisSem = useMemo(() => defisDeLaSemaine(profil, jourA), [profil, jourA]);
  const vac = useMemo(() => etatDuJour(planActif(profil.vacances), jourA), [profil.vacances, jourA]);

  const listeNiveaux = niveaux();
  const totalQuestions = CHAPITRES.reduce((s, c) => s + c.nbQuestions, 0);
  const nbMatieres = new Set(CHAPITRES.map((c) => c.matiere)).size;

  const primaire = ['cp', 'ce1', 'ce2', 'cm1', 'cm2'].includes(niveau);
  const resumeO = resumeOrtho(profil.orthographe, jourA);
  const resumeC = resumeConj(profil.conjugaison);
  const resumeV = resumeVoca(profil.vocabulaire, jourA);
  const resumeK = resumeCarnet(Array.isArray(profil.carnet) ? profil.carnet : depuisAnciennesErreurs(profil.erreurs, jourA), jourA);

  // Les autres onglets : des listes de cartes rangées par rubrique (rien n'est supprimé, tout est rangé).
  // `cacher: true` = sans intérêt pour la classe choisie (ex. annales du bac en primaire).
  const RUBRIQUES = {
    entrainer: [
      ['Réviser', [
        { titre: L('card.reviser.t'), sousTitre: L('card.reviser.s'), couleur: t.couleur.alerte, ecran: 'Revision' },
        { titre: '📒 Mon carnet d’erreurs', couleur: t.couleur.erreur, ecran: 'ModeErreurs',
          sousTitre: resumeK.aujourdhui > 0 ? `${resumeK.aujourdhui} erreur${resumeK.aujourdhui > 1 ? 's' : ''} à revoir aujourd’hui`
            : resumeK.total > 0 ? `Rien à revoir aujourd’hui · ${resumeK.total} en attente` : 'Les questions et exercices ratés reviennent ici au bon moment' },
        { titre: '🧠 Révision intelligente', sousTitre: 'Répétition espacée : les cartes reviennent au bon moment', couleur: t.couleur.succes, ecran: 'RevisionSRS' },
        { titre: '⏱️ Révision express (2 min)', sousTitre: 'Un max de questions en 2 minutes chrono — l’XP compte pour ta série', couleur: t.couleur.succes, ecran: 'Express' },
        { titre: L('card.favoris.t'), sousTitre: L('card.favoris.s'), couleur: t.couleur.accent, ecran: 'Favoris' },
      ]],
      ['Français et langues', [
        { titre: '✍️ Dictées', sousTitre: 'Écoute, écris, corrige : du CP à la 3e, et en anglais, espagnol, allemand, italien', couleur: t.couleur.francais, ecran: 'Dictees' },
        { titre: '🔎 Chasse aux fautes', couleur: t.couleur.francais, ecran: 'Orthographe',
          sousTitre: resumeO.aRevoir > 0 ? `${resumeO.aRevoir} règle${resumeO.aRevoir > 1 ? 's' : ''} à revoir aujourd’hui`
            : resumeO.maitrisees > 0 ? `${resumeO.maitrisees} règle${resumeO.maitrisees > 1 ? 's' : ''} d’orthographe maîtrisée${resumeO.maitrisees > 1 ? 's' : ''}`
              : 'Trouve les fautes dans la phrase : 3 niveaux, du CP à la Terminale' },
        { titre: '⚡ Conjugaison éclair', couleur: t.couleur.francais, ecran: 'Conjugaison', cacher: niveau === 'cp',
          sousTitre: resumeC.aRevoir > 0 ? `${resumeC.aRevoir} conjugaison${resumeC.aRevoir > 1 ? 's' : ''} à revoir`
            : resumeC.maitrises > 0 ? `${resumeC.maitrises} temps maîtrisé${resumeC.maitrises > 1 ? 's' : ''} · série de 10, chrono en option`
              : 'Conjugue vite et juste : 3 niveaux, du CE1 à la Terminale' },
        { titre: '🗣️ Vocabulaire', couleur: t.couleur.anglais, ecran: 'Vocabulaire',
          sousTitre: resumeV.aRevoir > 0 ? `${resumeV.aRevoir} mot${resumeV.aRevoir > 1 ? 's' : ''} à revoir aujourd’hui`
            : resumeV.maitrises > 0 ? `${resumeV.maitrises} mot${resumeV.maitrises > 1 ? 's' : ''} maîtrisé${resumeV.maitrises > 1 ? 's' : ''}`
              : 'Anglais, espagnol, allemand, italien : des mots par thème, 3 niveaux' },
      ]],
      ['Maths et sciences', [
        { titre: '🧮 Calcul mental', sousTitre: resumeCalcul(profil.calculMental), couleur: t.couleur.maths, ecran: 'CalculMental' },
        { titre: L('card.enigmes.t'), sousTitre: L('card.enigmes.s'), couleur: t.couleur.physique, ecran: 'Enigmes' },
        { titre: L('card.resolveur.t'), sousTitre: L('card.resolveur.s'), couleur: t.couleur.succes, ecran: 'Resolveur' },
        { titre: L('card.formulaires.t'), sousTitre: L('card.formulaires.s'), couleur: t.couleur.accent, ecran: 'Formulaires' },
        { titre: L('card.outils.t'), sousTitre: L('card.outils.s'), couleur: t.couleur.succes, ecran: 'Outils', cacher: primaire },
      ]],
    ],
    examens: [
      ['Préparer', [
        { titre: '📝 Je révise mon contrôle', sousTitre: 'Choisis tes chapitres et la date : un programme jour par jour', couleur: t.couleur.accent, ecran: 'Controle' },
        { titre: '🧭 Test de positionnement', sousTitre: '15 questions sur toute l’année pour savoir par quels chapitres commencer', couleur: t.couleur.succes, ecran: 'Positionnement' },
        { titre: '🗓️ Planning d’étude', couleur: t.couleur.physique, ecran: 'Planning',
          sousTitre: (profil.planning || []).length > 0
            ? `${profil.planning.length} créneau${profil.planning.length > 1 ? 'x' : ''} · rappels programmés`
            : 'Programme tes créneaux et reçois un rappel à l’heure' },
        { titre: '🏖️ Révisions de vacances', couleur: t.couleur.succes, ecran: 'Vacances',
          sousTitre: vac
            ? (vac.termine ? `Programme terminé : ${vac.faites}/${vac.total} séances` : `${vac.faites}/${vac.total} séances faites · environ 20 min par jour`)
            : 'Revois l’année passée : un programme de 20 min par jour, de 2 à 6 semaines' },
      ]],
      ['M’évaluer', [
        { titre: '🎓 Examen sur mesure', sousTitre: 'Brevet ou bac blanc sur tes chapitres : QCM et exercices, noté sur 20', couleur: t.couleur.accent, ecran: 'ExamenSurMesure' },
        { titre: L('card.bacblanc.t'), sousTitre: L('card.bacblanc.s'), couleur: t.couleur.accent, ecran: 'BacBlanc', cacher: primaire },
        { titre: '📝 Mode examen', sousTitre: 'Passe un bac blanc en conditions réelles : chrono, sans correction, note à la fin', couleur: t.couleur.erreur, ecran: 'ModeExamen', cacher: primaire },
        { titre: L('card.sujets.t'), sousTitre: L('card.sujets.s'), couleur: t.couleur.physique, ecran: 'Sujets', cacher: primaire },
        { titre: '📎 Annales officielles', sousTitre: 'Liens vers les vrais sujets (éduscol, APMEP…)', detail: 'Sources gratuites, à télécharger', couleur: t.couleur.accent, ecran: 'Annales', cacher: primaire },
      ]],
    ],
    ensemble: [
      ['Avec mes amis', [
        { titre: '👥 Amis et défis', sousTitre: 'Ajoute tes amis, défie-les sur un chapitre et compare vos scores', couleur: t.couleur.accent, ecran: 'Defis' },
        { titre: '🏆 Classement entre amis', sousTitre: 'Qui a gagné le plus d’XP cette semaine ?', couleur: t.couleur.alerte, ecran: 'Classement' },
        { titre: '🏆 Ligue hebdo', sousTitre: 'Grimpe du Bronze au Diamant en gagnant des XP chaque semaine', couleur: t.couleur.alerte, ecran: 'Ligue' },
        { titre: '⚔️ Duel à deux', sousTitre: 'Défi sur un même téléphone : qui aura le meilleur score ?', couleur: t.couleur.alerte, ecran: 'Duel' },
        { titre: '📲 Défi à distance', sousTitre: 'Envoie un QR/code à un ami : mêmes questions, comparez vos scores', couleur: t.couleur.physique, ecran: 'Defi' },
        { titre: '📨 Inviter un ami', sousTitre: 'Envoie-lui le lien de Kamal Campus par WhatsApp, SMS ou message', couleur: t.couleur.succes, ecran: 'InviterAmi' },
      ]],
      ['Famille et école', [
        { titre: '👨‍👩‍👧 Espace parent', sousTitre: 'Un parent peut suivre ta progression avec un code', couleur: t.couleur.accent, ecran: 'EspaceParent' },
        { titre: '🧑‍🏫 Mes classes · Espace enseignant', sousTitre: resumeDevoirs, couleur: t.couleur.physique, ecran: 'MesClasses' },
      ]],
    ],
  };

  const listeCartes = (rubriques) => rubriques.map(([nom, cartes]) => {
    const vues = cartes.filter((c) => !c.cacher);
    if (!vues.length) return null;
    return (
      <View key={nom} style={{ marginTop: t.espace.l }}>
        <Text accessibilityRole="header" aria-level={2} style={[st.section, { color: t.couleur.attenue }]}>{nom.toUpperCase()}</Text>
        {vues.map((c, i) => (
          <View key={c.ecran} style={{ marginTop: i ? t.espace.m : 0 }}>
            <Carte t={t} titre={c.titre} sousTitre={c.sousTitre} detail={c.detail} couleur={c.couleur} onPress={() => navigation.navigate(c.ecran)} />
          </View>
        ))}
      </View>
    );
  });

  const ONGLETS = [
    { id: 'accueil', icone: '🏠', nom: 'Accueil' },
    { id: 'entrainer', icone: '🎯', nom: 'S’entraîner' },
    { id: 'examens', icone: '📝', nom: 'Examens' },
    { id: 'ensemble', icone: '👥', nom: 'Ensemble', pastille: nbDemandes },
  ];
  const TITRES = { entrainer: 'S’entraîner', examens: 'Examens et contrôles', ensemble: 'Ensemble' };
  const INTROS = {
    entrainer: 'Des activités courtes pour progresser un peu chaque jour.',
    examens: 'Prépare un contrôle, teste-toi, passe un examen blanc.',
    ensemble: 'Joue avec tes amis, ta famille ou ta classe.',
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.couleur.fond }} edges={['top', 'bottom']}>
      <ScrollView key={onglet} contentContainerStyle={{ padding: t.espace.l, paddingBottom: t.espace.xxl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.espace.m }}>
          <Text accessibilityRole="header" aria-level={1} style={{ color: t.couleur.texte, fontSize: t.police.titre, fontWeight: '700', flexShrink: 1 }}>
            {onglet !== 'accueil' ? TITRES[onglet] : profil.prenom ? L('home.salut', { prenom: profil.prenom }) : 'Kamal Campus'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {/* Mon compte : toujours visible en haut (déconnexion, mot de passe) */}
          <Pressable
            testID="bouton-compte"
            onPress={() => navigation.navigate('Profil', { section: 'compte' })}
            accessibilityRole="button"
            accessibilityLabel="Mon compte"
            style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 6,
              backgroundColor: t.couleur.surface, borderColor: t.couleur.trait, borderWidth: 1,
              borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, minHeight: 44, opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text aria-hidden style={{ fontSize: 16 }}>👤</Text>
            <Text style={{ color: t.couleur.texte, fontWeight: '700', fontSize: t.police.petite }}>Compte</Text>
          </Pressable>
          {/* Amis : toujours visible en haut de l'accueil, avec le nombre de demandes reçues */}
          <Pressable
            onPress={() => navigation.navigate('Amis')}
            accessibilityRole="button"
            accessibilityLabel={nbDemandes > 0 ? `Amis, ${nbDemandes} demande${nbDemandes > 1 ? 's' : ''} en attente` : 'Amis'}
            style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 6,
              backgroundColor: t.couleur.surface, borderColor: t.couleur.trait, borderWidth: 1,
              borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 44, opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text aria-hidden style={{ fontSize: 16 }}>👥</Text>
            <Text style={{ color: t.couleur.texte, fontWeight: '700', fontSize: t.police.petite }}>Amis</Text>
            {nbDemandes > 0 && (
              <View style={{ backgroundColor: t.couleur.erreur, borderRadius: 999, minWidth: 20, height: 20, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{nbDemandes}</Text>
              </View>
            )}
          </Pressable>
          </View>
        </View>

        {onglet !== 'accueil' ? (
          <>
            <Text style={{ color: t.couleur.attenue, fontSize: t.police.normale, marginTop: 4 }}>{INTROS[onglet]}</Text>
            {listeCartes(RUBRIQUES[onglet])}
            {onglet === 'ensemble' && (
              <View style={{ marginTop: t.espace.l }}>
                <Text accessibilityRole="header" aria-level={2} style={[st.section, { color: t.couleur.attenue }]}>MOI</Text>
                <Carte t={t} titre="📈 Ma progression" sousTitre="Niveau, badges, statistiques, réglages et compte" couleur={t.couleur.accent} onPress={() => navigation.navigate('Profil')} />
                <Text
                  onPress={() => navigation.navigate('APropos')}
                  accessibilityRole="button"
                  style={{ color: t.couleur.attenue, fontSize: t.police.petite, textAlign: 'center', marginTop: t.espace.l, paddingVertical: 14, textDecorationLine: 'underline' }}
                >
                  {L('home.apropos')}
                </Text>
              </View>
            )}
          </>
        ) : (
        <>
        <Text style={{ color: t.couleur.attenue, fontSize: t.police.normale, marginTop: 4 }}>
          {L('app.sousTitre', { m: nbMatieres, n: CHAPITRES.length.toLocaleString('fr-FR'), q: totalQuestions.toLocaleString('fr-FR') })}
        </Text>

        {/* Ta prochaine action — une seule action prioritaire, pour réduire les clics */}
        {action && (
          <Pressable
            onPress={() => (action.params ? navigation.navigate(action.ecran, action.params) : navigation.navigate(action.ecran))}
            accessibilityRole="button"
            accessibilityLabel={`Ta prochaine action : ${action.titre}`}
            style={({ pressed }) => [{
              marginTop: t.espace.l, borderRadius: t.rayon.l, padding: t.espace.l,
              backgroundColor: t.couleur.accent, opacity: pressed ? 0.9 : 1,
              flexDirection: 'row', alignItems: 'center', gap: t.espace.m,
            }]}
          >
            <Text style={{ fontSize: 30 }}>{action.icone}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.couleur.accentTexte, fontSize: t.police.minuscule, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', opacity: 0.85 }}>Ta prochaine action</Text>
              <Text style={{ color: t.couleur.accentTexte, fontSize: t.police.moyenne, fontWeight: '800', marginTop: 2 }}>{action.titre}</Text>
              <Text style={{ color: t.couleur.accentTexte, fontSize: t.police.minuscule, opacity: 0.9, marginTop: 1 }}>{action.sousTitre}</Text>
            </View>
            <Text style={{ color: t.couleur.accentTexte, fontSize: 22 }}>›</Text>
          </Pressable>
        )}

        {/* Contrôle à préparer — tâche du jour du plan « Je révise mon contrôle » */}
        {ctrl && (
          <Pressable
            onPress={() => navigation.navigate(ctrl.cible.ecran, ctrl.cible.params)}
            accessibilityRole="button"
            accessibilityLabel={ctrl.texte}
            style={({ pressed }) => [{
              marginTop: t.espace.m, borderRadius: t.rayon.l, padding: t.espace.l,
              backgroundColor: t.couleur.surface, borderWidth: 2, borderColor: t.couleur.accent,
              opacity: pressed ? 0.85 : 1, flexDirection: 'row', alignItems: 'center', gap: t.espace.m,
            }]}
          >
            <Text style={{ fontSize: 28 }}>📝</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.couleur.accent, fontSize: t.police.minuscule, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>{ctrl.titre}</Text>
              <Text style={{ color: t.couleur.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: 2 }}>{ctrl.libelle}</Text>
            </View>
            <Text style={{ color: t.couleur.accent, fontSize: 22 }}>›</Text>
          </Pressable>
        )}

        {/* Révisions de vacances — séance à faire aujourd'hui (ou en retard) */}
        {vac && vac.aFaire && (
          <Pressable
            onPress={() => navigation.navigate('Vacances')}
            accessibilityRole="button"
            style={({ pressed }) => [{
              marginTop: t.espace.m, borderRadius: t.rayon.l, padding: t.espace.l,
              backgroundColor: t.couleur.surface, borderWidth: 2, borderColor: t.couleur.succes,
              opacity: pressed ? 0.85 : 1, flexDirection: 'row', alignItems: 'center', gap: t.espace.m,
            }]}
          >
            <Text style={{ fontSize: 28 }}>🏖️</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.couleur.succes, fontSize: t.police.minuscule, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                Révisions de vacances · {vac.faites}/{vac.total}
              </Text>
              <Text style={{ color: t.couleur.texte, fontSize: t.police.normale, fontWeight: '700', marginTop: 2 }}>{libelleSeance(vac.aFaire)}</Text>
            </View>
            <Text style={{ color: t.couleur.succes, fontSize: 22 }}>›</Text>
          </Pressable>
        )}

        {!niveau ? (
          <>
            <Text style={[st.section, { color: t.couleur.attenue, marginTop: t.espace.xl }]}>
              {L('home.choisisNiveau')}
            </Text>
            {listeNiveaux.map((n) => {
              const nb = CHAPITRES.filter((c) => c.niveau === n).length;
              return (
                <Carte
                  key={n}
                  t={t}
                  titre={LIBELLES_NIVEAU[n] ?? n}
                  sousTitre={`${nb} chapitre${nb > 1 ? 's' : ''}`}
                  couleur={t.couleur.accent}
                  onPress={() => setNiveau(n)}
                />
              );
            })}
          </>
        ) : (
          <>
            <View style={[st.enTete, { marginTop: t.espace.xl }]}>
              <Text style={[st.section, { color: t.couleur.attenue }]}>
                {(LIBELLES_NIVEAU[niveau] ?? niveau).toUpperCase()} — CHOISIS TA MATIÈRE
              </Text>
              <Text
                onPress={() => setNiveau(null)}
                accessibilityRole="button"
                accessibilityLabel="Changer de niveau"
                style={{ color: t.couleur.accent, fontSize: t.police.petite, paddingVertical: 14, paddingLeft: 12 }}
              >
                Changer
              </Text>
            </View>

            {parcoursDe(niveau).map((p) => (
              <Carte
                key={p.parcours}
                t={t}
                titre={LIBELLES_PARCOURS[p.parcours] ?? p.parcours}
                sousTitre={`${p.nombre} chapitre${p.nombre > 1 ? 's' : ''}`}
                couleur={couleurMatiere(t, p.matiere)}
                onPress={() =>
                  navigation.navigate('Chapitres', {
                    niveau,
                    parcours: p.parcours,
                    titre: LIBELLES_PARCOURS[p.parcours] ?? p.parcours,
                  })
                }
              />
            ))}

            {niveau === 'premiere' && (
              <Text
                style={{
                  color: t.couleur.attenue,
                  fontSize: t.police.minuscule,
                  marginTop: t.espace.s,
                  lineHeight: 18,
                }}
              >
                En Première générale, deux programmes de mathématiques coexistent selon que tu suis
                la spécialité maths ou les maths intégrées à l’enseignement scientifique. Choisis
                celui qui correspond à ton emploi du temps.
              </Text>
            )}
          </>
        )}

        <View style={{ marginTop: t.espace.m }}>
          <Carte
            t={t}
            titre={L('card.recherche.t')}
            sousTitre={L('card.recherche.s')}
            couleur={t.couleur.accent}
            onPress={() => navigation.navigate('Recherche')}
          />
        </View>

        {/* Ma progression — niveau et XP, accès direct au profil */}
        <Pressable
          onPress={() => navigation.navigate('Profil')}
          accessibilityRole="button"
          accessibilityLabel={`Ma progression, niveau ${prog.niveau}, ${prog.titre}`}
          style={({ pressed }) => [
            st.progression,
            {
              backgroundColor: t.couleur.surface,
              borderColor: t.couleur.trait,
              borderRadius: t.rayon.m,
              marginTop: t.espace.l,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: t.couleur.accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: t.espace.m,
            }}
          >
            <Text style={{ fontSize: 22 }}>{masc.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.couleur.texte, fontSize: t.police.normale, fontWeight: '650' }}>
              Niveau {prog.niveau} · {masc.nom}
            </Text>
            <View style={[st.piste, { backgroundColor: t.couleur.trait, marginTop: 6 }]}>
              <View
                style={{
                  width: `${Math.round(prog.progression * 100)}%`,
                  height: '100%',
                  backgroundColor: t.couleur.accent,
                  borderRadius: 3,
                }}
              />
            </View>
            <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule, marginTop: 4 }}>
              {L('home.xp', { xp: profil.xp, r: prog.xpRestant, niv: prog.niveau + 1 })}
            </Text>
          </View>
          {serie > 0 && (
            <View style={{ alignItems: 'center', marginLeft: t.espace.s }}>
              <Text style={{ fontSize: 18 }}>🔥</Text>
              <Text style={{ color: t.couleur.texte, fontSize: t.police.petite, fontWeight: '800' }}>{serie}</Text>
            </View>
          )}
          <Text style={{ color: t.couleur.attenue, fontSize: t.police.grande, marginLeft: t.espace.s }}>›</Text>
        </Pressable>

        {/* Défis de la semaine — 3 défis tirés chaque lundi, bonus d'XP */}
        <Pressable
          onPress={() => navigation.navigate('DefisSemaine')}
          accessibilityRole="button"
          accessibilityLabel={`Défis de la semaine, ${nombreReussis(defisSem)} sur ${defisSem.length} réussis`}
          style={({ pressed }) => ({ marginTop: t.espace.m, padding: t.espace.m, backgroundColor: t.couleur.surface, borderRadius: t.rayon.m, opacity: pressed ? 0.8 : 1 })}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: t.couleur.texte, fontWeight: '650', fontSize: t.police.petite }}>🎯 Défis de la semaine</Text>
            <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule }}>{nombreReussis(defisSem)} / {defisSem.length} ›</Text>
          </View>
          {defisSem.map((d) => (
            <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <Text style={{ fontSize: 15 }}>{d.fait ? '✅' : d.icone}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: d.fait ? t.couleur.attenue : t.couleur.texte, fontSize: t.police.minuscule, textDecorationLine: d.fait ? 'line-through' : 'none' }}>
                  {d.fait ? d.texte : `${d.texte} (${d.valeur}/${d.cible})`}
                </Text>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: t.couleur.trait, overflow: 'hidden', marginTop: 3 }}>
                  <View style={{ width: `${Math.round(d.progres * 100)}%`, height: '100%', backgroundColor: t.couleur.accent }} />
                </View>
              </View>
            </View>
          ))}
        </Pressable>

        {/* Quêtes du jour — objectifs légers, se réinitialisent chaque jour */}
        <View style={{ marginTop: t.espace.m, padding: t.espace.m, backgroundColor: t.couleur.surface, borderRadius: t.rayon.m }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: t.couleur.texte, fontWeight: '650', fontSize: t.police.petite }}>Quêtes du jour</Text>
            <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule }}>{quetesFaites(quetes)} / 3</Text>
          </View>
          {quetes.map((q) => (
            <View key={q.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <Text style={{ fontSize: 15 }}>{q.fait ? '✅' : '⬜'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: q.fait ? t.couleur.attenue : t.couleur.texte, fontSize: t.police.minuscule, textDecorationLine: q.fait ? 'line-through' : 'none' }}>{q.texte}</Text>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: t.couleur.trait, overflow: 'hidden', marginTop: 3 }}>
                  <View style={{ width: `${Math.round(q.progres * 100)}%`, height: '100%', backgroundColor: t.couleur.succes }} />
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Bilan de la semaine — mis en avant le dimanche */}
        {dimanche && profil.qcmTermines > 0 && (
          <Pressable
            onPress={() => navigation.navigate('RecapHebdo')}
            accessibilityRole="button"
            style={({ pressed }) => [{
              marginTop: t.espace.m, padding: t.espace.m, borderRadius: t.rayon.m,
              backgroundColor: t.couleur.surface, borderWidth: 1, borderColor: t.couleur.accent,
              flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.7 : 1,
            }]}
          >
            <Text style={{ fontSize: 22, marginRight: t.espace.m }}>📅</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.couleur.texte, fontWeight: '650', fontSize: t.police.normale }}>Ton bilan de la semaine</Text>
              <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule, marginTop: 2 }}>XP, jours actifs, progression — c'est dimanche !</Text>
            </View>
            <Text style={{ color: t.couleur.accent, fontSize: t.police.grande }}>›</Text>
          </Pressable>
        )}
        </>
        )}
      </ScrollView>

      {/* Barre d'onglets : 4 rubriques, toujours au même endroit. */}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.couleur.trait, backgroundColor: t.couleur.surface }}>
        {ONGLETS.map((o) => {
          const actif = o.id === onglet;
          return (
            <Pressable
              key={o.id}
              testID={`onglet-${o.id}`}
              onPress={() => setOnglet(o.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: actif }}
              accessibilityLabel={o.pastille > 0 ? `${o.nom}, ${o.pastille} demande${o.pastille > 1 ? 's' : ''} d’ami` : o.nom}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, minHeight: 56, opacity: pressed ? 0.7 : 1 })}
            >
              <View>
                <Text aria-hidden style={{ fontSize: 22, textAlign: 'center', opacity: actif ? 1 : 0.6 }}>{o.icone}</Text>
                {o.pastille > 0 && (
                  <View style={{ position: 'absolute', top: -2, right: -10, backgroundColor: t.couleur.erreur, borderRadius: 999, minWidth: 16, height: 16, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{o.pastille}</Text>
                  </View>
                )}
              </View>
              <Text numberOfLines={1} style={{ fontSize: t.police.minuscule, marginTop: 2, color: actif ? t.couleur.accent : t.couleur.attenue, fontWeight: actif ? '800' : '600' }}>{o.nom}</Text>
              {actif && <View style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: 3, borderRadius: 2, backgroundColor: t.couleur.accent }} />}
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginBottom: 10 },
  enTete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progression: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, padding: 14 },
  piste: { height: 6, borderRadius: 3, overflow: 'hidden' },
});
