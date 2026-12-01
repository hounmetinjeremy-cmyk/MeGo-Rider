import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import VendorProfileBanner from "../components/VendorProfileBanner";
import MenuItem from "../components/MenuItem";
import AccountSwitcher from "../../../src/components/AccountSwitcher";

const ITEMS = [
  { key: "home", icon: "home", label: "Tableau de bord" },
  { key: "orders", icon: "package", label: "Commandes" },
  { key: "products", icon: "card", label: "Produits" },
  { key: "wallet", icon: "wallet", label: "Portefeuille" },
  { key: "earnings", icon: "dollar", label: "Revenus" },
  { key: "profile", icon: "user", label: "Profil" },
  { key: "bank", icon: "card", label: "Compte bancaire" },
  { key: "schedule", icon: "clock", label: "Horaires" },
  { key: "zones", icon: "pin", label: "Zones de livraison" },
  { key: "language", icon: "globe", label: "Langue" },
  { key: "help", icon: "help", label: "Aide" },
  { key: "about", icon: "info", label: "A propos" },
  { key: "logout", icon: "logout", label: "Deconnexion" },
];

export default function DrawerMenu({ vendor, activeKey, onNavigate, onClose, onToggleOpen }) {
  const [switcher, setSwitcher] = useState(false);

  return (
    <View className="flex-1 bg-white">
      <Pressable onPress={() => setSwitcher(true)}>
        <VendorProfileBanner
          riderName={vendor?.name || "Ma boutique"}
          riderCode={vendor?.id ? String(vendor.id).slice(0, 8) : "vendor id"}
          available={!!vendor?.is_open}
          onToggleAvailability={onToggleOpen}
          onClose={onClose}
        />
      </Pressable>
      <Pressable onPress={() => setSwitcher(true)} style={s.switchRow}>
        <Text style={s.switchIcon}>{"\u21C4"}</Text>
        <Text style={s.switchTxt}>Changer d'espace</Text>
        <Text style={s.chev}>{"\u25BE"}</Text>
      </Pressable>
      <ScrollView className="flex-1">
        {ITEMS.map((it) => (
          <MenuItem key={it.key} icon={it.icon} label={it.label} active={activeKey === it.key} onPress={() => onNavigate(it.key)} />
        ))}
      </ScrollView>
      <AccountSwitcher
        visible={switcher}
        onClose={() => setSwitcher(false)}
        current="vendor"
        name={vendor?.name || ""}
        onLogout={() => onNavigate("logout")}
      />
    </View>
  );
}

const s = StyleSheet.create({
  switchRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#f1f5f3", borderRadius: 12, marginHorizontal: 12, marginTop: 10, marginBottom: 4, paddingHorizontal: 14, paddingVertical: 12 },
  switchIcon: { fontSize: 18, color: "#0a7d4b", marginRight: 10, fontWeight: "800" },
  switchTxt: { flex: 1, fontSize: 15, fontWeight: "600", color: "#111" },
  chev: { fontSize: 16, color: "#444" },
});
