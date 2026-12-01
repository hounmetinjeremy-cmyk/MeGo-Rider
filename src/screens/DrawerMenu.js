import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import RiderProfileBanner from "../components/RiderProfileBanner";
import MenuItem from "../components/MenuItem";
import AccountSwitcher from "../components/AccountSwitcher";

const MENU_GROUPS = [
  [{ key: "home", label: "Accueil", icon: "home" }],
  [
    { key: "language", label: "Langue", icon: "globe" },
    { key: "vehicle", label: "Type de v\u00E9hicule", icon: "bike" },
    { key: "schedule", label: "Emploi du temps", icon: "clock" },
    { key: "banking", label: "Gestion bancaire", icon: "card" },
  ],
  [
    { key: "help", label: "Aide", icon: "help" },
    { key: "profile", label: "Profil", icon: "user" },
    { key: "about", label: "\u00C0 propos de nous", icon: "info" },
    { key: "privacy", label: "Politique de confidentialit\u00E9", icon: "shield" },
    { key: "product", label: "Page du produit", icon: "package" },
  ],
  [{ key: "logout", label: "D\u00E9connexion", icon: "logout" }],
];

/** \u00C9cran 2 : menu lat\u00E9ral (drawer) / profil livreur. Toucher le profil ouvre le choix d'espace. */
export default function DrawerMenu({
  rider,
  activeKey = "home",
  onSelect,
  onClose,
  onToggleAvailability,
}) {
  const [switcher, setSwitcher] = useState(false);

  return (
    <View className="flex-1 bg-white">
      <Pressable onPress={() => setSwitcher(true)}>
        <RiderProfileBanner
          riderName={rider ? rider.name : "Nom du livreur"}
          riderCode={rider ? rider.code : "rider id"}
          available={!!(rider && rider.available)}
          onToggleAvailability={onToggleAvailability}
          onClose={onClose}
        />
      </Pressable>
      <Pressable onPress={() => setSwitcher(true)} style={s.switchRow}>
        <Text style={s.switchIcon}>\u21C4</Text>
        <Text style={s.switchTxt}>Changer d'espace</Text>
        <Text style={s.chev}>\u2304</Text>
      </Pressable>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
        {MENU_GROUPS.map((group, groupIndex) => (
          <View key={groupIndex} className={groupIndex > 0 ? "border-t border-line" : ""}>
            {group.map((item, itemIndex) => (
              <MenuItem
                key={item.key}
                icon={item.icon}
                label={item.label}
                active={item.key === activeKey}
                onPress={() => onSelect && onSelect(item.key)}
                showSeparator={itemIndex < group.length - 1}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      <AccountSwitcher
        visible={switcher}
        onClose={() => setSwitcher(false)}
        current="rider"
        name={rider ? rider.name : ""}
        onLogout={() => onSelect && onSelect("logout")}
      />
    </View>
  );
}

const s = StyleSheet.create({
  switchRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#f1f5f3", borderRadius: 12, marginHorizontal: 12, marginTop: 10, marginBottom: 4, paddingHorizontal: 14, paddingVertical: 12 },
  switchIcon: { fontSize: 18, color: "#0a7d4b", marginRight: 10, fontWeight: "800" },
  switchTxt: { flex: 1, fontSize: 15, fontWeight: "600", color: "#111" },
  chev: { fontSize: 18, color: "#444" },
});
