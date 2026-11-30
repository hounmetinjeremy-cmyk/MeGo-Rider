// Config Metro locale a l'app : evite de remonter au metro.config.js du site (nativewind).
const { getDefaultConfig } = require("expo/metro-config");
module.exports = getDefaultConfig(__dirname);
