import React from "react";
import { Modal, View, Text, Pressable, Platform, Linking, ActivityIndicator, SafeAreaView, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { getToken } from "../lib/session";

// Ouvre une boutique A L'INTERIEUR de l'application (fenetre plein ecran), sans Chrome.
// Les liens de la boutique (meme site) restent dedans ; WhatsApp, telephone, etc. s'ouvrent normalement.
export default function ShopWebView({ url, onClose }) {
  if (!url || Platform.OS === "web") return null;
  const origin = url.split("/").slice(0, 3).join("/");

  // Compte connecte dans l'application (livreur) : la boutique l'utilise pour debiter son portefeuille.
  let token = null;
  try {
    token = getToken("rider");
  } catch (e) {}
  const inject = token ? "window.__MEGO_TOKEN__ = " + JSON.stringify(String(token)) + "; true;" : "true;";

  // Domaines qui doivent rester DANS l'application : la boutique, Supabase (donnees) et le paiement.
  // Sans eux, la page de paiement s'ouvrait dans le navigateur du telephone et la commande ne se validait jamais.
  const KEEP = ["supabase.co", "feexpay.me", "fedapay.com", "cinetpay.com", "pages.dev", "accounts.google.com", "gstatic.com", "googleapis.com"];
  const allow = (req) => {
    const u = (req && req.url) || "";
    if (u.indexOf(origin) === 0 || u === "about:blank") return true;
    if (u.startsWith("https://")) {
      try {
        const host = u.replace(/^https:\/\//i, "").split(/[/?#]/)[0].toLowerCase();
        if (KEEP.some((d) => host === d || host.endsWith("." + d))) return true;
      } catch (e) {}
    }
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
        <WebView
          source={{ uri: url }}
          style={{ flex: 1 }}
          javaScriptEnabled
          injectedJavaScriptBeforeContentLoaded={inject}
          domStorageEnabled
          thirdPartyCookiesEnabled
          sharedCookiesEnabled
          geolocationEnabled
          onGeolocationPermissionsShowPrompt={(req, cb) => cb(true, false)}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={allow}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={s.loader} size="large" color="#0a7d4b" />}
        />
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
