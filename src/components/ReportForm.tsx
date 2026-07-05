import React, { useState, useEffect } from "react";
import { PlusCircle, MapPin, Tag, Star, Compass, Loader2, Navigation, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Hazard, AnalysisResult } from "../types";

interface ReportFormProps {
  onSubmit: (report: Partial<Hazard>) => Promise<void>;
  selectedCoordinates: { lat: number; lng: number } | null;
  aiAnalysisResult: AnalysisResult | null;
  aiAnalyzedImage?: string;
  onClearAISelection: () => void;
}

export default function ReportForm({
  onSubmit,
  selectedCoordinates,
  aiAnalysisResult,
  aiAnalyzedImage,
  onClearAISelection,
}: ReportFormProps) {
  const [roadName, setRoadName] = useState<string>("");
  const [hazardType, setHazardType] = useState<string>("pothole");
  const [severity, setSeverity] = useState<string>("medium");
  const [rating, setRating] = useState<number>(5);
  const [description, setDescription] = useState<string>("");
  const [tagsInput, setTagsInput] = useState<string>("");
  const [reporterName, setReporterName] = useState<string>("User_" + Math.floor(1000 + Math.random() * 9000));
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [success, setSuccess] = useState<boolean>(false);

  // Sync state if coordinates are selected on the map
  const [lat, setLat] = useState<string>("");
  const [lng, setLng] = useState<string>("");

  useEffect(() => {
    if (selectedCoordinates) {
      setLat(selectedCoordinates.lat.toFixed(5));
      setLng(selectedCoordinates.lng.toFixed(5));
      // Auto suggest road name based on approximate sector coordinates
      const suggestedRoad = getApproximateRoadName(selectedCoordinates.lat, selectedCoordinates.lng);
      setRoadName(suggestedRoad);
    }
  }, [selectedCoordinates]);

  // Sync state if AI analysis produces details
  useEffect(() => {
    if (aiAnalysisResult) {
      setHazardType(aiAnalysisResult.potholeDetected ? "pothole" : "uneven");
      setSeverity(aiAnalysisResult.severity);
      setRating(aiAnalysisResult.roadQualityRating);
      setDescription(aiAnalysisResult.description);
      setTagsInput(aiAnalysisResult.tags.join(", "));
    }
  }, [aiAnalysisResult]);

  const getApproximateRoadName = (latitude: number, longitude: number) => {
    // Basic sector mapping to mock coordinate locations for SF
    if (Math.abs(latitude - 37.7749) < 0.005 && Math.abs(longitude - -122.4194) < 0.005) return "Market St";
    if (Math.abs(latitude - 37.7833) < 0.005) return "Geary Blvd";
    if (Math.abs(latitude - 37.773) < 0.005) return "Fell St";
    if (Math.abs(longitude - -122.435) < 0.005) return "Castro St";
    return "Lincoln Blvd";
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lat || !lng || !roadName) return;

    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const parsedReport: Partial<Hazard> = {
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        roadName,
        type: hazardType as any,
        severity: severity as any,
        rating,
        description,
        tags,
        reportedBy: reporterName,
        imageUrl: aiAnalyzedImage,
      };

      await onSubmit(parsedReport);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);

      // Reset fields but keep reporter name
      setRoadName("");
      setDescription("");
      setTagsInput("");
      onClearAISelection();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="road-report-form" className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
      <div className="flex items-center gap-2 mb-4">
        <PlusCircle className="text-amber-500 w-5 h-5" />
        <h3 className="font-bold text-slate-100 tracking-tight">Report Road Cavity / Hazard</h3>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4">
        {/* Row 1: Coordinates (Lat / Lng) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-rose-500" /> Latitude
            </label>
            <input
              type="number"
              step="any"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="e.g. 37.7749"
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-rose-500" /> Longitude
            </label>
            <input
              type="number"
              step="any"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="e.g. -122.4194"
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
            />
          </div>
        </div>

        {/* Tip on map clicking */}
        {!selectedCoordinates && (
          <p className="text-[10px] text-amber-500/80 bg-amber-500/5 border border-amber-500/10 px-2.5 py-1.5 rounded-lg">
            💡 Quick Tip: Click or tap anywhere on the telemetry map above to automatically sync precise coordinates!
          </p>
        )}

        {/* Row 2: Road Name & Hazard Type */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
              Road / Sector Name
            </label>
            <input
              type="text"
              required
              value={roadName}
              onChange={(e) => setRoadName(e.target.value)}
              placeholder="e.g. Market St"
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
              Hazard Category
            </label>
            <select
              value={hazardType}
              onChange={(e) => setHazardType(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
            >
              <option value="pothole">Pothole</option>
              <option value="crack">Surface Crack</option>
              <option value="uneven">Uneven Surface / Ridge</option>
              <option value="debris">Debris / Spillover</option>
              <option value="flooding">Flooding / Water pooling</option>
              <option value="other">Other Hazard</option>
            </select>
          </div>
        </div>

        {/* Row 3: Severity & Rating Slider */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
              Severity Level
            </label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
            >
              <option value="low">Low Impact</option>
              <option value="medium">Medium Risk</option>
              <option value="high">High Danger</option>
              <option value="critical">Critical (Blowout Risk)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1 flex justify-between">
              <span>Road Quality Rating</span>
              <span className="text-amber-400 font-bold font-mono">{rating}/10</span>
            </label>
            <div className="flex items-center gap-2 mt-1">
              <input
                type="range"
                min="1"
                max="10"
                value={rating}
                onChange={(e) => setRating(parseInt(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer h-1 bg-slate-950 rounded-lg appearance-none"
              />
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
            Condition Summary
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Describe the hazard to assist road service crews..."
            className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 placeholder-slate-700 focus:border-amber-500/50 outline-none transition resize-none"
          />
        </div>

        {/* Tags */}
        <div>
          <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5 text-slate-400" /> Alert Tags (Comma Separated)
          </label>
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="e.g. Tire Damage, Slow Down, Right Lane Only"
            className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
          />
        </div>

        {/* Reporter info */}
        <div>
          <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
            Reporter Callsign
          </label>
          <input
            type="text"
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="e.g. RoadPatrol_42"
            className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:border-amber-500/50 outline-none transition"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting || !lat || !lng || !roadName}
          className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${
            !lat || !lng || !roadName
              ? "bg-slate-800 text-slate-500 cursor-not-allowed"
              : submitting
              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 cursor-wait"
              : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/10"
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Broadcasting report...
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4 fill-current rotate-45" /> Broadcast to Live Network
            </>
          )}
        </button>

        {/* Success Alert */}
        <AnimatePresence>
          {success && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-xl p-3 text-[11px] text-center font-semibold"
            >
              🎉 Success! Road report successfully posted to map grid. Other drivers alerted!
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
}
