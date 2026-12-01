// Construit le HTML Leaflet affiche dans l'iframe (web) ou la WebView (mobile).
// Les mises a jour arrivent ensuite par postMessage { type: 'mego:update', data }.
// Icones : 🏪 boutique, 🏠 client, 🏍️ livreur (anime), avec une etiquette pour bien les distinguer.

export function buildMapHtml({ rider = null, pickup = null, delivery = null, route = null } = {}) {
  const initial = JSON.stringify({
    rider,
    pickup,
    delivery,
    route: (route && route.coordinates) || [],
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
html,body,#map{height:100%;margin:0;padding:0;background:#e5e7eb}
.pin{display:flex;flex-direction:column;align-items:center;width:84px}
.bubble{position:relative;width:46px;height:46px;border-radius:50%;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-size:25px;line-height:1}
.tag{margin-top:4px;padding:2px 9px;border-radius:11px;background:#fff;color:#111827;font:700 12px sans-serif;box-shadow:0 1px 5px rgba(0,0,0,.3);white-space:nowrap}
.rider .bubble{width:54px;height:54px;font-size:30px}
.rider .bubble:after{content:"";position:absolute;left:-9px;top:-9px;right:-9px;bottom:-9px;border-radius:50%;border:3px solid rgba(37,99,235,.45);animation:pulse 1.6s ease-out infinite}
@keyframes pulse{0%{transform:scale(.7);opacity:1}100%{transform:scale(1.35);opacity:0}}
#fit{position:absolute;right:12px;bottom:200px;z-index:1000;width:44px;height:44px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:22px}
</style>
</head>
<body>
<div id="map"></div>
<div id="fit">\uD83C\uDFAF</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var DATA = ${initial};
var map = L.map('map', { zoomControl: false, attributionControl: false });
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

var interacted = false;
function touched() { interacted = true; }
map.getContainer().addEventListener('touchstart', touched, { passive: true });
map.getContainer().addEventListener('mousedown', touched);

function pin(cls, emoji, color, label, anchorY) {
  return L.divIcon({
    className: '',
    html: '<div class="pin ' + cls + '"><div class="bubble" style="background:' + color + '">' + emoji + '</div><div class="tag">' + label + '</div></div>',
    iconSize: [84, 84],
    iconAnchor: [42, anchorY]
  });
}

function clearDynamic() {
  map.eachLayer(function (layer) {
    if (layer instanceof L.Marker || layer instanceof L.Polyline) map.removeLayer(layer);
  });
}

var pts = [];
function fit() {
  if (pts.length > 1) {
    map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 130], paddingBottomRight: [40, 180], maxZoom: 17 });
  } else if (pts.length === 1) {
    map.setView(pts[0], 16);
  } else {
    map.setView([6.3654, 2.4183], 13);
  }
}

function render() {
  clearDynamic();
  pts = [];
  if (DATA.route && DATA.route.length) {
    var line = DATA.route.map(function (p) { return [p.lat, p.lng]; });
    L.polyline(line, { color: '#ffffff', weight: 11, opacity: 0.95 }).addTo(map);
    L.polyline(line, { color: '#2563eb', weight: 6, opacity: 0.95 }).addTo(map);
  }
  if (DATA.pickup) {
    L.marker([DATA.pickup.lat, DATA.pickup.lng], { icon: pin('shop', '\uD83C\uDFEA', '#16a34a', 'Boutique', 27) }).addTo(map);
    pts.push([DATA.pickup.lat, DATA.pickup.lng]);
  }
  if (DATA.delivery) {
    L.marker([DATA.delivery.lat, DATA.delivery.lng], { icon: pin('home', '\uD83C\uDFE0', '#ef4444', 'Client', 27) }).addTo(map);
    pts.push([DATA.delivery.lat, DATA.delivery.lng]);
  }
  if (DATA.rider) {
    L.marker([DATA.rider.lat, DATA.rider.lng], { icon: pin('rider', '\uD83C\uDFCD\uFE0F', '#2563eb', 'Livreur', 30), zIndexOffset: 1000 }).addTo(map);
    pts.push([DATA.rider.lat, DATA.rider.lng]);
  }
  if (!interacted) fit();
}

document.getElementById('fit').addEventListener('click', function () { interacted = false; fit(); });

render();

window.addEventListener('message', function (e) {
  try {
    var msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
    if (!msg || msg.type !== 'mego:update') return;
    DATA = Object.assign({}, DATA, msg.data || {});
    render();
  } catch (err) {}
});
</script>
</body>
</html>`;
}
