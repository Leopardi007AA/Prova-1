// Last Day. Device data: endoflife.date API v1; service data: data.js.
// This file implements the B (functions) role and preserves the shared file contract.
const $ = id => document.getElementById(id);
const PRODUCTS = {
  iphone: "iPhone", ipad: "iPad", pixel: "Google Pixel", "samsung-mobile": "Samsung Galaxy",
  windows: "Windows", macos: "macOS", android: "Android", ios: "iOS"
};
const productCache = new Map();
let lang = "en";
let current = null;
let shelf = [];
let requestVersion = 0;

try {
  const savedLang = localStorage.getItem("lang");
  lang = savedLang === "it" || savedLang === "en"
    ? savedLang
    : (navigator.language && navigator.language.toLowerCase().startsWith("it") ? "it" : "en");
} catch (e) {
  lang = navigator.language && navigator.language.toLowerCase().startsWith("it") ? "it" : "en";
}

function t(key) {
  const translations = window.I18N || {};
  return (translations[lang] && translations[lang][key]) ||
    (translations.en && translations.en[key]) || key;
}
