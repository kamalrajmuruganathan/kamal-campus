/**
 * Formulaire « nouveau mot de passe » (deux champs + bouton), partagé par :
 *  - l'écran de connexion, quand l'élève arrive par le LIEN de l'e-mail « mot de passe oublié » ;
 *  - Ma progression → Compte → « Changer mon mot de passe ».
 * `c` : couleurs { encre, doux, trait, bleu, craie, texteBouton }.
 * `onValider(nouveau)` renvoie { error } (Supabase) ; `onReussite()` est appelé ensuite.
 */
import { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { verifierNouveauMotDePasse, traduireErreurRecuperation, MDP_MIN } from '../../lib/motDePasse';

export default function FormulaireNouveauMotDePasse({ c, onValider, onReussite, titreBouton = 'Enregistrer mon nouveau mot de passe' }) {
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const refConfirmation = useRef(null);

  async function valider() {
    setErreur('');
    const probleme = verifierNouveauMotDePasse(nouveau, confirmation);
    if (probleme) { setErreur(probleme); return; }
    setEnCours(true);
    try {
      const { error } = await onValider(nouveau);
      if (error) {
        setErreur(traduireErreurRecuperation(error.message) || `Le mot de passe n’a pas pu être changé. Réessaie dans un instant. (${error.message})`);
        return;
      }
      setNouveau(''); setConfirmation('');
      if (onReussite) onReussite();
    } catch {
      setErreur('Problème de réseau. Vérifie ta connexion et réessaie.');
    } finally {
      setEnCours(false);
    }
  }

  const styleChamp = { borderWidth: 1, borderColor: c.trait, borderRadius: 10, padding: 12, color: c.encre, fontSize: 16 };
  const Etiquette = ({ children }) => (
    <Text style={{ fontSize: 12, fontWeight: '700', color: c.doux, marginBottom: 6 }}>{children}</Text>
  );

  return (
    <View>
      <Etiquette>NOUVEAU MOT DE PASSE</Etiquette>
      <TextInput
        value={nouveau}
        accessibilityLabel="Nouveau mot de passe"
        autoComplete="new-password"
        onChangeText={setNouveau}
        placeholder={`${MDP_MIN} caractères minimum`}
        placeholderTextColor={c.doux}
        secureTextEntry
        returnKeyType="next"
        onSubmitEditing={() => { if (refConfirmation.current) refConfirmation.current.focus(); }}
        style={[styleChamp, { marginBottom: 14 }]}
      />
      <Etiquette>CONFIRME LE NOUVEAU MOT DE PASSE</Etiquette>
      <TextInput
        ref={refConfirmation}
        value={confirmation}
        accessibilityLabel="Confirmer le nouveau mot de passe"
        autoComplete="new-password"
        onChangeText={setConfirmation}
        placeholder="Le même, une seconde fois"
        placeholderTextColor={c.doux}
        secureTextEntry
        returnKeyType="go"
        onSubmitEditing={valider}
        style={styleChamp}
      />
      {erreur ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.craie, marginTop: 12, fontSize: 14 }}>{erreur}</Text>
      ) : null}
      <Pressable
        onPress={valider}
        disabled={enCours}
        accessibilityRole="button"
        style={{ backgroundColor: c.bleu, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', marginTop: 18, opacity: enCours ? 0.6 : 1 }}
      >
        {enCours
          ? <ActivityIndicator color={c.texteBouton} />
          : <Text style={{ color: c.texteBouton, fontWeight: '800', fontSize: 16, textAlign: 'center' }}>{titreBouton}</Text>}
      </Pressable>
    </View>
  );
}
