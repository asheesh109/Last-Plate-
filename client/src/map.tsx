import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Item, Profile } from "../../shared/contracts";
export function DiscoveryMap({
  items,
  profile,
}: {
  items: Item[];
  profile: Profile;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [failed, fail] = useState(false);
  useEffect(() => {
    const map = L.map(ref.current!, { scrollWheelZoom: false }).setView(
      [profile.lat, profile.lng],
      12,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
      .on("tileerror", () => fail(true))
      .addTo(map);
    const bounds = L.latLngBounds([[profile.lat, profile.lng]]);
    L.circleMarker([profile.lat, profile.lng], {
      radius: 7,
      color: "#fff",
      fillColor: "#274c9a",
      fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip("Your organization");
    for (const [index, item] of items.entries()) {
      const [lng, lat] = item.location.coordinates;
      bounds.extend([lat, lng]);
      const link = document.createElement("a");
      link.textContent = item.title + " →";
      link.href = "/donations/" + item._id;
      L.marker([lat, lng], {
        title: item.title,
        alt: item.title,
        icon: L.divIcon({
          className: "pin",
          html: String(index + 1),
          iconSize: [32, 32],
        }),
      })
        .addTo(map)
        .bindPopup(link);
    }
    const fit = () => {
      map.invalidateSize({ pan: false });
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false });
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(ref.current!);
    return () => {
      resize.disconnect();
      map.remove();
    };
  }, [items, profile]);
  return (
    <div className="mapbox">
      <div
        className="map"
        aria-label="Approximate donation locations"
        ref={ref}
      />
      <small>
        {failed
          ? "Some map tiles could not load. Use the list for details."
          : "Approximate pickup points · Straight-line distances · Blue marks your base"}
      </small>
    </div>
  );
}
