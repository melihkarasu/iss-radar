/* Standalone Runtime Shim (iss-radar) — zero-backend, zero-login, localStorage-only via VibeRuntime */
window.__VIBE_STANDALONE__ = true;
window.__VIBE_APP_ID__ = "iss-radar";
if (typeof window.isLoggedIn !== 'function') window.isLoggedIn = function () { return false; };
if (typeof window.getCurrentUser !== 'function') window.getCurrentUser = function () { return null; };
if (typeof window.syncAppUserData !== 'function') window.syncAppUserData = async function () { return null; };
if (typeof window.saveAppUserData !== 'function') window.saveAppUserData = async function (aid, k, v) {
  return window.VibeRuntime ? window.VibeRuntime.storage.set(aid, k, v) : false;
};

function isIssStandalone() {
  if (typeof window !== 'undefined' && window.__VIBE_STANDALONE__ === true) return true;
  if (typeof window !== 'undefined' && window.VibeRuntime && window.VibeRuntime.isStandalone === true) return true;
  try {
    const h = (window.location && window.location.hostname) || '';
    const p = (window.location && window.location.protocol) || '';
    return p === 'file:' || h.endsWith('.github.io');
  } catch (_) { return false; }
}

let map = null;
        let issMarker = null;
        let issPath = [];
        let pathLine = null;
        let currentPos = [0, 0];
        let pollTimer = null;

        function initMap() {
          map = L.map('iss-map', {
            center: [20, 0],
            zoom: 2,
            minZoom: 1,
            maxZoom: 8
          });

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            subdomains: 'abc',
            maxZoom: 19
          }).addTo(map);

          // Özel ISS İkonu
          const issIcon = L.divIcon({
            html: '<div class="vibe-map-pin-26"><svg class="w-4 h-4 inline-block shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></div>',
            className: 'custom-iss-icon',
            iconSize: [26, 26]
          });

          issMarker = L.marker([0, 0], { icon: issIcon }).addTo(map);
          pathLine = L.polyline([], { color: '#fa520f', weight: 2, dashArray: '4, 4' }).addTo(map);
        }

        async function fetchIssPosition() {
          try {
            let data;
            if (isIssStandalone()) {
              const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
              if (!res.ok) throw new Error('ISS verisi alınamadı');
              const raw = await res.json();
              data = {
                success: true,
                name: 'International Space Station (ISS)',
                latitude: raw.latitude,
                longitude: raw.longitude,
                altitude: Math.round(raw.altitude * 10) / 10,
                velocity: Math.round(raw.velocity),
                visibility: raw.visibility,
                footprint: Math.round(raw.footprint),
                timestamp: raw.timestamp
              };
            } else {
              const res = await fetch('/api/iss/now');
              data = await res.json();
            }
            if (!data.success) throw new Error(data.error || 'Veri alınamadı');

            const lat = data.latitude;
            const lon = data.longitude;
            currentPos = [lat, lon];

            // İstatistikleri Güncelle
            document.getElementById('stat-lat').innerText = Math.abs(lat).toFixed(4) + '°';
            document.getElementById('stat-lat-dir').innerText = lat >= 0 ? 'Kuzey Yarımküre' : 'Güney Yarımküre';

            document.getElementById('stat-lon').innerText = Math.abs(lon).toFixed(4) + '°';
            document.getElementById('stat-lon-dir').innerText = lon >= 0 ? 'Doğu Boylamı' : 'Batı Boylamı';

            document.getElementById('stat-speed').innerText = Number(data.velocity).toLocaleString('tr-TR');
            document.getElementById('stat-alt').innerText = data.altitude + ' km';
            document.getElementById('stat-footprint').innerText = '~' + data.footprint + ' km';
            document.getElementById('lbl-visibility').innerText = data.visibility === 'daylight' ? 'Güneş Işığında' : 'Dünya Gölgesinde';

            // Harita Marker & Rota Güncelle
            if (issMarker) {
              issMarker.setLatLng([lat, lon]);
              issPath.push([lat, lon]);
              if (issPath.length > 30) issPath.shift();
              pathLine.setLatLngs(issPath);
            }

            document.getElementById('iss-last-update').innerText = '• ' + new Date().toLocaleTimeString('tr-TR');
          } catch(err) {
            document.getElementById('iss-status-text').innerText = 'Bağlantı Bekleniyor...';
          }
        }

        function centerOnIss() {
          if (map && currentPos[0] !== 0) {
            map.setView(currentPos, 4, { animate: true });
          }
        }

        document.addEventListener('DOMContentLoaded', () => {
          initMap();
          fetchIssPosition();
          pollTimer = setInterval(fetchIssPosition, 3000);
        });

        window.addEventListener('beforeunload', () => {
          if (pollTimer) clearInterval(pollTimer);
        });
