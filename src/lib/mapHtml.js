// Construit le HTML Leaflet affiché dans l'iframe (web) ou la WebView (mobile).
// Les mises à jour arrivent ensuite par postMessage { type: 'mego:update', data }.
// Style clair type Google Maps / inDrive : tuiles CARTO Voyager (gratuites, sans clé API).
// data.pickup peut contenir { lat, lng, label } : label = bulle « Point de prise en charge ».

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
html,body,#map{height:100%;margin:0;padding:0;background:#f2efe9;font-family:-apple-system,Roboto,Arial,sans-serif}
.leaflet-container{background:#f2efe9}
.pin{width:34px;height:58px;position:relative}
.pin .box{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.pin .stem{width:2px;height:12px;margin:0 auto}
.pin .base{width:8px;height:8px;border-radius:50%;margin:-1px auto 0;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35);box-sizing:content-box}
.rider{width:44px;height:44px;position:relative}
.rider .pulse{position:absolute;top:0;left:0;right:0;bottom:0;border-radius:50%;background:rgba(26,115,232,.28);animation:pulse 1.8s ease-out infinite}
.rider .body{position:absolute;top:6px;left:6px;right:6px;bottom:6px;border-radius:50%;background:#fff;border:3px solid #1a73e8;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 6px rgba(0,0,0,.3)}
@keyframes pulse{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.7);opacity:0}}
.bulle{background:#fff;border:0;border-radius:12px;padding:8px 14px;font-size:13px;line-height:1.3;color:#111;box-shadow:0 2px 10px rgba(0,0,0,.22)}
.bulle:before{display:none}
#recenter{position:absolute;right:12px;bottom:18px;z-index:1000;width:46px;height:46px;border-radius:50%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;font-size:22px;color:#111}
.leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,.7)}
</style>
</head>
<body>
<div id="map"></div>
<div id="recenter">&#9678;</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var DATA = ${initial};
var map = L.map('map', { zoomControl: false, attributionControl: false });
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
  subdomains: 'abcd',
  maxZoom: 20
}).addTo(map);
L.control.attribution({ prefix: false, position: 'bottomleft' })
  .addAttribution('&copy; OpenStreetMap &copy; CARTO').addTo(map);

var layer = L.layerGroup().addTo(map);
var riderMarker = null;
var userMoved = false;

function pin(bg, glyph) {
  return L.divIcon({
    className: '',
    iconSize: [34, 58],
    iconAnchor: [17, 56],
    html: '<div class="pin"><div class="box" style="background:' + bg + '">' + glyph +
      '</div><div class="stem" style="background:' + bg + '"></div><div class="base" style="background:' + bg + '"></div></div>'
  });
}

var riderIcon = L.divIcon({
  className: '',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  html: '<div class="rider"><div class="pulse"></div><div class="body">&#127949;&#65039;</div></div>'
});

function render() {
  layer.clearLayers();
  var pts = [];

  if (DATA.route && DATA.route.length) {
    var ll = DATA.route.map(function (p) { return [p.lat, p.lng]; });
    L.polyline(ll, { color: '#ffffff', weight: 10, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(layer);
    L.polyline(ll, { color: '#1a73e8', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(layer);
    ll.forEach(function (p) { pts.push(p); });
  }
  if (DATA.pickup) {
    var m = L.marker([DATA.pickup.lat, DATA.pickup.lng], { icon: pin('#111111', '&#128100;') }).addTo(layer);
    if (DATA.pickup.label) {
      m.bindTooltip(DATA.pickup.label, { permanent: true, direction: 'top', offset: [0, -58], className: 'bulle' });
    }
    pts.push([DATA.pickup.lat, DATA.pickup.lng]);
  }
  if (DATA.delivery) {
    L.marker([DATA.delivery.lat, DATA.delivery.lng], { icon: pin('#e53935', '&#128230;') }).addTo(layer);
    pts.push([DATA.delivery.lat, DATA.delivery.lng]);
  }
  if (DATA.rider) {
    var rp = [DATA.rider.lat, DATA.rider.lng];
    if (!riderMarker) { riderMarker = L.marker(rp, { icon: riderIcon, zIndexOffset: 1000 }).addTo(map); }
    else { riderMarker.setLatLng(rp); }
    pts.push(rp);
  } else if (riderMarker) {
    map.removeLayer(riderMarker);
    riderMarker = null;
  }

  if (pts.length && !userMoved) {
    map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 17, animate: false });
  } else if (!pts.length && !map._loaded) {
    map.setView([6.3654, 2.4183], 13);
  }
}

var c = map.getContainer();
c.addEventListener('touchstart', function () { userMoved = true; });
c.addEventListener('mousedown', function () { userMoved = true; });
document.getElementById('recenter').addEventListener('click', function () {
  userMoved = false;
  render();
});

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
