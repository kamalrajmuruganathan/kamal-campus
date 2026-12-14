/**
 * Kamal Campus — point d'entrée.
 */

import { View, Text, useColorScheme, Alert, Platform } from 'react-native';
import { useSombre } from './src/useSombre';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { compterUsage, compterVisite } from './src/cloud/stats';
import { evenementsPourRoute } from './lib/statsUsage';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HeaderBackButton } from '@react-navigation/elements';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { theme } from './src/theme';
import { ProgressionProvider, useProgression } from './src/progression/Contexte';
import { AuthProvider, useAuth } from './src/cloud/AuthContexte';
import { useLangue } from './src/i18n';
import Onboarding from './src/ecrans/Onboarding';
import Connexion from './src/ecrans/Connexion';
import Accueil from './src/ecrans/Accueil';
import Chapitres from './src/ecrans/Chapitres';
import Chapitre from './src/ecrans/Chapitre';
import Exercices from './src/ecrans/Exercices';
import Flashcards from './src/ecrans/Flashcards';
import Qcm from './src/ecrans/Qcm';
import Recherche from './src/ecrans/Recherche';
import Favoris from './src/ecrans/Favoris';
import Revision from './src/ecrans/Revision';
import RevisionSRS from './src/ecrans/RevisionSRS';
import Express from './src/ecrans/Express';
import BandeauHorsLigne from './src/composants/BandeauHorsLigne';
import ModeErreurs from './src/ecrans/ModeErreurs';
import CarnetExercices from './src/ecrans/CarnetExercices';
import Annonces from './src/composants/Annonces';
// Écrans moins fréquents : chargés à la demande sur le web (voir src/ecransParesseux.web.js).
import {
  Outils, Formulaires, Sujets, Epreuve, BacBlanc, Profil, Badges, Enigmes,
  LecteurEnigme, LecteurAllumettes, Resolveur, Duel, Ligue, Defi, Defis, Statistiques,
  RecapHebdo, ModeExamen, ExamenSurMesure, Podcast, Annales, Planning, APropos, Amis,
  Discussion, Controle, Classement, EspaceParent, EspaceEnseignant, MesClasses, Dictees, Orthographe, Conjugaison, Vocabulaire, CalculMental, Vacances, DefisSemaine, TableauDeBord, Positionnement,
  InviterAmi,
} from './src/ecransParesseux';

// Sur le web, Alert.alert de React Native ne fait rien (fonction vide de react-native-web) :
// les confirmations et messages d'erreur de toute l'appli passaient inaperçus.
// On les redirige vers les boîtes de dialogue du navigateur.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (titre, message, boutons) => {
    const texte = [titre, message].filter(Boolean).join('\n\n');
    const liste = Array.isArray(boutons) ? boutons : [];
    if (liste.length <= 1) {
      window.alert(texte);
      liste[0]?.onPress?.();
      return;
    }
    const annuler = liste.find((b) => b.style === 'cancel') ?? liste[0];
    const actions = liste.filter((b) => b !== annuler);
    if (actions.length === 1) {
      if (window.confirm(texte)) actions[0].onPress?.();
      else annuler.onPress?.();
      return;
    }
    const choix = window.prompt(
      texte + '\n\n' + actions.map((b, i) => `${i + 1}. ${b.text}`).join('\n') + '\n\nTape le numéro de ton choix :',
      '1',
    );
    const i = parseInt(choix, 10) - 1;
    if (choix !== null && actions[i]) actions[i].onPress?.();
    else annuler.onPress?.();
  };
}

const Pile = createNativeStackNavigator();

// Tests de bout en bout (web) : le robot de balayage ouvre directement un écran
// (window.__kcNav.navigate('Chapitre', { id })). Actif seulement si le test a posé window.__KC_E2E__.
const navRef = createNavigationContainerRef();
if (Platform.OS === 'web' && typeof window !== 'undefined' && window.__KC_E2E__) window.__kcNav = navRef;

// Web : le bouton retour de l'en-tête s'appelait « Go back » pour les lecteurs d'écran
// et ne mesurait que 30 px. On le nomme « Retour » et on agrandit la zone à toucher.
const optionsRetourWeb = (navigation) => (Platform.OS !== 'web' ? {} : {
  headerLeft: ({ canGoBack, tintColor }) => (canGoBack ? (
    <HeaderBackButton
      tintColor={tintColor}
      onPress={navigation.goBack}
      accessibilityLabel="Retour"
      style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
    />
  ) : null),
});

function Navigation() {
  const sombre = useSombre();
  const { profil, charge } = useProgression();
  const t = theme(sombre, { palette: profil?.themePref === 'cristal' ? 'cristal' : undefined });
  const { L } = useLangue();

  const themeNavigation = {
    ...(sombre ? DarkTheme : DefaultTheme),
    colors: {
      ...(sombre ? DarkTheme : DefaultTheme).colors,
      background: t.couleur.fond,
      card: t.couleur.fond,
      text: t.couleur.texte,
      border: t.couleur.trait,
      primary: t.couleur.accent,
    },
  };

  if (!charge) {
    return <View style={{ flex: 1, backgroundColor: t.couleur.fond }} />;
  }

  return (
    <NavigationContainer
      ref={navRef}
      theme={themeNavigation}
      onReady={compterVisite}
      onStateChange={(etat) => {
        // Statistiques anonymes : nom de l'écran ouvert (et identifiant du chapitre), sans donnée personnelle.
        let r = etat && etat.routes && etat.routes[etat.index];
        while (r && r.state && r.state.routes) r = r.state.routes[r.state.index];
        for (const e of evenementsPourRoute(r)) compterUsage(e.evenement, e.detail);
      }}
    >
      <StatusBar style={sombre ? 'light' : 'dark'} />
      <View role="main" style={{ flex: 1 }}>
      <Pile.Navigator
        initialRouteName={profil.onboardingFait ? 'Accueil' : 'Onboarding'}
        screenOptions={({ navigation }) => ({
          headerTitleStyle: { fontSize: 17 },
          headerBackTitleVisible: false,
          contentStyle: { backgroundColor: t.couleur.fond },
          // Accessibilité : animations coupées sur demande ; bouton retour nommé « Retour » (web).
          animation: profil.animationsReduites ? 'none' : 'default',
          ...optionsRetourWeb(navigation),
        })}
      >
        <Pile.Screen name="Onboarding" component={Onboarding} options={{ headerShown: false }} />
        <Pile.Screen name="Accueil" component={Accueil} options={{ headerShown: false }} />
        <Pile.Screen name="Chapitres" component={Chapitres} options={({ route }) => ({ title: route.params?.titre ?? 'Chapitres' })} />
        <Pile.Screen name="Chapitre" component={Chapitre} options={({ route }) => ({ title: route.params?.titre ?? 'Chapitre' })} />
        <Pile.Screen name="Exercices" component={Exercices} options={{ title: 'Exercices' }} />
        <Pile.Screen name="Flashcards" component={Flashcards} options={{ title: 'Cartes de révision' }} />
        <Pile.Screen name="Qcm" component={Qcm} options={({ route }) => ({ title: route.params?.titre ?? 'QCM' })} />
        <Pile.Screen name="Outils" component={Outils} options={{ title: 'Outils de calcul' }} />
        <Pile.Screen name="Formulaires" component={Formulaires} options={{ title: 'Formulaires' }} />
        <Pile.Screen name="Sujets" component={Sujets} options={{ title: 'Sujets type bac / brevet' }} />
        <Pile.Screen name="Epreuve" component={Epreuve} options={{ title: 'Passer l\u2019épreuve' }} />
        <Pile.Screen name="BacBlanc" component={BacBlanc} options={{ title: 'Bac blanc / brevet blanc' }} />
        <Pile.Screen
          name="Profil"
          component={Profil}
          options={({ navigation }) => ({
            title: L('nav.progression'),
            headerRight: () => (
              <Text onPress={() => navigation.navigate('Amis')} style={{ fontSize: 16, fontWeight: '700', paddingHorizontal: 8, color: t.couleur.accent }}>👥 Amis</Text>
            ),
          })}
        />
        <Pile.Screen name="Badges" component={Badges} options={{ title: L('nav.badges') }} />
        <Pile.Screen name="Enigmes" component={Enigmes} options={{ title: L('nav.enigmes') }} />
        <Pile.Screen name="LecteurEnigme" component={LecteurEnigme} options={({ route }) => ({ title: route.params?.titre ?? L('nav.enigmes') })} />
        <Pile.Screen name="LecteurAllumettes" component={LecteurAllumettes} options={{ title: 'Allumettes' }} />
        <Pile.Screen name="Resolveur" component={Resolveur} options={{ title: L('nav.resolveur') }} />
        <Pile.Screen name="Recherche" component={Recherche} options={{ title: L('nav.recherche') }} />
        <Pile.Screen name="Favoris" component={Favoris} options={{ title: L('nav.favoris') }} />
        <Pile.Screen name="Revision" component={Revision} options={{ title: L('nav.revision') }} />
        <Pile.Screen name="RevisionSRS" component={RevisionSRS} options={{ title: 'À revoir aujourd’hui' }} />
        <Pile.Screen name="Duel" component={Duel} options={{ title: 'Duel à deux' }} />
        <Pile.Screen name="Ligue" component={Ligue} options={{ title: 'Ligue hebdo' }} />
        <Pile.Screen name="Defi" component={Defi} options={{ title: 'Défi à distance' }} />
        <Pile.Screen name="Defis" component={Defis} options={{ title: 'Défier un ami' }} />
        <Pile.Screen name="Statistiques" component={Statistiques} options={{ title: 'Statistiques' }} />
        <Pile.Screen name="RecapHebdo" component={RecapHebdo} options={{ title: 'Bilan de la semaine' }} />
        <Pile.Screen name="Express" component={Express} options={{ title: 'Révision express' }} />
        <Pile.Screen name="ModeExamen" component={ModeExamen} options={{ title: 'Mode examen' }} />
        <Pile.Screen name="ExamenSurMesure" component={ExamenSurMesure} options={{ title: 'Examen sur mesure' }} />
        <Pile.Screen name="ModeErreurs" component={ModeErreurs} options={{ title: 'Mon carnet d’erreurs' }} />
        <Pile.Screen name="CarnetExercices" component={CarnetExercices} options={{ title: 'Exercices à refaire' }} />
        <Pile.Screen name="Podcast" component={Podcast} options={{ title: 'Podcast de révision' }} />
        <Pile.Screen name="Annales" component={Annales} options={{ title: 'Annales — liens' }} />
        <Pile.Screen name="Planning" component={Planning} options={{ title: 'Planning d’étude' }} />
        <Pile.Screen name="APropos" component={APropos} options={{ title: L('nav.apropos') }} />
        <Pile.Screen name="Amis" component={Amis} options={{ title: 'Amis' }} />
        <Pile.Screen name="Controle" component={Controle} options={{ title: 'Je révise mon contrôle' }} />
        <Pile.Screen name="Classement" component={Classement} options={{ title: 'Classement de la semaine' }} />
        <Pile.Screen name="EspaceParent" component={EspaceParent} options={{ title: 'Espace parent' }} />
        <Pile.Screen name="EspaceEnseignant" component={EspaceEnseignant} options={{ title: 'Espace enseignant' }} />
        <Pile.Screen name="MesClasses" component={MesClasses} options={{ title: 'Mes classes' }} />
        <Pile.Screen name="Dictees" component={Dictees} options={{ title: 'Dictées' }} />
        <Pile.Screen name="Orthographe" component={Orthographe} options={{ title: 'Chasse aux fautes' }} />
        <Pile.Screen name="CalculMental" component={CalculMental} options={{ title: 'Calcul mental' }} />
        <Pile.Screen name="Conjugaison" component={Conjugaison} options={{ title: 'Conjugaison éclair' }} />
        <Pile.Screen name="Vocabulaire" component={Vocabulaire} options={{ title: 'Vocabulaire' }} />
        <Pile.Screen name="Vacances" component={Vacances} options={{ title: 'Révisions de vacances' }} />
        <Pile.Screen name="DefisSemaine" component={DefisSemaine} options={{ title: 'Défis de la semaine' }} />
        <Pile.Screen name="TableauDeBord" component={TableauDeBord} options={{ title: 'Tableau de bord' }} />
        <Pile.Screen name="Positionnement" component={Positionnement} options={{ title: 'Test de positionnement' }} />
        <Pile.Screen name="InviterAmi" component={InviterAmi} options={{ title: 'Inviter un ami' }} />
        <Pile.Screen name="Discussion" component={Discussion} options={({ route }) => ({ title: route.params?.pseudo ?? 'Discussion' })} />
      </Pile.Navigator>
      </View>
      <Annonces />
    </NavigationContainer>
  );
}

function PortailAuth() {
  const { session, chargement, recuperation, lienRecuperation } = useAuth();
  if (chargement) {
    return <View style={{ flex: 1 }} />;
  }
  // Pendant « mot de passe oublié », le code (ou le lien de l'e-mail) ouvre une session : on reste sur
  // l'écran de connexion jusqu'à ce que le nouveau mot de passe soit enregistré.
  if (!session || recuperation || lienRecuperation) {
    return <Connexion />;
  }
  return (
    <ProgressionProvider>
      <Navigation />
    </ProgressionProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <BandeauHorsLigne />
        <AuthProvider>
          <PortailAuth />
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}