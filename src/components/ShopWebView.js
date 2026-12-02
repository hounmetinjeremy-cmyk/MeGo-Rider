import React, { useEffect, useState } from "react";
import { Modal, View, Text, Pressable, Platform, Linking, ActivityIndicator, SafeAreaView, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import * as Location from "expo-location";

// Ouvre une boutique A L'INTERIEUR de l'application (fenetre plein ecran), sans Chrome.
// Les liens de la boutique (meme site) restent dedans ; WhatsApp, telephone, etc. s'ouvrent normalement.
// La boutique a besoin de la position du client (calcul de la livraison) : on demande donc d'abord a Android
// l'autorisation de localisation pour l'application, sinon la page web ne peut pas lire le GPS.
export default function ShopWebView({ url, onClose }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!url || Platform.OS === "web") {
      setReady(false);
      return undefined;
    }
    let alive = true;
    (async () => {
      try {
        await Location.requestForegroundPermissionsAsync();
      } catch (e) {
        // on ouvre quand meme la boutique : la page affichera un message d'aide
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [url]);

  if (!url || Platform.OS === "web") return null;
  const origin = url.split("/").slice(0, 3).join("/");

  const allow = (req) => {
    const u = (req && req.url) || "";
    if (u.indexOf(origin) === 0 || u === "about:blank") return true;
    Linking.openURL(u).catch(() => {});
    return false;
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.wrap}>
        <View style={s.bar}>
          <Pressable onPress={onClose} style={s.back}>
            <Text style={s.backTxt}>{"\u2190  Retour"}</Text>
          </Pressable>
        </View>
        {ready ? (
          <WebView
            source={{ uri: url }}
            style={{ flex: 1 }}
            javaScriptEnabled
            domStorageEnabled
            geolocationEnabled
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={allow}
            startInLoadingState
            renderLoading={() => <ActivityIndicator style={s.loader} size="large" color="#0a7d4b" />}
          />
        ) : (
          <ActivityIndicator style={s.loader} size="large" color="#0a7d4b" />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#fff" },
  bar: { flexDirection: "row", alignItems: "center", padding: 10, borderBottomWidth: 1, borderBottomColor: "#eee" },
  back: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, backgroundColor: "#f0efe9" },
  backTxt: { fontWeight: "700", color: "#1a1a1a", fontSize: 14 },
  loader: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
});
