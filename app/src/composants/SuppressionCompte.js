/**
 * « 🗑️ Supprimer mon compte » (Ma progression → Compte).
 * Exigé par l'App Store (règle 5.1.1 v) et Google Play : un compte créé dans l'appli doit pouvoir y être supprimé.
 * L'élève voit ce qui sera effacé, tape SUPPRIMER, puis confirme. Serveur : outils/sql/suppression_compte.sql.
 */
import { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { useTheme } from '../useTheme';
import { useAuth } from '../cloud/AuthContexte';
import { supprimerMonCompte } from '../cloud/compte';
import { MOT_CONFIRMATION, CE_QUI_EST_EFFACE, confirmationValide } from '../../lib/compte';

export default function SuppressionCompte() {
  const t = useTheme();
  const C = t.couleur;
  const { utilisateur } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const pret = confirmationValide(texte) && !enCours;

  async function supprimer() {
    if (!pret) return;
    setErreur('');
    setEnCours(true);
    const res = await supprimerMonCompte(utilisateur?.id);
    // En cas de réussite, la session est fermée : l'appli revient d'elle-même à l'écran de connexion.
    if (!res.ok) { setErreur(res.message); setEnCours(false); }
  }

  const styleBouton = (pressed, extra) => ({
    alignItems: 'center', justifyContent: 'center', paddingVertical: 14, minHeight: 44,
    borderRadius: t.rayon.m, marginTop: t.espace.m, opacity: pressed ? 0.7 : 1, ...extra,
  });

  if (!ouvert) {
    return (
      <Pressable
        testID="supprimer-compte"
        onPress={() => setOuvert(true)}
        accessibilityRole="button"
        style={({ pressed }) => styleBouton(pressed, { backgroundColor: C.fond, borderWidth: 1, borderColor: C.trait })}
      >
        <Text style={{ color: C.erreur, fontSize: t.police.normale, fontWeight: '650' }}>🗑️ Supprimer mon compte</Text>
      </Pressable>
    );
  }

  return (
    <View
      testID="panneau-suppression-compte"
      style={{ marginTop: t.espace.m, padding: t.espace.m, borderRadius: t.rayon.m, borderWidth: 1, borderColor: C.erreur, backgroundColor: C.erreurFond }}
    >
      <Text accessibilityRole="header" style={{ color: C.texte, fontSize: t.police.normale, fontWeight: '700' }}>
        Supprimer ton compte ?
      </Text>
      <Text style={{ color: C.texte, fontSize: t.police.minuscule, marginTop: 6, lineHeight: 19 }}>
        C’est définitif : on ne pourra pas le récupérer. Seront effacés :
      </Text>
      {CE_QUI_EST_EFFACE.map((ligne) => (
        <Text key={ligne} style={{ color: C.texte, fontSize: t.police.minuscule, marginTop: 4, lineHeight: 19 }}>• {ligne}</Text>
      ))}
      <Text style={{ color: C.attenue, fontSize: t.police.minuscule, marginTop: 8, lineHeight: 19 }}>
        Si tu as moins de 15 ans, parles-en d’abord à un parent.
      </Text>
      <Text style={{ color: C.texte, fontSize: t.police.minuscule, fontWeight: '700', marginTop: t.espace.m }}>
        Pour confirmer, tape {MOT_CONFIRMATION} :
      </Text>
      <TextInput
        testID="confirmation-suppression"
        value={texte}
        onChangeText={(v) => { setTexte(v); setErreur(''); }}
        accessibilityLabel={`Tape ${MOT_CONFIRMATION} pour confirmer`}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!enCours}
        placeholder={MOT_CONFIRMATION}
        placeholderTextColor={C.attenue}
        style={{ marginTop: 6, borderWidth: 1, borderColor: C.trait, borderRadius: 10, padding: 12, color: C.texte, backgroundColor: C.fond, fontSize: 16 }}
      />
      {erreur ? (
        <Text accessibilityLiveRegion="polite" style={{ color: C.erreur, fontSize: t.police.minuscule, marginTop: 8, lineHeight: 19 }}>{erreur}</Text>
      ) : null}
      <Pressable
        testID="confirmer-suppression-compte"
        onPress={supprimer}
        disabled={!pret}
        accessibilityRole="button"
        accessibilityState={{ disabled: !pret, busy: enCours }}
        style={({ pressed }) => styleBouton(pressed, { backgroundColor: pret ? C.erreur : C.trait })}
      >
        {enCours
          ? <ActivityIndicator color={C.fond} />
          : <Text style={{ color: pret ? C.fond : C.attenue, fontSize: t.police.normale, fontWeight: '700' }}>Supprimer définitivement</Text>}
      </Pressable>
      <Pressable
        onPress={() => { setOuvert(false); setTexte(''); setErreur(''); }}
        disabled={enCours}
        accessibilityRole="button"
        style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
      >
        <Text style={{ color: C.accent, fontWeight: '700', fontSize: t.police.petite || 14 }}>Annuler</Text>
      </Pressable>
    </View>
  );
}
