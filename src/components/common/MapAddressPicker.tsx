import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MapPin, Search, Navigation, Loader2, CheckCircle2, Layers } from 'lucide-react';
import { env } from '@/utils/env';

export interface SelectedLocation {
  address: string;
  city: string;
  lat: number;
  lng: number;
}

export interface NearbyCommunityInfo {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
}

export interface PlaceResultItem {
  placeId?: string;
  name: string;
  secondary?: string;
  lat?: number;
  lng?: number;
  formattedAddress?: string;
}

interface MapAddressPickerProps {
  value?: SelectedLocation | null;
  onChange: (location: SelectedLocation) => void;
  existingCommunities?: NearbyCommunityInfo[];
}

// Default center: Knowledge Corridor / Gandhinagar
const DEFAULT_CENTER: [number, number] = [23.1557, 72.6669];
export const COMMUNITY_PROXIMITY_RADIUS_METERS = 15;

// Popular student campus hubs for instant 1-tap navigation
const CAMPUS_SHORTCUTS = [
  { label: 'Hiramani / Nirma (SG Hwy)', coords: [23.1294, 72.5385] as [number, number] },
  { label: 'PDEU / Raysan', coords: [23.1557, 72.6669] as [number, number] },
  { label: 'Infocity / Gandhinagar', coords: [23.1952, 72.6289] as [number, number] },
  { label: 'Vaishnodevi Circle', coords: [23.134, 72.545] as [number, number] },
  { label: 'GIFT City', coords: [23.1593, 72.6842] as [number, number] },
];

type MapStyle = 'streets' | 'satellite';

/**
 * Dedicated Google Maps Tile Canvas rendered strictly when Dialog is mounted.
 * Uses Google Street & Satellite layers for authentic landmarks across India.
 */
interface GoogleMapCanvasProps {
  center: [number, number];
  onPositionChange: (lat: number, lng: number) => void;
  existingCommunities: NearbyCommunityInfo[];
  mapStyle: MapStyle;
  onToggleStyle: () => void;
}

const GoogleMapCanvas: React.FC<GoogleMapCanvasProps> = ({
  center,
  onPositionChange,
  existingCommunities,
  mapStyle,
  onToggleStyle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinRef = useRef<SVGSVGElement>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Initialize map when DOM element mounts
  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center,
      zoom: 16,
      zoomControl: true,
      fadeAnimation: true,
    });

    // Google Maps Tile Layer: 'lyrs=m' is Standard Roadmap, 'lyrs=y' is Hybrid Satellite with labels
    const tileUrl =
      mapStyle === 'satellite'
        ? 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';

    const tiles = L.tileLayer(tileUrl, {
      attribution: '&copy; Google Maps',
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 21,
    }).addTo(map);

    tileLayerRef.current = tiles;

    const pin = document.createElement('span');
    if (pinRef.current) pin.append(pinRef.current.cloneNode(true));
    const icon = L.divIcon({
      html: pin,
      className: 'map-pin',
      iconSize: [30, 30],
      iconAnchor: [15, 29],
    });
    map.attributionControl.setPrefix(false);
    const marker = L.marker(center, { draggable: true, icon, title: 'Building location' }).addTo(
      map
    );

    marker.on('dragend', (e) => {
      const pos = e.target.getLatLng();
      onPositionChange(pos.lat, pos.lng);
    });

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      onPositionChange(e.latlng.lat, e.latlng.lng);
    });

    // Render existing communities and 15m radius circles
    existingCommunities.forEach((comm) => {
      if (comm.latitude != null && comm.longitude != null) {
        const label = document.createElement('span');
        label.textContent = comm.name;
        L.circle([comm.latitude, comm.longitude], {
          radius: COMMUNITY_PROXIMITY_RADIUS_METERS,
          color: 'hsl(var(--foreground))',
          fillColor: 'hsl(var(--foreground))',
          fillOpacity: 0.25,
          weight: 2,
          dashArray: '4, 4',
        })
          .addTo(map)
          .bindPopup(label.cloneNode(true) as HTMLElement);

        L.circleMarker([comm.latitude, comm.longitude], {
          radius: 7,
          color: 'hsl(var(--card))',
          fillColor: 'hsl(var(--foreground))',
          fillOpacity: 1,
          weight: 2,
        })
          .addTo(map)
          .bindPopup(label);
      }
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Progressive resize calculation to accommodate Dialog open animations
    const t1 = setTimeout(() => map.invalidateSize(), 80);
    const t2 = setTimeout(() => map.invalidateSize(), 250);
    const t3 = setTimeout(() => map.invalidateSize(), 500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []); // Run once on mount

  // Switch between Street and Satellite layers dynamically
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    const tileUrl =
      mapStyle === 'satellite'
        ? 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; Google Maps',
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 21,
    }).addTo(mapRef.current);
  }, [mapStyle]);

  // Smoothly pan when center changes from search or preset chips
  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng(center);
      mapRef.current.panTo(center, { animate: true });
    }
  }, [center]);

  return (
    <div className="relative isolate h-[min(30dvh,300px)] min-h-36 w-full bg-muted">
      <span hidden>
        <MapPin ref={pinRef} size={30} />
      </span>
      <div aria-label="Map of the building location" ref={containerRef} className="h-full w-full" />
      <button
        type="button"
        onClick={onToggleStyle}
        className="absolute top-3 right-3 z-[500] bg-background px-2.5 py-1.5 rounded-xl border border-border/80 text-xs font-semibold text-foreground flex items-center gap-1.5 hover:bg-muted transition-colors"
      >
        <Layers className="w-3.5 h-3.5 text-foreground" />
        <span>{mapStyle === 'streets' ? 'Satellite view' : 'Street view'}</span>
      </button>
    </div>
  );
};

export function MapAddressPicker({
  value,
  onChange,
  existingCommunities = [],
}: MapAddressPickerProps) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="gap-2">
        <MapPin size={16} />
        {value ? 'Change map pin' : 'Add a map pin (optional)'}
      </Button>
      {value && (
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <MapPickerDialog
            value={value}
            existingCommunities={existingCommunities}
            onChange={(location) => {
              onChange(location);
              setOpen(false);
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function MapPickerDialog({ value, onChange, existingCommunities = [] }: MapAddressPickerProps) {
  const [coords, setCoords] = useState<[number, number]>(
    value ? [value.lat, value.lng] : DEFAULT_CENTER
  );
  const [address, setAddress] = useState(value?.address ?? '');
  const [city, setCity] = useState(value?.city ?? '');
  const [style, setStyle] = useState<MapStyle>('streets');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [findingAddress, setFindingAddress] = useState(false);
  const [message, setMessage] = useState('');
  const active = useRef(true);
  const revision = useRef(0);
  const reverse = useRef<AbortController>();
  const search = useRef<AbortController>();
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      reverse.current?.abort();
      search.current?.abort();
    };
  }, []);

  const choose = useCallback(async (lat: number, lng: number) => {
    revision.current++;
    reverse.current?.abort();
    const controller = new AbortController();
    reverse.current = controller;
    setCoords([lat, lng]);
    setAddress('');
    setCity('');
    setMessage('');
    setFindingAddress(true);
    try {
      const params = new URLSearchParams({
        format: 'json',
        lat: String(lat),
        lon: String(lng),
        zoom: '18',
        addressdetails: '1',
      });
      const response = await fetch('https://nominatim.openstreetmap.org/reverse?' + params, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      setAddress(data.display_name || '');
      setCity(data.address?.city || data.address?.town || data.address?.village || '');
    } catch {
      if (!controller.signal.aborted)
        setMessage(
          'Address lookup is unavailable. You can still save the pin and enter the address on the form.'
        );
    } finally {
      if (!controller.signal.aborted) setFindingAddress(false);
    }
  }, []);

  async function find() {
    if (!query.trim() || searching) return;
    search.current?.abort();
    const controller = new AbortController();
    search.current = controller;
    setMessage('');
    setResults([]);
    setSearching(true);
    try {
      if (env.VITE_GOOGLE_MAPS_API_KEY) {
        try {
          const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': env.VITE_GOOGLE_MAPS_API_KEY,
            },
            body: JSON.stringify({ input: query.trim(), includedRegionCodes: ['in'] }),
          });
          if (response.ok) {
            type Suggestion = {
              placePrediction?: {
                placeId: string;
                text?: { text: string };
                structuredFormat?: {
                  mainText?: { text: string };
                  secondaryText?: { text: string };
                };
              };
            };
            const suggestions: Suggestion[] = (await response.json()).suggestions ?? [];
            const places = suggestions.flatMap(({ placePrediction: p }) =>
              p
                ? [
                    {
                      placeId: p.placeId,
                      name: p.structuredFormat?.mainText?.text || p.text?.text || '',
                      secondary: p.structuredFormat?.secondaryText?.text,
                    },
                  ]
                : []
            );
            if (places.length && !controller.signal.aborted) {
              setResults(places);
              return;
            }
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      const params = new URLSearchParams({
        format: 'json',
        q: query.trim(),
        countrycodes: 'in',
        limit: '5',
      });
      const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const list: { display_name: string; lat: string; lon: string }[] = await response.json();
      if (controller.signal.aborted) return;
      setResults(
        list.map((row) => ({
          name: row.display_name.split(',')[0],
          secondary: row.display_name.split(',').slice(1).join(',').trim(),
          lat: Number(row.lat),
          lng: Number(row.lon),
        }))
      );
      if (!list.length)
        setMessage('No places found. Try a street name or choose a point on the map.');
    } catch {
      if (!controller.signal.aborted)
        setMessage('Place search is unavailable. Choose a point on the map.');
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  async function selectPlace(place: PlaceResultItem) {
    setResults([]);
    setQuery(place.name);
    if (place.lat != null && place.lng != null) {
      await choose(place.lat, place.lng);
      return;
    }
    if (!place.placeId || !env.VITE_GOOGLE_MAPS_API_KEY) return;
    const selected = ++revision.current;
    try {
      const response = await fetch(
        'https://places.googleapis.com/v1/places/' + encodeURIComponent(place.placeId),
        {
          headers: {
            'X-Goog-Api-Key': env.VITE_GOOGLE_MAPS_API_KEY,
            'X-Goog-FieldMask': 'location',
          },
          signal: search.current?.signal,
        }
      );
      if (!response.ok) throw new Error();
      const { location } = await response.json();
      if (active.current && revision.current === selected && location)
        await choose(location.latitude, location.longitude);
    } catch {
      if (active.current && revision.current === selected)
        setMessage('Couldn’t locate this place. Choose a point on the map.');
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      setMessage('Your browser cannot locate you. Search for the building instead.');
      return;
    }
    const selected = ++revision.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active.current) return;
        setLocating(false);
        if (revision.current === selected) void choose(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        if (!active.current) return;
        setLocating(false);
        setMessage('Location is unavailable. Search for your building or tap the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <DialogContent className="dialog-sections flex max-h-[85dvh] max-w-xl flex-col gap-0 overflow-hidden bg-card p-0">
      <DialogHeader className="border-b p-4 pr-14 text-left">
        <DialogTitle>Pin the main pedestrian gate</DialogTitle>
        <DialogDescription>Place the pin at the main pedestrian gate. Students must be within 60 m of this point to join.</DialogDescription>
      </DialogHeader>
      <div className="dialog-scroll min-h-0 overflow-y-auto overscroll-contain">
        <div className="space-y-2 p-4">
          <div className="flex items-center gap-2">
            <Input
              aria-label="Search for a place"
              placeholder="Landmark, street or area"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                search.current?.abort();
                setSearching(false);
                setResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void find();
                }
              }}
            />
            <Button
              variant="outline"
              type="button"
              size="icon"
              aria-label="Search places"
              disabled={searching || !query.trim()}
              onClick={find}
            >
              {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            </Button>
            <Button
              variant="outline"
              type="button"
              size="icon"
              aria-label="Use current location"
              disabled={locating}
              onClick={locate}
            >
              <Navigation size={16} />
            </Button>
          </div>
          {results.length > 0 && (
            <ul aria-label="Search results" className="divide-y rounded-lg border">
              {results.map((result, i) => (
                <li key={result.placeId || i}>
                  <button
                    type="button"
                    onClick={() => selectPlace(result)}
                    className="block min-h-11 w-full p-2 text-left text-sm hover:bg-muted"
                  >
                    <strong>{result.name}</strong>
                    <span className="block text-xs text-muted-foreground">{result.secondary}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="cursor-pointer py-2 text-sm text-foreground">Nearby areas</summary>
            <div className="flex flex-wrap gap-1">
              {CAMPUS_SHORTCUTS.map((shortcut) => (
                <Button
                  key={shortcut.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => choose(...shortcut.coords)}
                >
                  {shortcut.label}
                </Button>
              ))}
            </div>
          </details>
        </div>
        <GoogleMapCanvas
          center={coords}
          onPositionChange={choose}
          existingCommunities={existingCommunities}
          mapStyle={style}
          onToggleStyle={() => setStyle((s) => (s === 'streets' ? 'satellite' : 'streets'))}
        />
        <div className="space-y-1 p-4">
          <label htmlFor="pin-address" className="text-sm font-semibold">
            Street address
          </label>
          <Input
            id="pin-address"
            value={address}
            maxLength={500}
            placeholder="Street, area and city"
            onChange={(e) => {
              reverse.current?.abort();
              setFindingAddress(false);
              setAddress(e.target.value);
            }}
          />
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {findingAddress
              ? 'Looking up address…'
              : message || coords.map((n) => n.toFixed(5)).join(', ')}
          </p>
        </div>
      </div>
      <DialogFooter className="border-t p-3">
        <Button
          type="button"
          onClick={() =>
            onChange({ address: address.trim(), city, lat: coords[0], lng: coords[1] })
          }
        >
          <CheckCircle2 className="mr-2 size-4" />
          Save map pin
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
