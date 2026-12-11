/**
 * Liens « Confidentialité » et « Mentions légales » (pages du site).
 * L'App Store exige que la politique de confidentialité soit accessible DANS l'appli ;
 * on la montre avant la création du compte (Connexion) et dans Ma progression → Compte.
 */
import { View, Text, Pressable, Linking } from 'react-native';

const SITE = 'https://kamalrajmuruganathan.github.io/kamal-campus/';
export const LIEN_CONFIDENTIALITE = `${SITE}politique-confidentialite.html`;
export const LIEN_MENTIONS = `${SITE}mentions-legales.html`;

export default function LiensConfidentialite({ couleurTexte, couleurLien, taille = 13 }) {
  const ouvrir = (url) => { Linking.openURL(url).catch(() => {}); };
  const Lien = ({ url, children }) => (
    <Pressable
      onPress={() => ouvrir(url)}
      accessibilityRole="link"
      hitSlop={6}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}
    >
      <Text style={{ color: couleurLien, fontSize: taille, fontWeight: '600', textDecorationLine: 'underline' }}>{children}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginTop: 4 }}>
      <Lien url={LIEN_CONFIDENTIALITE}>Confidentialité</Lien>
      <Text style={{ color: couleurTexte, fontSize: taille }}>·</Text>
      <Lien url={LIEN_MENTIONS}>Mentions légales</Lien>
    </View>
  );
}
