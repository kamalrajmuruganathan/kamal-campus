/**
 * 📨 Inviter un ami : un message court avec le lien du site, à partager
 * (feuille de partage du téléphone, sinon copie), ou à envoyer par WhatsApp ou par SMS.
 * Texte et liens : lib/invitation ; partage : src/partage{,.web}.js.
 */
import { useState } from 'react';
import { View, Text, ScrollView, Pressable, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../useTheme';
import { partagerTexte, copierTexte } from '../partage';
import {
  messageInvitation, lienWhatsApp, lienSms, estIos, retourPartage, TITRE_INVITATION,
} from '../../lib/invitation';

const WEB = Platform.OS === 'web';
const IOS = Platform.OS === 'ios' || (WEB && typeof navigator !== 'undefined' && estIos(navigator.userAgent));

function Bouton({ t, libelle, onPress, secondaire = false, testID, accessibilityLabel }) {
  const C = t.couleur;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || libelle}
      style={({ pressed }) => ({
        minHeight: 48, borderRadius: t.rayon.m, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 14, paddingVertical: 10, marginTop: t.espace.m,
        backgroundColor: secondaire ? 'transparent' : C.accent,
        borderWidth: secondaire ? 1 : 0, borderColor: C.trait, opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: secondaire ? C.texte : C.accentTexte, fontWeight: '800', fontSize: t.police.normale, textAlign: 'center' }}>
        {libelle}
      </Text>
    </Pressable>
  );
}

export default function InviterAmi() {
  const t = useTheme();
  const C = t.couleur;
  const [retour, setRetour] = useState('');
  const message = messageInvitation();

  const partager = async () => setRetour(retourPartage(await partagerTexte({ titre: TITRE_INVITATION, texte: message })));
  const copier = async () => setRetour(retourPartage((await copierTexte(message)) ? 'copie' : null));
  const ouvrir = (url, cible) => {
    setRetour('');
    // Sur le web, le SMS s'ouvre dans la même page (le navigateur passe la main à l'appli Messages).
    (WEB ? Linking.openURL(url, cible) : Linking.openURL(url)).catch(() => setRetour(retourPartage(null)));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: t.espace.l, paddingBottom: t.espace.xxl, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Text accessibilityRole="header" aria-level={1} style={{ color: C.texte, fontSize: t.police.titre, fontWeight: '700' }}>
          📨 Inviter un ami
        </Text>
        <Text style={{ color: C.attenue, fontSize: t.police.normale, marginTop: t.espace.s, lineHeight: 22 }}>
          Réviser à plusieurs, c’est plus motivant ! Envoie ce message à un ami : il pourra réviser gratuitement,
          puis vous pourrez vous défier sur un chapitre.
        </Text>

        <View
          testID="message-invitation"
          style={{
            marginTop: t.espace.l, padding: t.espace.m, borderRadius: t.rayon.m,
            backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait,
          }}
        >
          <Text selectable style={{ color: C.texte, fontSize: t.police.normale, lineHeight: 22 }}>{message}</Text>
        </View>

        <Bouton t={t} libelle="📤 Partager le message" testID="partager-invitation" onPress={partager} />
        <Bouton
          t={t}
          secondaire
          libelle="💬 Envoyer par WhatsApp"
          testID="inviter-whatsapp"
          onPress={() => ouvrir(lienWhatsApp(message), '_blank')}
        />
        <Bouton
          t={t}
          secondaire
          libelle="✉️ Envoyer par SMS"
          testID="inviter-sms"
          onPress={() => ouvrir(lienSms(message, { ios: IOS }), '_self')}
        />
        {WEB && <Bouton t={t} secondaire libelle="📋 Copier le message" testID="copier-invitation" onPress={copier} />}

        {!!retour && (
          <Text accessibilityLiveRegion="polite" testID="retour-invitation" style={{ color: C.texte, fontSize: t.police.normale, marginTop: t.espace.m, textAlign: 'center' }}>
            {retour}
          </Text>
        )}

        <Text style={{ color: C.attenue, fontSize: t.police.petite, marginTop: t.espace.l, lineHeight: 20 }}>
          Le message ne contient que le lien du site : ni ton nom, ni ton adresse e-mail.
          Ton ami crée son propre compte, puis vous vous ajoutez comme amis dans « 👥 Amis ».
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
