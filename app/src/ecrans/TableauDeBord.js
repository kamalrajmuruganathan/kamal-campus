/**
 * 📊 Tableau de bord (réservé à l'administrateur, outils/sql/tableau_de_bord.sql).
 * Des totaux seulement : comptes, visites des 30 derniers jours, écrans et chapitres les plus ouverts,
 * signalements d'erreurs à traiter, amis / défis / classes, et le « ping » quotidien qui garde Supabase actif.
 */
import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import { chargerTableauDeBord } from '../cloud/administration';
import { chapitreParId, LIBELLES_NIVEAU } from '../contenu-index';
import {
  jourCourt, resumerVisites, texteEvolution, hauteurBarre, depuis, pingRecent, nomEcran,
} from '../../lib/tableauDeBord';

function Carte({ t, titre, children }) {
  return (
    <View style={{ backgroundColor: t.couleur.surface, borderRadius: t.rayon.m, borderWidth: 1, borderColor: t.couleur.trait, padding: 14, marginTop: 14 }}>
      <Text accessibilityRole="header" aria-level={2} style={{ color: t.couleur.texte, fontSize: t.police.normale, fontWeight: '700', marginBottom: 8 }}>{titre}</Text>
      {children}
    </View>
  );
}

function Chiffre({ t, valeur, libelle, detail }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: '45%', paddingVertical: 6 }}>
      <Text style={{ color: t.couleur.texte, fontSize: 24, fontWeight: '800' }}>{valeur}</Text>
      <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule }}>{libelle}</Text>
      {detail ? <Text style={{ color: t.couleur.attenue, fontSize: t.police.minuscule }}>{detail}</Text> : null}
    </View>
  );
}

function Ligne({ t, gauche, droite }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: t.couleur.trait }}>
      <Text style={{ color: t.couleur.texte, fontSize: t.police.petite, flex: 1, marginRight: 8 }}>{gauche}</Text>
      <Text style={{ color: t.couleur.texte, fontSize: t.police.petite, fontWeight: '700' }}>{droite}</Text>
    </View>
  );
}

function titreChapitre(id) {
  const c = chapitreParId(id);
  if (!c) return id;
  return `${c.titre} (${LIBELLES_NIVEAU[c.niveau] || c.niveau})`;
}

export default function TableauDeBord() {
  const t = useTheme();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  const charger = useCallback(async () => {
    setChargement(true); setErreur('');
    try {
      setDonnees(await chargerTableauDeBord());
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const attenue = { color: t.couleur.attenue, fontSize: t.police.minuscule, lineHeight: 18 };

  if (chargement && !donnees) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.couleur.fond }}><ActivityIndicator color={t.couleur.accent} /></View>;
  }

  const d = donnees || {};
  const comptes = d.comptes || {};
  const visites = Array.isArray(d.visites) ? d.visites : [];
  const rv = resumerVisites(visites);
  const evo = texteEvolution(rv.evolution);
  const sig = d.signalements || { ouverts: 0, derniers: [] };
  const social = d.social || {};
  const pingOk = pingRecent(d.battement);

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: t.couleur.fond }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <Text style={attenue}>
          Des totaux seulement : aucun e-mail, aucun pseudo, aucune progression d’élève.
          {d.genere_le ? ` Mis à jour ${depuis(d.genere_le)}.` : ''}
        </Text>
        {erreur ? <Text accessibilityLiveRegion="polite" style={{ color: t.couleur.erreur, marginTop: 10 }}>{erreur}</Text> : null}

        <Carte t={t} titre="👥 Comptes">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Chiffre t={t} valeur={comptes.total ?? '–'} libelle="comptes au total" />
            <Chiffre t={t} valeur={comptes.nouveaux_30j ?? '–'} libelle="nouveaux en 30 jours" detail={`dont ${comptes.nouveaux_7j ?? 0} cette semaine`} />
            <Chiffre t={t} valeur={comptes.actifs_7j ?? '–'} libelle="actifs ces 7 jours" />
            <Chiffre t={t} valeur={comptes.actifs_30j ?? '–'} libelle="actifs ces 30 jours" />
          </View>
          <Text style={attenue}>Dernier passage d’un élève connecté : {depuis(comptes.dernier_passage)}.</Text>
        </Carte>

        <Carte t={t} titre="📈 Visites (30 derniers jours)">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Chiffre t={t} valeur={rv.sept} libelle="ces 7 jours" detail={evo ? `${evo} par rapport aux 7 jours d’avant` : ''} />
            <Chiffre t={t} valeur={rv.trente} libelle="en 30 jours" />
          </View>
          <View
            accessible
            accessibilityLabel={`Visites par jour : ${visites.map((v) => `${jourCourt(v.jour)} : ${v.nb}`).join(', ')}`}
            style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, marginTop: 8, gap: 2 }}
          >
            {visites.map((v) => (
              <View key={v.jour} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                <View style={{ height: `${Math.round(hauteurBarre(v.nb, rv.max) * 100)}%`, backgroundColor: t.couleur.accent, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={attenue}>{visites.length ? jourCourt(visites[0].jour) : ''}</Text>
            <Text style={attenue}>{visites.length ? jourCourt(visites[visites.length - 1].jour) : ''}</Text>
          </View>
          <Text style={[attenue, { marginTop: 6 }]}>Une visite = un appareil connecté qui ouvre l’appli dans la journée.</Text>
        </Carte>

        <Carte t={t} titre="📚 Chapitres les plus ouverts (30 jours)">
          {(d.chapitres || []).length === 0
            ? <Text style={attenue}>Aucun chapitre ouvert pour le moment.</Text>
            : d.chapitres.map((c) => <Ligne key={c.id} t={t} gauche={titreChapitre(c.id)} droite={c.nb} />)}
        </Carte>

        <Carte t={t} titre="🧭 Écrans les plus utilisés (30 jours)">
          {(d.ecrans || []).length === 0
            ? <Text style={attenue}>Aucune donnée pour le moment.</Text>
            : d.ecrans.map((e) => <Ligne key={e.nom} t={t} gauche={nomEcran(e.nom)} droite={e.nb} />)}
        </Carte>

        <Carte t={t} titre={`⚠️ Signalements à traiter : ${sig.ouverts ?? 0}`}>
          {(sig.derniers || []).length === 0
            ? <Text style={attenue}>Aucune erreur signalée par les élèves.</Text>
            : sig.derniers.map((s, i) => (
              <View key={`${s.cree_le}-${i}`} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.couleur.trait }}>
                <Text style={{ color: t.couleur.texte, fontSize: t.police.petite, fontWeight: '700' }}>
                  {s.chapitre_id ? titreChapitre(s.chapitre_id) : 'Sans chapitre'} · {s.cible || s.type || ''}
                </Text>
                {s.message ? <Text style={{ color: t.couleur.texte, fontSize: t.police.petite, marginTop: 2 }}>« {s.message} »</Text> : null}
                <Text style={attenue}>{depuis(s.cree_le)}</Text>
              </View>
            ))}
          <Text style={[attenue, { marginTop: 6 }]}>Demande à Claude de les lire et de les corriger.</Text>
        </Carte>

        <Carte t={t} titre="🤝 Amis, défis, classes">
          <Ligne t={t} gauche="Amitiés acceptées" droite={social.amities ?? 0} />
          <Ligne t={t} gauche="Défis lancés (30 jours)" droite={social.defis_30j ?? 0} />
          <Ligne t={t} gauche="Classes d’enseignants" droite={social.classes ?? 0} />
          <Ligne t={t} gauche="Élèves inscrits dans une classe" droite={social.eleves_en_classe ?? 0} />
          <Ligne t={t} gauche="Parents reliés à un enfant" droite={social.liens_parents ?? 0} />
        </Carte>

        <Carte t={t} titre="🔌 Serveur Supabase">
          <Text style={{ color: pingOk ? t.couleur.succes : t.couleur.erreur, fontSize: t.police.petite, fontWeight: '700' }}>
            {pingOk ? '✅ Le ping quotidien passe bien' : '⚠️ Le ping quotidien n’est pas passé depuis 2 jours'}
          </Text>
          <Text style={attenue}>
            Dernier ping : {depuis(d.battement && d.battement.vu_le)}. Il empêche la mise en pause du projet gratuit.
          </Text>
        </Carte>

        <Pressable
          onPress={charger}
          disabled={chargement}
          accessibilityRole="button"
          style={{ marginTop: 18, minHeight: 48, borderRadius: t.rayon.m, backgroundColor: t.couleur.accent, alignItems: 'center', justifyContent: 'center', opacity: chargement ? 0.6 : 1 }}
        >
          <Text style={{ color: t.couleur.accentTexte, fontWeight: '800', fontSize: t.police.normale }}>{chargement ? 'Mise à jour…' : '🔄 Mettre à jour'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
