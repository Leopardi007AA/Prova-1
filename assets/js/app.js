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
