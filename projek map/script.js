// ==========================================
// INISIALISASI PETA
// ==========================================
var map = L.map('map').setView([-6.9932, 110.4203], 13);

var basemapOSM = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
});
var basemapDark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '© CartoDB'
});
basemapOSM.addTo(map);

// ==========================================
// FITUR PENCARIAN (SEARCH BAR) YANG DIPERBAIKI
// ==========================================
var geocoder = L.Control.geocoder({
    position: 'topright',
    placeholder: 'Cari alamat atau tempat...',
    errorMessage: 'Lokasi tidak ditemukan.',
    defaultMarkGeocode: false // Matikan pin biru bawaan yang tidak ada tombol rutenya
}).on('markgeocode', function(e) {
    var lat = e.geocode.center.lat;
    var lon = e.geocode.center.lng;
    var nama = e.geocode.name;

    // Geser peta ke lokasi yang dicari
    map.fitBounds(e.geocode.bbox);

    // Buat tombol rute khusus untuk hasil pencarian
    var tombolRute = `<br><br><button onclick="buatRute(${lat}, ${lon})" style="
        background: #1e293b; color: white; border: none; padding: 8px 12px; 
        border-radius: 6px; cursor: pointer; width: 100%; font-weight: bold;
        transition: 0.2s;
    " onmouseover="this.style.background='#334155'" onmouseout="this.style.background='#1e293b'">
    🗺️ Arahkan ke Sini
    </button>`;

    // Munculkan marker pencarian dengan tombol rute kita
    L.marker([lat, lon])
        .addTo(map)
        .bindPopup('<b>' + nama + '</b><br><small>📍 Hasil Pencarian</small>' + tombolRute)
        .openPopup();
}).addTo(map);

// ==========================================
// VARIABEL GLOBAL UNTUK ROUTING
// ==========================================
var controlRute = null; 

// ==========================================
// FUNGSI MENGHAPUS RUTE (CLEAR ROUTE)
// ==========================================
window.hapusRute = function() {
    if (controlRute !== null) {
        map.removeControl(controlRute); 
        controlRute = null;
    }
    document.getElementById('btn-hapus-rute').style.display = 'none';
};

// ==========================================
// CUSTOM ICON PER KATEGORI (pakai DivIcon)
// ==========================================
function buatIcon(emoji, warna) {
    return L.divIcon({
        html: `<div style="
            background:${warna}; border-radius: 50%;
            width: 32px; height: 32px;
            display: flex; align-items: center; justify-content: center;
            font-size: 17px; border: 2px solid white;
            box-shadow: 0 2px 6px rgba(0,0,0,0.4);
        ">${emoji}</div>`,
        className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16]
    });
}

var ikonRS     = buatIcon('🏥', '#e74c3c');
var ikonSPBU   = buatIcon('⛽', '#e67e22');
var ikonMasjid = buatIcon('🕌', '#8e44ad');
var ikonUniv   = buatIcon('🎓', '#2980b9');
var ikonMall   = buatIcon('🏬', '#27ae60');

var rsGroup     = L.markerClusterGroup();
var spbuGroup   = L.markerClusterGroup();
var masjidGroup = L.markerClusterGroup();
var univGroup   = L.markerClusterGroup();
var mallGroup   = L.markerClusterGroup();

// ==========================================
// LOADING INDICATOR
// ==========================================
var loadingDiv = document.createElement('div');
loadingDiv.id = 'loading-indicator';
loadingDiv.innerHTML = '⏳ Memuat data peta...';
loadingDiv.style.cssText = `
    position: fixed; top: 70px; left: 50%; transform: translateX(-50%);
    background: rgba(30,41,59,0.92); color: white; padding: 10px 22px;
    border-radius: 20px; font-size: 14px; z-index: 9999; 
    box-shadow: 0 3px 10px rgba(0,0,0,0.3); display: flex; align-items: center; gap: 8px;
`;
document.body.appendChild(loadingDiv);

// ==========================================
// FUNGSI MEMBUAT RUTE (ROUTING)
// ==========================================
window.buatRute = function(destLat, destLng) {
    map.closePopup();
    loadingDiv.innerHTML = '🛰️ Mencari lokasi Anda...';
    loadingDiv.style.display = 'flex';
    map.locate({setView: true, maxZoom: 15});

    map.once('locationfound', function(e) {
        loadingDiv.style.display = 'none';

        if (controlRute !== null) {
            map.removeControl(controlRute);
        }

        controlRute = L.Routing.control({
            waypoints: [
                L.latLng(e.latlng.lat, e.latlng.lng), 
                L.latLng(destLat, destLng)
            ],
            // Perbaikan: Hapus kode language: 'id' karena menyebabkan crash
            routeWhileDragging: false,
            lineOptions: {
                styles: [{color: '#3b82f6', opacity: 0.8, weight: 6}]
            },
            createMarker: function(i, waypoint, n) {
                if (i === 0) {
                    return L.marker(waypoint.latLng, {
                        icon: L.divIcon({html: '<div style="font-size:24px;">🧍‍♂️</div>', className: '', iconSize: [24,24]})
                    }).bindPopup("<b>Lokasi Anda</b>");
                } else {
                    return null;
                }
            }
        }).addTo(map);

        document.getElementById('btn-hapus-rute').style.display = 'block';
    });

    map.once('locationerror', function(e) {
        loadingDiv.style.display = 'none';
        alert("❌ Tidak dapat menemukan lokasi Anda. Pastikan GPS menyala dan berikan izin lokasi.");
    });
};

// ==========================================
// FETCH DATA DARI OVERPASS API
// ==========================================
var BBOX = '-7.0934,110.2950,-6.8709,110.5080';

async function fetchOverpass(query) {
    var url = 'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query);
    var res = await fetch(url);
    var data = await res.json();
    return data.elements;
}

function tambahMarker(elements, group, ikon, kategori) {
    elements.forEach(function(el) {
        var lat = el.lat || (el.center && el.center.lat);
        var lon = el.lon || (el.center && el.center.lon);
        if (!lat || !lon) return;
        
        var nama = (el.tags && el.tags.name) ? el.tags.name : '(Tanpa Nama)';
        var alamat = (el.tags && el.tags['addr:street']) ? '<br>📍 ' + el.tags['addr:street'] : '';
        
        var tombolRute = `<br><br><button onclick="buatRute(${lat}, ${lon})" style="
            background: #1e293b; color: white; border: none; padding: 8px 12px; 
            border-radius: 6px; cursor: pointer; width: 100%; font-weight: bold;
            transition: 0.2s;
        " onmouseover="this.style.background='#334155'" onmouseout="this.style.background='#1e293b'">
        🗺️ Arahkan ke Sini
        </button>`;

        L.marker([lat, lon], { icon: ikon })
            .bindPopup('<b>' + nama + '</b><br><small>' + kategori + '</small>' + alamat + tombolRute)
            .addTo(group);
    });
}

// ==========================================
// LOAD SEMUA LAYER SECARA PARALEL
// ==========================================
async function muatSemuaData() {
    var queries = {
        rs: `[out:json][timeout:30];(node["amenity"="hospital"](${BBOX});way["amenity"="hospital"](${BBOX}););out center;`,
        spbu: `[out:json][timeout:30];(node["amenity"="fuel"](${BBOX});way["amenity"="fuel"](${BBOX}););out center;`,
        masjid: `[out:json][timeout:30];(node["amenity"="place_of_worship"]["religion"="muslim"](${BBOX});way["amenity"="place_of_worship"]["religion"="muslim"](${BBOX}););out center;`,
        univ: `[out:json][timeout:30];(node["amenity"="university"](${BBOX});way["amenity"="university"](${BBOX});node["amenity"="college"](${BBOX});way["amenity"="college"](${BBOX}););out center;`,
        mall: `[out:json][timeout:30];(node["shop"="mall"](${BBOX});way["shop"="mall"](${BBOX});node["shop"="department_store"](${BBOX});way["shop"="department_store"](${BBOX}););out center;`
    };

    try {
        var [dataRS, dataSPBU, dataMasjid, dataUniv, dataMall] = await Promise.all([
            fetchOverpass(queries.rs), fetchOverpass(queries.spbu), fetchOverpass(queries.masjid),
            fetchOverpass(queries.univ), fetchOverpass(queries.mall)
        ]);

        tambahMarker(dataRS, rsGroup, ikonRS, 'Rumah Sakit');
        tambahMarker(dataSPBU, spbuGroup, ikonSPBU, 'SPBU / Pom Bensin');
        tambahMarker(dataMasjid, masjidGroup, ikonMasjid, 'Masjid');
        tambahMarker(dataUniv, univGroup, ikonUniv, 'Universitas / Perguruan Tinggi');
        tambahMarker(dataMall, mallGroup, ikonMall, 'Pusat Perbelanjaan');

        rsGroup.addTo(map); spbuGroup.addTo(map); masjidGroup.addTo(map);
        univGroup.addTo(map); mallGroup.addTo(map);

        loadingDiv.innerHTML = '✅ Data berhasil dimuat!';
        setTimeout(function() { loadingDiv.style.display = 'none'; }, 2000);
    } catch (err) {
        loadingDiv.innerHTML = '❌ Gagal memuat data. Cek koneksi internet.';
        console.error('Overpass API Error:', err);
    }
}

muatSemuaData();

// ==========================================
// LAYER CONTROL 
// ==========================================
var baseMaps = {
    "🔘 Peta Standar (OSM)": basemapOSM,
    "⚫ Peta Gelap (Modern)": basemapDark
};
var overlayMaps = {
    "🏥 Rumah Sakit": rsGroup,
    "⛽ Pom Bensin": spbuGroup,
    "🕌 Masjid": masjidGroup,
    "🎓 Universitas": univGroup,
    "🏬 Pusat Perbelanjaan": mallGroup
};

L.control.layers(baseMaps, overlayMaps, { position: 'topleft', collapsed: true }).addTo(map);

// ==========================================
// LOCATE CONTROL (Kompas)
// ==========================================
if (L.control.locate) {
    L.control.locate({
        position: 'topleft', strings: { title: "Tunjukkan Lokasi Saya!" },
        locateOptions: { maxZoom: 16, enableHighAccuracy: true }
    }).addTo(map);
}