import React from "react";
import { Modal, View, Text, Pressable, StyleSheet } from "react-native";
import { switchSpace } from "../lib/roleSwitch";
import { useIdentity } from "../lib/identity";

// Feuille du bas façon Facebook : choisir l'espace (Livreur / Vendeur) ou se deconnecter.
const SPACES = [
  { key: "rider", label: "Livreur", icon: "\uD83C\uDFCD\uFE0F" },
  { key: "vendor", label: "Vendeur", icon: "\uD83C\uDFEA" },
];

export default function AccountSwitcher({ visible, onClose, current, name, onLogout }) {
  const identity = useIdentity();

  const pick = (key) => {
    if (onClose) onClose();
    if (key !== current) switchSpace(key);
  };

  return (
    <Modal visible={!!visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.card}>
            {SPACES.map((sp, i) => {
              const active = sp.key === current;
              return (
                <Pressable key={sp.key} onPress={() => pick(sp.key)} style={[s.row, i > 0 && s.rowBorder]}>
                  <View style={s.avatar}>
                    <Text style={s.avatarTxt}>{sp.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{active && name ? name : sp.label}</Text>
                    <Text style={s.sub}>
                      {active ? "Espace " + sp.label.toLowerCase() + " actuel" : "Appuyer pour basculer"}
                    </Text>
                  </View>
                  {active ? (
                    <View style={s.check}>
                      <Text style={s.checkTxt}>{"\u2713"}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {identity && identity.email ? (
            <Text style={s.google}>{"Compte Google : " + identity.email}</Text>
          ) : null}
          <Pressable
            onPress={() => {
              if (onClose) onClose();
              if (onLogout) onLogout();
            }}
            style={s.logout}
          >
            <Text style={s.logoutTxt}>{"Se d\u00E9connecter"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 28 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#9aa0a6", marginBottom: 14 },
  card: { borderWidth: 1, borderColor: "#dcdfe3", borderRadius: 14, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", padding: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: "#e6e8eb" },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#e8f5ee", alignItems: "center", justifyContent: "center", marginRight: 14 },
  avatarTxt: { fontSize: 22 },
  name: { fontSize: 16, fontWeight: "700", color: "#111" },
  sub: { fontSize: 13, color: "#6b6b6b", marginTop: 2 },
  check: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#0a7d4b", alignItems: "center", justifyContent: "center" },
  checkTxt: { color: "#fff", fontWeight: "800", fontSize: 15 },
  google: { fontSize: 12, color: "#6b6b6b", textAlign: "center", marginTop: 12 },
  logout: { marginTop: 14, backgroundColor: "#f1f2f4", borderRadius: 14, paddingVertical: 15, alignItems: "center" },
  logoutTxt: { fontSize: 16, fontWeight: "600", color: "#c0392b" },
});
