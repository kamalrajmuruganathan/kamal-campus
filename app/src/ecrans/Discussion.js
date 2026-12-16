import { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import { useSombre } from '../useSombre';
import { useTheme } from '../useTheme';
import { listerMessages, envoyerMessage, marquerLus, abonnerConversation, monId } from '../cloud/chat';
import { signalerMessage, bloquer } from '../cloud/moderation';
import { MOTIFS, MESSAGE_SIGNALE, MESSAGE_GROSSIER, texteConfirmationBlocage, contientGrossierete, masquerGrossieretes } from '../../lib/moderation';

export default function Discussion({ route, navigation }) {
  const { amiId, pseudo } = route.params ?? {};
  const sombre = useSombre();
  const C = useTheme().couleur;
  const [messages, setMessages] = useState([]);
  const [texte, setTexte] = useState('');
  const [chargement, setChargement] = useState(true);
  const [moi, setMoi] = useState(null);
  const scrollRef = useRef(null);
  const [aSignaler, setASignaler] = useState(null); // id du message en cours de signalement
  const [info, setInfo] = useState('');

  const versLeBas = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);

  useEffect(() => {
    let desabonner = () => {};
    (async () => {
      try {
        const id = await monId();
        setMoi(id);
        setMessages(await listerMessages(amiId));
        marquerLus(amiId).catch(() => {});
        desabonner = abonnerConversation(id, amiId, (m) => {
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          marquerLus(amiId).catch(() => {});
        });
      } catch (e) { Alert.alert('Discussion', e.message ?? 'Erreur.'); }
      finally { setChargement(false); versLeBas(); }
    })();
    return () => desabonner();
  }, [amiId, versLeBas]);

  useEffect(() => { versLeBas(); }, [messages, versLeBas]);

  async function envoyer() {
    const t = texte.trim();
    if (!t) return;
    if (contientGrossierete(t)) { Alert.alert('Message', MESSAGE_GROSSIER); return; }
    setTexte('');
    try {
      const m = await envoyerMessage(amiId, t);
      if (m) setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    } catch (e) { Alert.alert('Envoi', e.message ?? 'Impossible.'); setTexte(t); }
  }

  async function signaler(m, motif) {
    try {
      await signalerMessage(m.id, motif);
      setASignaler(null);
      setInfo(MESSAGE_SIGNALE);
    } catch (e) { Alert.alert('Signaler', e.message ?? 'Impossible.'); }
  }

  function confirmerBlocage() {
    Alert.alert(`Bloquer ${pseudo} ?`, texteConfirmationBlocage(pseudo), [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Bloquer', style: 'destructive', onPress: async () => {
          try {
            await bloquer(amiId);
            Alert.alert('Compte bloqué', `${pseudo} ne peut plus t’écrire.`);
            navigation?.goBack?.();
          } catch (e) { Alert.alert('Bloquer', e.message ?? 'Impossible.'); }
        },
      },
    ]);
  }

  if (chargement) {
    return <View style={{ flex: 1, backgroundColor: C.fond, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.accent} /></View>;
  }

  const bulleRecue = sombre ? '#2a2f3a' : '#e9e6dc';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.fond }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 8 }}>
        <Pressable testID="bloquer-ami" accessibilityRole="button" accessibilityLabel={`Bloquer ${pseudo}`} onPress={confirmerBlocage} hitSlop={8}>
          <Text style={{ color: C.erreur, fontSize: 13, fontWeight: '700' }}>🚫 Bloquer</Text>
        </Pressable>
      </View>
      {info ? (
        <Text testID="info-moderation" style={{ color: C.texte, backgroundColor: C.succesFond, fontSize: 13, marginHorizontal: 16, marginTop: 8, padding: 10, borderRadius: 10 }}>{info}</Text>
      ) : null}
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
        {messages.length === 0 ? (
          <Text style={{ color: C.texte, opacity: 0.5, textAlign: 'center', marginTop: 24 }}>Dis bonjour à {pseudo} 👋</Text>
        ) : messages.map((m) => {
          const amoi = m.expediteur === moi;
          return (
            <View key={m.id} style={{ alignSelf: amoi ? 'flex-end' : 'flex-start', maxWidth: '80%', marginBottom: 8 }}>
              <View style={{ backgroundColor: amoi ? C.accent : bulleRecue, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ color: amoi ? '#fff' : C.texte, fontSize: 15 }}>{masquerGrossieretes(m.contenu)}</Text>
              </View>
              {!amoi && aSignaler !== m.id && (
                <Pressable accessibilityRole="button" accessibilityLabel="Signaler ce message" onPress={() => { setInfo(''); setASignaler(m.id); }} hitSlop={6} style={{ marginTop: 2 }}>
                  <Text style={{ color: C.attenue, fontSize: 12 }}>⚠️ Signaler</Text>
                </Pressable>
              )}
              {!amoi && aSignaler === m.id && (
                <View testID="motifs-signalement" style={{ marginTop: 6, gap: 6 }}>
                  <Text style={{ color: C.texte, fontSize: 13, fontWeight: '700' }}>Pourquoi signales-tu ce message ?</Text>
                  {MOTIFS.map((motif) => (
                    <Pressable key={motif} accessibilityRole="button" onPress={() => signaler(m, motif)} style={{ borderWidth: 1, borderColor: C.trait, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 }}>
                      <Text style={{ color: C.texte, fontSize: 13 }}>{motif}</Text>
                    </Pressable>
                  ))}
                  <Pressable accessibilityRole="button" onPress={() => setASignaler(null)} hitSlop={6}>
                    <Text style={{ color: C.attenue, fontSize: 12 }}>Annuler</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: C.trait }}>
        <TextInput accessibilityLabel={`Message à ${pseudo}`} value={texte} onChangeText={setTexte} placeholder={`Message à ${pseudo}...`} placeholderTextColor={sombre ? '#888' : '#aaa'} style={{ flex: 1, borderColor: C.trait, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, color: C.texte }} onSubmitEditing={envoyer} returnKeyType="send" />
        <Pressable onPress={envoyer} style={{ backgroundColor: C.accent, borderRadius: 20, paddingHorizontal: 18, justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700' }}>Envoyer</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
