import React, { useState } from "react";
import { ShieldAlert, Check, Plus, AlertCircle, Eye, Star, Filter, HeartHandshake } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Hazard } from "../types";

interface HazardListProps {
  hazards: Hazard[];
  onVerify: (id: string) => void;
  userLat: number;
  userLng: number;
}

export default function HazardList({ hazards, onVerify, userLat, userLng }: HazardListProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>("all");

  const filterOptions = [
    { value: "all", label: "All Hazards" },
    { value: "pothole", label: "Potholes" },
    { value: "debris", label: "Debris & Spills" },
    { value: "flooding", label: "Flooding" },
    { value: "uneven", label: "Rough Road" },
  ];

  // Helper: Estimate distance to hazard in meters (crude equirectangular calculation)
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // metres
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const d = R * c; // in metres
    return d;
  };

  const getFilteredHazards = () => {
    if (selectedFilter === "all") return hazards;
    return hazards.filter((h) => h.type === selectedFilter);
  };

  const filtered = getFilteredHazards();

  return (
    <div id="shared-hazards-panel" className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-full">
      {/* Panel title */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="text-rose-500 w-5 h-5 animate-pulse" />
          <h3 className="font-bold text-slate-100 tracking-tight">Active Shared Alerts</h3>
        </div>
        <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded-md">
          {hazards.length} SHARDS ACTIVE
        </span>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-3 mb-3 border-b border-slate-800/60 no-scrollbar">
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setSelectedFilter(opt.value)}
            className={`px-3 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap transition border ${
              selectedFilter === opt.value
                ? "bg-amber-500/15 border-amber-500 text-amber-400"
                : "bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* List content with scroll container */}
      <div className="flex-1 overflow-y-auto space-y-3 max-h-[340px] pr-1.5">
        <AnimatePresence initial={false}>
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Check className="w-8 h-8 text-emerald-500 bg-emerald-500/10 p-1.5 rounded-full mb-2" />
              <p className="text-xs text-slate-300 font-semibold">Clear Safe Road ahead!</p>
              <p className="text-[10px] text-slate-500 mt-1">No reported hazards matching current filters.</p>
            </div>
          ) : (
            filtered.map((hazard) => {
              const distance = calculateDistance(userLat, userLng, hazard.latitude, hazard.longitude);
              const isCritical = hazard.severity === "critical";
              const isHigh = hazard.severity === "high";

              return (
                <motion.div
                  key={hazard.id}
                  layoutId={hazard.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`border rounded-xl p-3.5 bg-slate-950/40 relative overflow-hidden transition ${
                    isCritical
                      ? "border-rose-500/30 bg-rose-950/5"
                      : isHigh
                      ? "border-amber-500/30 bg-amber-950/5"
                      : "border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {/* Warning Left Accent Bar */}
                  <div className={`absolute top-0 left-0 bottom-0 w-1 ${
                    isCritical ? "bg-rose-500" : isHigh ? "bg-amber-500" : "bg-slate-600"
                  }`} />

                  {/* Header info */}
                  <div className="flex items-start justify-between gap-2 mb-1.5 pl-1.5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-slate-100">{hazard.roadName}</span>
                        <span className="text-[8px] font-mono text-slate-500">
                          {new Date(hazard.reportedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.2 rounded-full ${
                          isCritical
                            ? "bg-rose-500/15 text-rose-400"
                            : isHigh
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-slate-800 text-slate-400"
                        }`}>
                          {hazard.severity}
                        </span>
                        <span className="text-[9px] font-semibold bg-slate-900 text-slate-400 px-1.5 py-0.2 rounded-full">
                          {hazard.type.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    {/* Proximity / Distance tracker */}
                    <div className="text-right font-mono">
                      <span className={`text-[10px] font-bold ${distance < 100 ? "text-rose-400 animate-pulse" : distance < 500 ? "text-amber-400" : "text-slate-400"}`}>
                        {distance < 1000 ? `${Math.round(distance)}m` : `${(distance / 1000).toFixed(1)}km`}
                      </span>
                      <p className="text-[8px] text-slate-500 uppercase">Proximity</p>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-[11px] text-slate-300 pl-1.5 leading-relaxed mb-3">
                    {hazard.description}
                  </p>

                  {/* Image attachment if exists */}
                  {hazard.imageUrl && (
                    <div className="mb-3 rounded-lg overflow-hidden h-20 bg-slate-900 border border-slate-800 pl-1.5">
                      <img src={hazard.imageUrl} alt="Attached road report" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  )}

                  {/* Tags */}
                  {hazard.tags && hazard.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-1.5 mb-3">
                      {hazard.tags.map((tag, i) => (
                        <span key={i} className="text-[9px] font-mono bg-slate-900 text-slate-400 border border-slate-800 px-1.5 py-0.5 rounded-md">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Rating indicator & Verify verification upvotes footer */}
                  <div className="flex items-center justify-between border-t border-slate-900/60 pt-2.5 pl-1.5">
                    {/* Road Rating Quality Score */}
                    <div className="flex items-center gap-1">
                      <span className="text-[9px] font-mono text-slate-500 uppercase">Road Quality:</span>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, starIdx) => {
                          // Map score out of 10 to a 5-star scaling
                          const normalizedRating = Math.round(hazard.rating / 2);
                          return (
                            <Star
                              key={starIdx}
                              className={`w-3 h-3 ${starIdx < normalizedRating ? 'fill-amber-400 text-amber-400' : 'text-slate-800'}`}
                            />
                          );
                        })}
                      </div>
                      <span className="text-[10px] font-bold text-amber-400 font-mono">({hazard.rating}/10)</span>
                    </div>

                    {/* Verify Upvote button */}
                    <button
                      onClick={() => onVerify(hazard.id)}
                      className="flex items-center gap-1 px-2.5 py-1 text-[10px] bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:text-slate-200 text-slate-400 rounded-lg transition"
                    >
                      <HeartHandshake className="w-3.5 h-3.5 text-amber-500" />
                      <span>Verify ({hazard.verificationCount})</span>
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      {/* Driver notice footer */}
      <div className="mt-4 bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 text-[10px] text-slate-400 flex items-start gap-2 leading-relaxed">
        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <span>
          Auto-tagging detects and alerts nearby users instantly. Upvote and verify reports to secure alert confidence.
        </span>
      </div>
    </div>
  );
}
