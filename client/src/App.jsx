import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, History, MapPin, Loader2 } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import './index.css';

import L from 'leaflet';
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const defaultCenter = [17.3850, 78.4867];

// ── 100+ Hyderabad places for instant local autocomplete ─────────────────────
const HYD_PLACES = [
  'Ameerpet', 'Abids', 'Attapur', 'AS Rao Nagar', 'Alwal', 'Amberpet',
  'Banjara Hills', 'Begumpet', 'BHEL', 'Boduppal', 'Balanagar', 'Bowenpally', 'Bachupally',
  'Chandrayangutta', 'Chanda Nagar', 'Charminar', 'Chikkadpally',
  'Dilsukhnagar', 'Dundigal', 'ECIL', 'Film Nagar', 'Gachibowli', 'Golconda',
  'Habsiguda', 'Hafeezpet', 'Himayatnagar', 'HMT Colony', 'Hi-Tech City', 'Hyderabad Central',
  'Ibrahimpatnam', 'Jubilee Hills', 'Jeedimetla', 'Khairatabad',
  'Kondapur', 'Kukatpally', 'KPHB Metro', 'KPHB Colony', 'Kompally', 'LB Nagar',
  'Lakdikapul', 'Langar Houz', 'Madhapur', 'Manikonda', 'Miyapur', 'Malkajgiri',
  'Mehdipatnam', 'Moosapet', 'Malakpet', 'Moosarambagh', 'Nacharam', 'Nampally',
  'Narsingi', 'Nallagandla', 'Nagole', 'Old City', 'Paradise', 'Patancheru', 'Panjagutta',
  'Quthbullapur', 'Ramanthapur', 'RC Puram', 'Saidabad', 'Safilguda',
  'Secunderabad', 'Shamshabad', 'Shaikpet', 'SR Nagar', 'Suchitra',
  'Tarnaka', 'Tolichowki', 'Trimulgherry', 'Tellapur', 'Uppal', 'Vanasthalipuram',
  'West Marredpally', 'Yapral', 'Yousufguda', 'Azamabad', 'Koti', 'Sultan Bazar',
  'Hyderguda', 'Masab Tank', 'Goshamahal', 'Asifnagar', 'Falaknuma', 'Santoshnagar',
  'Rajendra Nagar', 'Raidurg', 'Financial District', 'Nanakramguda', 'Kokapet',
  'Tank Bund', 'Hussain Sagar', 'Birla Mandir', '55 Gunj', 'Hashmat Gunj',
  'Hafizpet', 'Pragathi Nagar', 'Nizampet', 'Mallampet', 'Peerzadiguda',
  'Mettuguda', 'Lalaguda', 'Chilkalguda', 'Marredpally', 'Neredmet',
  'Kapra', 'Cherlapally', 'Boudhanagar', 'Dammaiguda', 'Almasguda',
];

function filterPlaces(q) {
  if (!q || q.length < 1) return [];
  const lq = q.toLowerCase();
  return HYD_PLACES
    .filter(p => p.toLowerCase().startsWith(lq))
    .concat(HYD_PLACES.filter(p => !p.toLowerCase().startsWith(lq) && p.toLowerCase().includes(lq)))
    .slice(0, 6)
    .map(p => ({ name: p, full: `${p}, Hyderabad, Telangana` }));
}

const VEHICLE_EMOJI = { bike: '🏍️', auto: '🛺', scooty: '🛵', premier: '🚙', default: '🚗' };
function vehicleEmoji(mode) {
  const m = mode.toLowerCase();
  for (const [k, v] of Object.entries(VEHICLE_EMOJI)) if (m.includes(k)) return v;
  return VEHICLE_EMOJI.default;
}

// ── Map auto-fit ──────────────────────────────────────────────────────────────
function MapUpdater({ markers }) {
  const map = useMap();
  useEffect(() => {
    if (markers.length >= 2) {
      map.fitBounds(L.latLngBounds(markers.map(m => m.position)), { padding: [30, 30] });
    }
  }, [markers, map]);
  return null;
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
const SkeletonCard = () => (
  <div className="animate-pulse flex items-center gap-4 bg-white border border-gray-100 rounded-2xl p-4 mb-3">
    <div className="w-14 h-14 rounded-xl bg-gray-200 shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="h-3 bg-gray-200 rounded w-1/4" />
      <div className="h-3.5 bg-gray-200 rounded w-1/3" />
      <div className="h-2.5 bg-gray-100 rounded w-2/5" />
    </div>
    <div className="h-5 w-16 bg-gray-200 rounded" />
  </div>
);

// ── Suggestions dropdown ──────────────────────────────────────────────────────
const SuggestionList = ({ items, onPick }) => !items.length ? null : (
  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-2xl z-[999] overflow-hidden">
    {items.map((s, i) => (
      <button key={i} onMouseDown={() => onPick(s.name)}
        className="flex items-start gap-3 w-full px-4 py-3 hover:bg-gray-50 text-left border-b last:border-0 border-gray-100">
        <MapPin size={13} className="text-gray-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-semibold text-black">{s.name}</div>
          <div className="text-[11px] text-gray-400 truncate max-w-[220px]">{s.full}</div>
        </div>
      </button>
    ))}
  </div>
);

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [src, setSrc] = useState('');
  const [dest, setDest] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [markers, setMarkers] = useState([]);
  const [polyline, setPolyline] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [srcSug, setSrcSug] = useState([]);
  const [dstSug, setDstSug] = useState([]);
  const [focused, setFocused] = useState(null); // 'src' | 'dst'
  const nomTimer = useRef(null);

  useEffect(() => {
    fetch('http://localhost:5000/api/history').then(r => r.json()).then(setHistory).catch(() => { });
  }, []);

  const handleType = useCallback((val, setSug) => {
    const local = filterPlaces(val);
    setSug(local);
    clearTimeout(nomTimer.current);
    if (val.length >= 2 && local.length < 4) {
      nomTimer.current = setTimeout(async () => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(val + ', Hyderabad, India')}&format=json&limit=5&countrycodes=in`,
            { headers: { 'User-Agent': 'Compario-App/1.0' } }
          );
          const data = await r.json();
          if (data.length) setSug(data.map(d => ({ name: d.name || d.display_name.split(',')[0], full: d.display_name })));
        } catch { }
      }, 500);
    }
  }, []);

  const handleSearch = async () => {
    if (!src || !dest) return;
    setLoading(true); setResults(null); setSrcSug([]); setDstSug([]);
    try {
      const res = await fetch('http://localhost:5000/api/search', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: src, destination: dest }),
      });
      const data = await res.json();
      setResults(data.estimates);
      setRouteInfo({ dist: data.distance_km, dur: data.duration_min });
      if (data.start_location && data.end_location) {
        setMarkers([
          { position: [data.start_location.lat, data.start_location.lng], label: src },
          { position: [data.end_location.lat, data.end_location.lng], label: dest },
        ]);
      }
      // Set polyline from real OSRM road geometry
      if (data.route_geometry && data.route_geometry.length > 1) {
        console.log('Route geometry received:', data.route_geometry.length, 'points');
        setPolyline(data.route_geometry);
      }
      fetch('http://localhost:5000/api/history').then(r => r.json()).then(setHistory).catch(() => { });
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const hasResults = results !== null || loading;

  return (
    <div className="flex h-screen w-full bg-gray-100 font-sans overflow-hidden gap-3 p-3">

      {/* ─── LEFT: Search Panel ─── */}
      <div className={`flex flex-col h-full bg-white rounded-2xl shadow-md z-20 relative shrink-0 transition-all duration-500 ${hasResults ? 'w-[260px]' : 'w-[420px]'}`}>

        <div className="px-6 pt-6 pb-2">
          <h1 className="text-2xl font-bold text-black tracking-tight">Compario</h1>
          <p className="text-xs text-gray-400 mt-0.5">Hyderabad Ride Prices</p>
        </div>

        <div className="px-5 py-4 space-y-2">

          {/* Source input */}
          <div className="relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-black rounded-full z-10 pointer-events-none" />
            <div className="absolute left-[17px] top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white rounded-full z-20 pointer-events-none" />
            <input type="text" placeholder="Pickup location" value={src}
              onChange={e => { setSrc(e.target.value); handleType(e.target.value, setSrcSug); }}
              onFocus={() => setFocused('src')}
              onBlur={() => setTimeout(() => { setFocused(null); setSrcSug([]); }, 200)}
              className="w-full bg-gray-100 hover:bg-gray-200 focus:bg-white border-0 rounded-xl py-3.5 pl-10 pr-4 text-black placeholder-gray-500 text-sm font-medium outline-none ring-2 ring-transparent focus:ring-black transition-all"
            />
            {focused === 'src' && <SuggestionList items={srcSug} onPick={v => { setSrc(v); setSrcSug([]); }} />}
          </div>

          <div className="ml-[14px] h-3 w-0.5 bg-gray-300" />

          {/* Destination input */}
          <div className="relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-black z-10 pointer-events-none" />
            <input type="text" placeholder="Dropoff location" value={dest}
              onChange={e => { setDest(e.target.value); handleType(e.target.value, setDstSug); }}
              onFocus={() => setFocused('dst')}
              onBlur={() => setTimeout(() => { setFocused(null); setDstSug([]); }, 200)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              className="w-full bg-gray-100 hover:bg-gray-200 focus:bg-white border-0 rounded-xl py-3.5 pl-10 pr-4 text-black placeholder-gray-500 text-sm font-medium outline-none ring-2 ring-transparent focus:ring-black transition-all"
            />
            {focused === 'dst' && <SuggestionList items={dstSug} onPick={v => { setDest(v); setDstSug([]); }} />}
          </div>

          <button onClick={handleSearch} disabled={loading}
            className="w-full bg-black hover:bg-gray-800 text-white py-3.5 rounded-xl font-bold text-sm shadow flex items-center justify-center gap-2 mt-2 transition-all active:scale-[0.98] disabled:opacity-60">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'See prices'}
          </button>
        </div>

        {/* Route info */}
        {results && routeInfo && (
          <div className="mx-5 mb-3 px-4 py-3 bg-gray-50 rounded-xl border border-gray-100 text-xs text-gray-600 flex gap-3">
            <span className="font-bold text-black">{routeInfo.dist} km</span>
            <span className="text-gray-300">|</span>
            <span>{routeInfo.dur} min</span>
          </div>
        )}

        {/* History */}
        {!hasResults && history.length > 0 && (
          <div className="flex-1 overflow-y-auto px-5 pb-4">
            <div className="flex items-center gap-1.5 mb-3 text-gray-400">
              <History size={12} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Recent</span>
            </div>
            {history.map(r => (
              <button key={r._id} onClick={() => { setSrc(r.source.address); setDest(r.destination.address); }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-gray-50 mb-1 transition-all">
                <div className="text-sm font-semibold text-gray-800 truncate">{r.destination.address}</div>
                <div className="text-xs text-gray-400 truncate mt-0.5">{r.source.address}</div>
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto px-5 py-3 border-t border-gray-100 text-center">
          <p className="text-[9px] text-gray-400">© 2026 Compario · Hyderabad</p>
        </div>
      </div>

      {/* ─── CENTER: Fare Cards ─── */}
      <AnimatePresence>
        {hasResults && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="flex-1 h-full overflow-y-auto bg-white rounded-2xl shadow-md z-10 min-w-0"
          >
            <div className="p-6">
              <h2 className="text-xl font-bold text-black mb-1">Choose a ride</h2>
              <p className="text-xs text-gray-500 mb-5">Compare prices across providers</p>

              {loading
                ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
                : results.map((provider, pi) => (
                  <div key={pi} className="mb-6">
                    {/* Provider heading */}
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-base font-black text-black uppercase tracking-wide">{provider.provider}</span>
                      <div className="flex-1 h-px bg-gray-100" />
                    </div>

                    {/* Ride options for this provider */}
                    {provider.options.map((option, oi) => (
                      <motion.div key={oi}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: (pi * 4 + oi) * 0.04 }}
                        onClick={() => window.open(option.deep_link, '_blank')}
                        className="flex items-center gap-4 bg-white border border-gray-100 rounded-2xl p-4 mb-3 cursor-pointer hover:border-gray-300 hover:shadow-lg group transition-all"
                      >
                        <div className="w-14 h-14 rounded-2xl bg-gray-50 group-hover:bg-gray-100 flex items-center justify-center shrink-0 text-4xl transition-colors">
                          {vehicleEmoji(option.mode)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-black text-base">{option.mode}</div>
                          <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500">
                            <Clock size={11} className="text-gray-400" />
                            <span>{option.time} mins</span>
                            {option.surge > 1.05 && (
                              <span className="ml-1 text-orange-500 font-bold">{option.surge}x</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-lg font-bold text-black">₹{option.price}</div>
                          <div className="text-xs text-gray-400 group-hover:text-black transition-colors">Book →</div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ))
              }
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── RIGHT: Map Panel ─── */}
      <div className="h-full min-w-0 bg-white rounded-2xl shadow-md overflow-hidden" style={{ width: '35%' }}>
        <MapContainer
          center={defaultCenter}
          zoom={12}
          style={{ width: '100%', height: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />

          {/* ── Dark black route polyline ── */}
          {polyline && polyline.length > 1 && (
            <Polyline
              positions={polyline}
              pathOptions={{
                color: '#000000',
                weight: 6,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          )}

          {markers.map((m, i) => (
            <Marker key={i} position={m.position}>
              <Popup><strong>{m.label}</strong></Popup>
            </Marker>
          ))}

          <MapUpdater markers={markers} />
        </MapContainer>
      </div>

    </div>
  );
}
