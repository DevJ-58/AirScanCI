// Carte des quartiers : chaque commune est colorée tout entière selon l'air mesuré, comme une carte d'intensité de séisme.
import L from "leaflet";
import { GeoJSON, MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router-dom";
import { BadgeCategorie } from "./composants";
import { CATEGORIES, couleurIndice, court } from "./theme";
import ZONES from "./zones.json";

const icone = (couleur) => L.divIcon({
  className: "repere-air",
  html: `<span style="--c:${couleur}"><i></i><i></i><b></b></span>`,
  iconSize: [56, 56], iconAnchor: [28, 28],
});

/** Étiquette posée au cœur de la zone : nom du quartier + niveau, sans point de position. */
const etiquette = (nom, libelle, couleur) => L.divIcon({
  className: "zone-etiquette",
  html: `<span style="--c:${couleur}"><b>${nom}</b><i>${libelle ?? ""}</i></span>`,
  iconSize: [0, 0],
});

/** Toute l'étendue des zones, pour cadrer la carte. */
const BORNES_ZONES = (() => {
  const pts = Object.values(ZONES).flatMap((z) => z.coordinates.flat(2)).map(([lon, lat]) => [lat, lon]);
  return pts.length ? pts : null;
})();

/** Une commune entière colorée selon l'air mesuré, comme une carte d'intensité de séisme. */
function Zone({ s }) {
  const zone = ZONES[s.commune];
  const c = s.derniere_mesure?.categorie?.code;
  const couleur = couleurIndice(s.derniere_mesure?.indice);
  const popup = (
    <Popup>
      <div className="popup">
        <b>{s.nom}</b>
        <BadgeCategorie code={c} taille="sm" />
        <span>{CATEGORIES[c]?.resume}</span>
        <Link to={`/station/${s.id}`}>Que faire ? →</Link>
      </div>
    </Popup>
  );
  if (!zone) {
    return <Marker position={[s.latitude, s.longitude]} icon={icone(couleur)}>{popup}</Marker>;
  }
  return (
    <>
      <GeoJSON key={`${s.id}-${couleur}`} data={zone}
        style={{ color: couleur, weight: 2.5, opacity: 1, fillColor: couleur, fillOpacity: 0.42, className: "zone-air", lineJoin: "round" }}
        eventHandlers={{
          mouseover: (e) => e.target.setStyle({ fillOpacity: 0.62, weight: 3.5 }),
          mouseout: (e) => e.target.setStyle({ fillOpacity: 0.42, weight: 2.5 }),
        }}>
        {popup}
      </GeoJSON>
      <Marker position={[s.latitude, s.longitude]} icon={etiquette(court(s.nom), CATEGORIES[c]?.libelle, couleur)} interactive={false} />
    </>
  );
}

/** Carte complète : fond gris, zones colorées, étiquettes en verre. */
export function CarteZones({ stations, className = "carte" }) {
  const avecPosition = (stations || []).filter((s) => s.latitude);
  return (
    <MapContainer bounds={BORNES_ZONES || avecPosition.map((s) => [s.latitude, s.longitude])} boundsOptions={{ padding: [24, 24] }}
      scrollWheelZoom={false} className={className}>
      <TileLayer attribution="&copy; OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {avecPosition.map((s) => <Zone key={s.id} s={s} />)}
    </MapContainer>
  );
}
