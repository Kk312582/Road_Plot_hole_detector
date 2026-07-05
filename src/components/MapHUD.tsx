import React, { useState, useEffect } from "react";
import { MapPin, Navigation, ZoomIn, ZoomOut, Compass, ShieldAlert, Play, Square, RefreshCw, Layers, Sparkles, AlertCircle, Cpu } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Hazard, UserLocation } from "../types";

// Leaflet custom marker generator using HTML/Tailwind to completely bypass Vite loader asset reference bugs
const createVehicleIcon = () => {
  return L.divIcon({
    className: "custom-leaflet-vehicle",
    html: `
      <div class="relative flex items-center justify-center" style="width: 32px; height: 32px; transform: translate(-8px, -8px);">
        <div class="absolute w-8 h-8 rounded-full bg-sky-500/30 animate-pulse"></div>
        <div class="w-4 h-4 rounded-full bg-sky-500 border-2 border-white shadow-lg flex items-center justify-center">
          <div class="w-1.5 h-1.5 rounded-full bg-white"></div>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

const createHazardIcon = (severity: string) => {
  const isCritical = severity === "critical";
  const isHigh = severity === "high";
  const hazardColor = isCritical ? "#ef4444" : isHigh ? "#f97316" : "#eab308";
  return L.divIcon({
    className: "custom-leaflet-hazard",
    html: `
      <div class="relative flex items-center justify-center" style="width: 24px; height: 24px; transform: translate(-6px, -6px);">
        ${(isCritical || isHigh) ? `<span class="absolute inline-flex h-8 w-8 rounded-full opacity-35 animate-ping" style="background-color: ${hazardColor};"></span>` : ""}
        <div class="w-3.5 h-3.5 rounded-full border-2 border-slate-950 shadow-md" style="background-color: ${hazardColor};"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
};

const createPendingIcon = () => {
  return L.divIcon({
    className: "custom-leaflet-pending",
    html: `
      <div class="relative flex items-center justify-center" style="width: 32px; height: 32px; transform: translate(-8px, -16px);">
        <div class="absolute w-8 h-8 rounded-full bg-amber-500/20 animate-ping"></div>
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.5));" class="animate-bounce"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 24],
  });
};

// Map controller component to programmatically pan/zoom when parent coordinates change
function MapController({ center, zoom, autoCenter }: { center: [number, number]; zoom: number; autoCenter: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (autoCenter) {
      map.setView(center, zoom, { animate: true });
    }
  }, [center, zoom, autoCenter, map]);
  return null;
}

// Map events click handler component
function MapEventsHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface MapHUDProps {
  hazards: Hazard[];
  userLocation: UserLocation;
  simulationActive: boolean;
  onToggleSimulation: () => void;
  onMapClick: (lat: number, lng: number) => void;
  selectedCoordinates: { lat: number; lng: number } | null;
  onNearHazard: (hazard: Hazard) => void;
}

export default function MapHUD({
  hazards,
  userLocation,
  simulationActive,
  onToggleSimulation,
  onMapClick,
  selectedCoordinates,
  onNearHazard,
}: MapHUDProps) {
  const [mapEngine, setMapEngine] = useState<"leaflet" | "svg">("leaflet");
  const [zoom, setZoom] = useState<number>(15);
  const [svgZoom, setSvgZoom] = useState<number>(1);
  const [svgOffset, setSvgOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [autoCenter, setAutoCenter] = useState(true);

  // Map coordinates mapping: SF center roughly (37.7749, -122.4194)
  const mapCenter = { lat: 37.7749, lng: -122.4194 };
  const scale = 3000 * svgZoom;

  // Convert GPS coordinates to local SVG viewBox coordinates (width: 800, height: 600)
  const gpsToSvg = (lat: number, lng: number) => {
    const x = 400 + (lng - mapCenter.lng) * scale + svgOffset.x;
    const y = 300 - (lat - mapCenter.lat) * scale + svgOffset.y;
    return { x, y };
  };

  // Convert SVG coordinates back to GPS
  const svgToGps = (x: number, y: number) => {
    const lng = mapCenter.lng + (x - 400 - svgOffset.x) / scale;
    const lat = mapCenter.lat - (y - 300 - svgOffset.y) / scale;
    return { lat, lng };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - svgOffset.x, y: e.clientY - svgOffset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setSvgOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isDragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const gps = svgToGps(clickX, clickY);
    const lat = Math.round(gps.lat * 10000) / 10000;
    const lng = Math.round(gps.lng * 10000) / 10000;
    onMapClick(lat, lng);
  };

  const resetView = () => {
    if (mapEngine === "svg") {
      setSvgOffset({ x: 0, y: 0 });
      setSvgZoom(1);
    } else {
      setAutoCenter(true);
      setZoom(15);
    }
  };

  // Track if vehicle is near any hazards during simulation/movement
  useEffect(() => {
    hazards.forEach((hazard) => {
      const latDiff = Math.abs(userLocation.latitude - hazard.latitude);
      const lngDiff = Math.abs(userLocation.longitude - hazard.longitude);
      const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);

      // Threshold for "near" - roughly 25 meters
      if (distance < 0.0012) {
        onNearHazard(hazard);
      }
    });
  }, [userLocation, hazards, onNearHazard]);

  // Offline SVG roads (fallback grid)
  const roads = [
    { name: "Market St", coords: [{ lat: 37.765, lng: -122.435 }, { lat: 37.785, lng: -122.405 }] },
    { name: "Geary Blvd", coords: [{ lat: 37.783, lng: -122.450 }, { lat: 37.783, lng: -122.400 }] },
    { name: "Fell St", coords: [{ lat: 37.773, lng: -122.450 }, { lat: 37.773, lng: -122.415 }] },
    { name: "Castro St", coords: [{ lat: 37.750, lng: -122.435 }, { lat: 37.780, lng: -122.435 }] },
    { name: "Van Ness Ave", coords: [{ lat: 37.755, lng: -122.420 }, { lat: 37.790, lng: -122.420 }] },
  ];

  const vehiclePos = gpsToSvg(userLocation.latitude, userLocation.longitude);
  const pendingPos = selectedCoordinates ? gpsToSvg(selectedCoordinates.lat, selectedCoordinates.lng) : null;

  return (
    <div id="map-hud-container" className="relative flex flex-col w-full h-[480px] bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      
      {/* Top Controls Overlay */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-[1000] pointer-events-none">
        
        {/* Left Side Mode Badge */}
        <div className="flex gap-2 pointer-events-auto">
          <div className="bg-slate-900/95 backdrop-blur border border-slate-800 rounded-xl px-3 py-1.5 flex items-center gap-2 text-[11px] font-mono text-slate-300 shadow-xl">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${simulationActive ? "bg-amber-400" : "bg-sky-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${simulationActive ? "bg-amber-500" : "bg-sky-500"}`}></span>
            </span>
            <span className="font-bold tracking-wide">
              {mapEngine === "leaflet" ? "OPENSTREETMAP TILE DECK" : "OFFLINE TELEMETRY GRID"}
            </span>
          </div>

          {/* Engine Selector Tab */}
          <div className="bg-slate-950/90 backdrop-blur border border-slate-805 p-0.5 rounded-xl flex shadow-lg">
            <button
              onClick={() => setMapEngine("leaflet")}
              className={`px-2.5 py-1 text-[10px] font-bold font-mono rounded-lg transition ${
                mapEngine === "leaflet"
                  ? "bg-slate-800 text-amber-400 border border-slate-700"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              OSM Map
            </button>
            <button
              onClick={() => setMapEngine("svg")}
              className={`px-2.5 py-1 text-[10px] font-bold font-mono rounded-lg transition ${
                mapEngine === "svg"
                  ? "bg-slate-800 text-amber-400 border border-slate-700"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Offline Grid
            </button>
          </div>
        </div>

        {/* Right Side Zoom & Drive Controls */}
        <div className="flex gap-2 pointer-events-auto">
          <button
            onClick={() => {
              if (mapEngine === "svg") {
                setSvgZoom((prev) => Math.min(prev + 0.25, 2.5));
              } else {
                setZoom((prev) => Math.min(prev + 1, 18));
              }
            }}
            className="p-2 bg-slate-900/90 backdrop-blur border border-slate-700/50 hover:bg-slate-800 rounded-xl text-slate-300 transition shadow-lg"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (mapEngine === "svg") {
                setSvgZoom((prev) => Math.max(prev - 0.25, 0.5));
              } else {
                setZoom((prev) => Math.max(prev - 1, 10));
              }
            }}
            className="p-2 bg-slate-900/90 backdrop-blur border border-slate-700/50 hover:bg-slate-800 rounded-xl text-slate-300 transition shadow-lg"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={resetView}
            className="p-2 bg-slate-900/90 backdrop-blur border border-slate-700/50 hover:bg-slate-800 rounded-xl text-slate-300 transition shadow-lg"
            title="Recenter Camera"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleSimulation}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition shadow-lg ${
              simulationActive
                ? "bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25"
                : "bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25"
            }`}
          >
            {simulationActive ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" /> Stop Drive
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" /> Start Drive
              </>
            )}
          </button>
        </div>
      </div>

      {/* Speedometer & Geocoordinate Telemetry HUD Overlay */}
      <div className="absolute bottom-4 left-4 bg-slate-900/95 backdrop-blur border border-slate-800 rounded-xl p-3 z-[1000] font-mono text-xs text-slate-300 w-48 shadow-2xl pointer-events-none">
        <div className="flex justify-between border-b border-slate-800 pb-1.5 mb-1.5">
          <span className="text-slate-500 uppercase tracking-wider text-[10px]">Telemetry</span>
          <Compass className="w-3.5 h-3.5 text-amber-500 animate-spin" style={{ animationDuration: "6s" }} />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Lat:</span>
            <span>{userLocation.latitude.toFixed(4)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Lng:</span>
            <span>{userLocation.longitude.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center mt-1 border-t border-slate-800 pt-1">
            <span className="text-slate-400">Speed:</span>
            <span className="text-sm font-bold text-amber-400">
              {simulationActive ? "35 mph" : "0 mph"}
            </span>
          </div>
        </div>
      </div>

      {/* CORE MAP DRAWERS */}
      <div className="flex-1 w-full h-full relative z-10">
        {mapEngine === "leaflet" ? (
          // ----------------- FREE OPENSTREETMAP LEAFLET MAP -----------------
          <MapContainer
            center={[userLocation.latitude, userLocation.longitude]}
            zoom={zoom}
            zoomControl={false}
            scrollWheelZoom={true}
            style={{ width: "100%", height: "100%", background: "#090d16" }}
          >
            {/* Tile Layer: CartoDB Dark Matter fits perfectly into the slate-950 UI! */}
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />

            {/* Controller for automatic panning */}
            <MapController
              center={[userLocation.latitude, userLocation.longitude]}
              zoom={zoom}
              autoCenter={autoCenter}
            />

            {/* Event listener to drop marker/report on click */}
            <MapEventsHandler
              onMapClick={(lat, lng) => {
                setAutoCenter(false);
                onMapClick(lat, lng);
              }}
            />

            {/* Active Vehicle Marker */}
            <Marker
              position={[userLocation.latitude, userLocation.longitude]}
              icon={createVehicleIcon()}
            >
              <Popup>
                <div className="text-slate-900 font-sans p-1 text-xs">
                  <p className="font-bold">🚙 Active Scanner</p>
                  <p className="text-[10px] text-slate-500">Live vehicle telemetry active.</p>
                </div>
              </Popup>
            </Marker>

            {/* Clicked/Selected Target Location Marker */}
            {selectedCoordinates && (
              <Marker
                position={[selectedCoordinates.lat, selectedCoordinates.lng]}
                icon={createPendingIcon()}
              />
            )}

            {/* Reported Hazards Markers */}
            {hazards.map((hazard) => (
              <Marker
                key={hazard.id}
                position={[hazard.latitude, hazard.longitude]}
                icon={createHazardIcon(hazard.severity)}
              >
                <Popup>
                  <div className="text-slate-900 font-sans max-w-xs p-1">
                    <p className="font-bold text-xs flex items-center gap-1">
                      <span className="text-red-500">⚠️</span> {hazard.roadName}
                    </p>
                    <p className="text-[10px] uppercase text-slate-500 font-semibold tracking-wider">
                      {hazard.type} • {hazard.severity} severity
                    </p>
                    <p className="text-[10px] text-slate-700 mt-1">{hazard.description}</p>
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      {hazard.tags.map((tag) => (
                        <span key={tag} className="bg-slate-100 text-slate-800 text-[8px] px-1.5 py-0.5 rounded font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        ) : (
          // ----------------- OFFLINE LOCAL SVG GRID -----------------
          <svg
            className="w-full h-full cursor-grab active:cursor-grabbing select-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onClick={handleSvgClick}
            style={{ background: "#060913" }}
          >
            <defs>
              <radialGradient id="user-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Grid Coordinates BG */}
            <g opacity={0.1}>
              {Array.from({ length: 12 }).map((_, i) => (
                <line key={`v-${i}`} x1={i * 80} y1={0} x2={i * 80} y2={600} stroke="#475569" strokeWidth={1} />
              ))}
              {Array.from({ length: 9 }).map((_, i) => (
                <line key={`h-${i}`} x1={0} y1={i * 80} x2={800} y2={i * 80} stroke="#475569" strokeWidth={1} />
              ))}
            </g>

            {/* SVG Roads */}
            {roads.map((road, idx) => {
              const start = gpsToSvg(road.coords[0].lat, road.coords[0].lng);
              const end = gpsToSvg(road.coords[1].lat, road.coords[1].lng);
              return (
                <g key={idx}>
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#1e293b"
                    strokeWidth={14}
                    strokeLinecap="round"
                    opacity={0.6}
                  />
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#0f172a"
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#334155"
                    strokeWidth={1}
                    strokeDasharray="4,8"
                    strokeLinecap="round"
                  />
                  <text
                    x={(start.x + end.x) / 2}
                    y={(start.y + end.y) / 2 - 10}
                    fill="#475569"
                    fontSize={10}
                    fontFamily="monospace"
                    textAnchor="middle"
                    transform={`rotate(${Math.atan2(end.y - start.y, end.x - start.x) * (180 / Math.PI)}, ${(start.x + end.x) / 2}, ${(start.y + end.y) / 2 - 10})`}
                  >
                    {road.name}
                  </text>
                </g>
              );
            })}

            {/* SVG Pending Pin */}
            {pendingPos && (
              <g>
                <circle cx={pendingPos.x} cy={pendingPos.y} r={18} fill="#f59e0b" fillOpacity={0.15} className="animate-pulse" />
                <line x1={pendingPos.x} y1={pendingPos.y - 12} x2={pendingPos.x} y2={pendingPos.y + 12} stroke="#f59e0b" strokeWidth={1.5} />
                <line x1={pendingPos.x - 12} y1={pendingPos.y} x2={pendingPos.x + 12} y2={pendingPos.y} stroke="#f59e0b" strokeWidth={1.5} />
                <circle cx={pendingPos.x} cy={pendingPos.y} r={4} fill="#f59e0b" stroke="#020617" strokeWidth={1.5} />
              </g>
            )}

            {/* SVG Hazard Points */}
            {hazards.map((hazard) => {
              const pos = gpsToSvg(hazard.latitude, hazard.longitude);
              const isCritical = hazard.severity === "critical";
              const isHigh = hazard.severity === "high";
              const hazardColor = isCritical ? "#ef4444" : isHigh ? "#f97316" : "#eab308";

              return (
                <g key={hazard.id} className="cursor-pointer group">
                  {(isCritical || isHigh) && (
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isCritical ? 24 : 16}
                      fill={hazardColor}
                      fillOpacity={0.12}
                      className="animate-pulse-ring"
                    />
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={6}
                    fill={hazardColor}
                    stroke="#020617"
                    strokeWidth={1.5}
                    className="transition group-hover:scale-125"
                  />

                  {/* SVG Tooltip */}
                  <g className="opacity-0 group-hover:opacity-100 transition duration-200 pointer-events-none">
                    <rect
                      x={pos.x - 70}
                      y={pos.y - 42}
                      width={140}
                      height={30}
                      rx={6}
                      fill="#0f172a"
                      stroke="#334155"
                      strokeWidth={1}
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 28}
                      fill="#f1f5f9"
                      fontSize={10}
                      fontWeight="bold"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                    >
                      {hazard.roadName} - {hazard.type.toUpperCase()}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y - 18}
                      fill="#94a3b8"
                      fontSize={8}
                      textAnchor="middle"
                      fontFamily="monospace"
                    >
                      Rating: {hazard.rating}/10
                    </text>
                  </g>
                </g>
              );
            })}

            {/* SVG Vehicle pulse */}
            <g>
              <circle cx={vehiclePos.x} cy={vehiclePos.y} r={30} fill="url(#user-glow)" />
              <circle cx={vehiclePos.x} cy={vehiclePos.y} r={10} fill="#38bdf8" fillOpacity={0.2} className="animate-pulse" />
              <circle cx={vehiclePos.x} cy={vehiclePos.y} r={5} fill="#0ea5e9" stroke="#ffffff" strokeWidth={1.5} />
              <polygon
                points={`${vehiclePos.x},${vehiclePos.y - 10} ${vehiclePos.x - 4},${vehiclePos.y - 4} ${vehiclePos.x + 4},${vehiclePos.y - 4}`}
                fill="#0ea5e9"
                transform={simulationActive ? `rotate(45, ${vehiclePos.x}, ${vehiclePos.y})` : ""}
              />
            </g>
          </svg>
        )}
      </div>

      {/* Map Guidelines Footer Panel */}
      <div className="absolute bottom-4 right-4 bg-slate-900/90 backdrop-blur border border-slate-800 rounded-xl px-2.5 py-1.5 z-[1000] font-mono text-[9px] text-slate-400 shadow flex items-center gap-3">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-rose-500"></span> Critical Hazard
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-500"></span> Pothole
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-500"></span> Current Vehicle
        </div>
      </div>
    </div>
  );
}
