import React, { useState, useEffect, useRef } from "react";
import { AlertTriangle, Shield, ShieldCheck, Compass, MapPin, Activity, HelpCircle, BellRing, Info, Sparkles, Navigation, Layers, ChevronRight, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Hazard, UserLocation, AnalysisResult } from "./types";
import MapHUD from "./components/MapHUD";
import RoadAnalyzer from "./components/RoadAnalyzer";
import HazardList from "./components/HazardList";
import ReportForm from "./components/ReportForm";

export default function App() {
  const [hazards, setHazards] = useState<Hazard[]>([]);
  const [userLocation, setUserLocation] = useState<UserLocation>({
    latitude: 37.7749,
    longitude: -122.4194,
    timestamp: Date.now(),
  });
  const [simulationActive, setSimulationActive] = useState<boolean>(false);
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AnalysisResult | null>(null);
  const [aiAnalyzedImage, setAiAnalyzedImage] = useState<string | undefined>(undefined);
  const [activeAlert, setActiveAlert] = useState<Hazard | null>(null);
  const [useRealGps, setUseRealGps] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<{ id: string; message: string; type: string }[]>([]);

  const pathStepRef = useRef<number>(0);
  const watchIdRef = useRef<number | null>(null);

  // SF Circular Simulation Loop nodes
  const SIMULATION_PATH = [
    { latitude: 37.7749, longitude: -122.4194 }, // Market St
    { latitude: 37.7780, longitude: -122.4180 }, // Midpoint Geary/Market
    { latitude: 37.7833, longitude: -122.4167 }, // Geary Blvd (Near Debris)
    { latitude: 37.7730, longitude: -122.4200 }, // Midpoint Fell
    { latitude: 37.7730, longitude: -122.4350 }, // On Fell St
    { latitude: 37.7699, longitude: -122.4468 }, // Fell St (Near Uneven asphalt)
    { latitude: 37.7599, longitude: -122.4368 }, // Castro St (Near Flood)
  ];

  // Load initial hazards from backend
  const fetchHazards = async () => {
    try {
      const response = await fetch("/api/hazards");
      if (response.ok) {
        const data = await response.json();
        setHazards(data);
      }
    } catch (error) {
      console.error("Failed to fetch hazards:", error);
    }
  };

  useEffect(() => {
    fetchHazards();
    // Poll for new hazard reports every 5 seconds for real-time multiplayer mapping updates!
    const interval = setInterval(fetchHazards, 5000);
    return () => clearInterval(interval);
  }, []);

  // Watch Position (Real GPS)
  useEffect(() => {
    if (useRealGps && navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          });
          // Shift map selection target nearby
          setSelectedCoordinates({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.error("GPS tracking error:", error);
          addNotification("GPS Signal Blocked: Falling back to local sector simulation", "error");
          setUseRealGps(false);
        },
        { enableHighAccuracy: true }
      );
    } else {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [useRealGps]);

  // Simulation Loop Timer
  useEffect(() => {
    let simInterval: NodeJS.Timeout;
    if (simulationActive && !useRealGps) {
      simInterval = setInterval(() => {
        const nextNode = SIMULATION_PATH[pathStepRef.current];
        setUserLocation({
          ...nextNode,
          timestamp: Date.now(),
        });
        pathStepRef.current = (pathStepRef.current + 1) % SIMULATION_PATH.length;
      }, 3500);
    }
    return () => clearInterval(simInterval);
  }, [simulationActive, useRealGps]);

  const addNotification = (message: string, type: string = "info") => {
    const id = Math.random().toString(36).substr(2, 5);
    setNotifications((prev) => [{ id, message, type }, ...prev].slice(0, 5));
  };

  // Submit new hazard report to backend
  const handleReportSubmit = async (reportData: Partial<Hazard>) => {
    try {
      const response = await fetch("/api/hazards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(reportData),
      });

      if (response.ok) {
        const newHazard = await response.json();
        setHazards((prev) => [newHazard, ...prev]);
        addNotification(`New hazard reported on ${newHazard.roadName}! Alert active for other drivers.`, "success");
      } else {
        throw new Error("Failed to post report");
      }
    } catch (error) {
      console.error(error);
      addNotification("Submission failure. Unable to contact navigation network.", "error");
    }
  };

  // Verify / Upvote a hazard report
  const handleVerifyHazard = async (id: string) => {
    try {
      const response = await fetch(`/api/hazards/${id}/verify`, {
        method: "POST",
      });
      if (response.ok) {
        const updated = await response.json();
        setHazards((prev) => prev.map((h) => (h.id === id ? updated : h)));
        addNotification(`Verified active alert on ${updated.roadName}. Confidence level increased.`, "info");
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Callback when vehicle enters danger zone of a hazard
  const handleNearHazard = (hazard: Hazard) => {
    if (activeAlert?.id !== hazard.id) {
      setActiveAlert(hazard);
      addNotification(`DANGER: Approaching high-impact ${hazard.type} on ${hazard.roadName}!`, "warning");

      // Trigger standard browser vibration if supported for sensory drive feedback
      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
    }
  };

  // Reset alert after moving away
  useEffect(() => {
    if (activeAlert) {
      const latDiff = Math.abs(userLocation.latitude - activeAlert.latitude);
      const lngDiff = Math.abs(userLocation.longitude - activeAlert.longitude);
      const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);

      // Safe threshold
      if (distance >= 0.0016) {
        setActiveAlert(null);
      }
    }
  }, [userLocation, activeAlert]);

  const getApproximateRoadName = (latitude: number, longitude: number) => {
    // Basic sector mapping to mock coordinate locations for SF
    if (Math.abs(latitude - 37.7749) < 0.005 && Math.abs(longitude - -122.4194) < 0.005) return "Market St";
    if (Math.abs(latitude - 37.7833) < 0.005) return "Geary Blvd";
    if (Math.abs(latitude - 37.773) < 0.005) return "Fell St";
    if (Math.abs(longitude - -122.435) < 0.005) return "Castro St";
    return "Lincoln Blvd";
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Driving Safety Alert Banner */}
      <AnimatePresence>
        {activeAlert && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-gradient-to-r from-rose-600 via-red-700 to-rose-600 text-white py-3 px-4 flex items-center justify-between shadow-2xl relative z-50 border-b border-rose-500/30"
          >
            <div className="flex items-center gap-3 mx-auto text-center">
              <AlertTriangle className="w-5 h-5 text-white animate-bounce" />
              <div className="text-xs sm:text-sm font-black uppercase tracking-wider">
                ALERT: Approaching {activeAlert.type.toUpperCase()} on {activeAlert.roadName} - REDUCE SPEED IMMEDIATELY!
              </div>
            </div>
            <button
              onClick={() => setActiveAlert(null)}
              className="text-xs font-mono font-bold bg-black/20 hover:bg-black/40 px-2 py-1 rounded transition border border-white/10"
            >
              Mute
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Nav Header */}
      <header className="border-b border-slate-900 bg-slate-950/90 backdrop-blur sticky top-0 z-40 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <Compass className="w-5 h-5 text-slate-950 animate-spin" style={{ animationDuration: '8s' }} />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-100 uppercase">Road Quality & Hazard Reporter</h1>
            <p className="text-[10px] font-mono text-slate-500 tracking-wider">TELEMETRY DECK // MULTI-USER GPS MAPPING</p>
          </div>
        </div>

        {/* GPS Control center */}
        <div className="flex items-center gap-3 bg-slate-900/60 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => {
              setUseRealGps(false);
              setSimulationActive(prev => !prev);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              simulationActive && !useRealGps
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            Simulate Ride
          </button>
          <button
            onClick={() => {
              setSimulationActive(false);
              setUseRealGps(prev => !prev);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              useRealGps
                ? "bg-sky-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            }`}
          >
            Use Device GPS
          </button>
        </div>
      </header>

      {/* Live System Ticker Notification */}
      <div className="bg-slate-900/40 border-b border-slate-900/60 px-6 py-2.5 text-[11px] font-mono text-slate-400 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
          <span>SYS STATUS: ACTIVE // {hazards.length} POTHOLES & HAZARDS BROADCASTED</span>
        </div>
        <div className="hidden md:flex gap-4">
          <span>COORDINATES REFRESH: OK</span>
          <span>GEMINI ANALYZER: READY</span>
        </div>
      </div>

      {/* Primary Layout Grid */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (8 cols): Map + AI Inspection */}
        <div className="col-span-1 lg:col-span-8 space-y-6 flex flex-col">
          {/* Map Section */}
          <section className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold tracking-tight text-slate-400 uppercase flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-amber-500" /> Interactive Hazard Telemetry Grid
              </h2>
              <span className="text-[10px] font-mono text-slate-500">CLICK ANYWHERE ON ROAD GRID TO REPORT</span>
            </div>
            <MapHUD
              hazards={hazards}
              userLocation={userLocation}
              simulationActive={simulationActive}
              onToggleSimulation={() => setSimulationActive(prev => !prev)}
              onMapClick={(lat, lng) => setSelectedCoordinates({ lat, lng })}
              selectedCoordinates={selectedCoordinates}
              onNearHazard={handleNearHazard}
            />
          </section>

          {/* AI Inspection Area */}
          <section className="flex-1">
            <RoadAnalyzer
              onAnalysisComplete={async (result, base64) => {
                setAiAnalysisResult(result);
                setAiAnalyzedImage(base64);

                // Auto-mark the hazard on the telemetry map!
                const lat = selectedCoordinates?.lat || userLocation.latitude;
                const lng = selectedCoordinates?.lng || userLocation.longitude;
                const road = getApproximateRoadName(lat, lng);

                const autoReport: Partial<Hazard> = {
                  latitude: lat,
                  longitude: lng,
                  roadName: road,
                  type: result.potholeDetected ? "pothole" : "uneven",
                  severity: result.severity,
                  rating: result.roadQualityRating,
                  description: result.description,
                  tags: result.tags,
                  reportedBy: "Gemini_AI_Scanner",
                  imageUrl: base64,
                };

                await handleReportSubmit(autoReport);
                addNotification(`🤖 AI Auto-Marked hazard alert on ${road}! Confidence level synchronized.`, "success");
              }}
              selectedLat={selectedCoordinates?.lat || userLocation.latitude}
              selectedLng={selectedCoordinates?.lng || userLocation.longitude}
            />
          </section>
        </div>

        {/* Right Column (4 cols): Alerts + Form */}
        <div className="col-span-1 lg:col-span-4 space-y-6 flex flex-col justify-between">
          {/* Report Card Form */}
          <section>
            <ReportForm
              onSubmit={handleReportSubmit}
              selectedCoordinates={selectedCoordinates}
              aiAnalysisResult={aiAnalysisResult}
              aiAnalyzedImage={aiAnalyzedImage}
              onClearAISelection={() => {
                setAiAnalysisResult(null);
                setAiAnalyzedImage(undefined);
              }}
            />
          </section>

          {/* Real-time Alerts Feed */}
          <section className="flex-1">
            <HazardList
              hazards={hazards}
              onVerify={handleVerifyHazard}
              userLat={userLocation.latitude}
              userLng={userLocation.longitude}
            />
          </section>
        </div>
      </main>

      {/* Notifications Drawer (Absolute Floating Alerts) */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className={`p-3.5 rounded-xl border shadow-xl flex items-start gap-3 backdrop-blur ${
                n.type === "success"
                  ? "bg-emerald-950/90 border-emerald-500/30 text-emerald-200"
                  : n.type === "warning"
                  ? "bg-rose-950/90 border-rose-500/30 text-rose-200"
                  : "bg-slate-900/95 border-slate-800 text-slate-200"
              }`}
            >
              <div className="mt-0.5">
                {n.type === "success" ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <BellRing className="w-4 h-4 text-amber-400 shrink-0 animate-swing" />
                )}
              </div>
              <p className="text-xs font-semibold leading-relaxed">{n.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Footer block */}
      <footer className="border-t border-slate-900 py-6 px-6 bg-slate-950 text-center text-[10px] font-mono text-slate-600 flex flex-col sm:flex-row justify-between items-center gap-4 mt-auto">
        <span>© 2026 ROAD QUALITY NETWORK // POWERED BY GEMINI 3.5 FLASH</span>
        <div className="flex gap-4">
          <a href="#" className="hover:text-slate-400 transition">TERMS</a>
          <a href="#" className="hover:text-slate-400 transition">SYSTEM LOGS</a>
          <a href="#" className="hover:text-slate-400 transition">MAP API</a>
        </div>
      </footer>
    </div>
  );
}
