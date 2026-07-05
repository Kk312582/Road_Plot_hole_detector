import React, { useState, useRef } from "react";
import { Camera, Image, CheckCircle, AlertTriangle, Cpu, Loader2, Sparkles, HelpCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AnalysisResult } from "../types";

interface RoadAnalyzerProps {
  onAnalysisComplete: (result: AnalysisResult, base64Image?: string) => void;
  selectedLat: number;
  selectedLng: number;
}

export default function RoadAnalyzer({ onAnalysisComplete, selectedLat, selectedLng }: RoadAnalyzerProps) {
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [customDescription, setCustomDescription] = useState<string>("");
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preset sample options so the user can easily test with high-fidelity mock assets or direct triggers
  const presets = [
    {
      id: "preset_pothole",
      label: "Deep Pothole",
      desc: "A severe circular asphalt cavity about 8 inches deep, with sharp jagged crumbling pavement borders.",
      rating: 2,
      type: "pothole",
      imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=400", // Unsplash safe pothole / cracked road URL
    },
    {
      id: "preset_cracks",
      label: "Cracked Asphalt",
      desc: "Extensive networks of spiderweb crocodile cracking across the asphalt surface with minor sagging.",
      rating: 5,
      type: "crack",
      imageUrl: "https://images.unsplash.com/photo-1612240498936-65f5101365d2?auto=format&fit=crop&q=80&w=400", // Unsplash safe asphalt texture
    },
    {
      id: "preset_debris",
      label: "Debris & Gravel",
      desc: "Scattered concrete bricks and loose construction aggregate spillover blocking parts of the lane.",
      rating: 4,
      type: "debris",
      imageUrl: "https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&q=80&w=400", // Construction site debris
    },
    {
      id: "preset_perfect",
      label: "Smooth Highway",
      desc: "Brand new, dark black pristine asphalt paving with bright crisp lane markers and zero surface defects.",
      rating: 10,
      type: "other",
      imageUrl: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=400", // Safe smooth roadway
    }
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedImage(reader.result as string);
      setAnalysisResult(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const selectPreset = (preset: typeof presets[0]) => {
    setUploadedImage(preset.imageUrl);
    setCustomDescription(preset.desc);
    setAnalysisResult(null);
    setError(null);
  };

  const runAnalysis = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      // Determine if image is base64 or a standard URL
      const isBase64 = uploadedImage && uploadedImage.startsWith("data:image");
      const imagePayload = isBase64 ? uploadedImage : null;

      // Find selected preset if we are analyzing a non-base64 preset image
      const matchedPreset = presets.find(p => p.imageUrl === uploadedImage);

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: imagePayload,
          description: customDescription || (matchedPreset ? matchedPreset.desc : ""),
          fallbackType: matchedPreset ? matchedPreset.type : "pothole",
        }),
      });

      if (!response.ok) {
        throw new Error("Analysis request failed. Please verify API configurations.");
      }

      const result: AnalysisResult = await response.json();
      setAnalysisResult(result);
      onAnalysisComplete(result, isBase64 ? uploadedImage : undefined);

    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "An error occurred during AI analysis.");
    } finally {
      setAnalyzing(false);
    }
  };

  const clearInspector = () => {
    setUploadedImage(null);
    setCustomDescription("");
    setAnalysisResult(null);
    setError(null);
  };

  return (
    <div id="ai-road-analyzer" className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-full">
      {/* Header section */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-amber-500" />
          <h3 className="font-bold text-slate-100 tracking-tight">AI Pothole & Road Analyzer</h3>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-semibold font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>GEMINI 3.5 AI</span>
        </div>
      </div>

      <p className="text-xs text-slate-400 mb-4 leading-relaxed">
        Upload a picture of a road defect or choose a preset surface to analyze. Gemini will automatically detect potholes, calculate the road quality rating, and auto-tag hazard parameters.
      </p>

      {/* Preset selections */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {presets.map((preset) => (
          <button
            key={preset.id}
            onClick={() => selectPreset(preset)}
            className={`flex flex-col items-center p-2 rounded-xl border text-center transition ${
              uploadedImage === preset.imageUrl
                ? "bg-amber-500/10 border-amber-500 text-amber-300"
                : "bg-slate-950/40 border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="w-full h-12 rounded-lg overflow-hidden mb-1.5 bg-slate-800">
              <img src={preset.imageUrl} alt={preset.label} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <span className="text-[11px] font-semibold">{preset.label}</span>
          </button>
        ))}
      </div>

      {/* Input zone */}
      <div className="flex-1 flex flex-col justify-between gap-4">
        <div className="relative border-2 border-dashed border-slate-800 rounded-xl p-4 bg-slate-950/50 flex flex-col items-center justify-center min-h-[140px] text-center">
          {uploadedImage ? (
            <div className="relative w-full h-36 rounded-lg overflow-hidden bg-slate-900 border border-slate-800">
              <img src={uploadedImage} alt="Road sample preview" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              <button
                onClick={clearInspector}
                className="absolute top-2 right-2 px-2 py-1 bg-slate-950/80 hover:bg-slate-950 border border-slate-800 rounded-md text-[10px] font-bold text-rose-400 transition"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mb-2">
                <Image className="w-5 h-5" />
              </div>
              <p className="text-xs text-slate-300 font-medium mb-1">Drag and drop road image here</p>
              <button
                onClick={triggerFileSelect}
                className="text-[10px] text-amber-400 hover:text-amber-300 underline font-semibold cursor-pointer"
              >
                or browse local files
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Custom text description */}
        <div>
          <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">
            Visual Description overrides (Optional)
          </label>
          <input
            type="text"
            value={customDescription}
            onChange={(e) => setCustomDescription(e.target.value)}
            placeholder="e.g. Sharp curb cutout, water-filled lane cavity..."
            className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 focus:border-amber-500/50 rounded-xl text-slate-200 placeholder-slate-600 outline-none transition"
          />
        </div>

        {/* Action Button */}
        <button
          onClick={runAnalysis}
          disabled={analyzing || !uploadedImage}
          className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${
            !uploadedImage
              ? "bg-slate-800 text-slate-500 cursor-not-allowed"
              : analyzing
              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 cursor-wait"
              : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/10"
          }`}
        >
          {analyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Analyzing surface via Gemini...
            </>
          ) : (
            <>
              <Cpu className="w-4 h-4" /> Run AI Road Inspection
            </>
          )}
        </button>

        {/* Error message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-3 text-[11px] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Inspection failed: </span>
                {error}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI Results Output display */}
        <AnimatePresence>
          {analysisResult && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0 }}
              className="bg-slate-950 border border-slate-800/80 rounded-xl p-4 flex flex-col gap-3 mt-1 overflow-hidden"
            >
              <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">AI Diagnosis</span>
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  analysisResult.potholeDetected 
                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" 
                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                }`}>
                  {analysisResult.potholeDetected ? "POTHOLE IDENTIFIED" : "NO ACTIVE POTHOLE"}
                </span>
              </div>

              <div className="flex gap-4 items-center">
                {/* Score Dial */}
                <div className="flex flex-col items-center justify-center w-14 h-14 rounded-full border-2 border-slate-800 bg-slate-900 shrink-0">
                  <span className={`text-lg font-black ${
                    analysisResult.roadQualityRating <= 3 
                      ? "text-rose-500" 
                      : analysisResult.roadQualityRating <= 6 
                      ? "text-amber-500" 
                      : "text-emerald-500"
                  }`}>
                    {analysisResult.roadQualityRating}
                  </span>
                  <span className="text-[8px] text-slate-500 font-mono">Rating</span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">Severity:</span>
                    <span className={`text-[10px] font-bold uppercase ${
                      analysisResult.severity === "critical" || analysisResult.severity === "high" 
                        ? "text-rose-400" 
                        : "text-amber-400"
                    }`}>
                      {analysisResult.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed italic">
                    "{analysisResult.description}"
                  </p>
                </div>
              </div>

              {/* Tag alerts */}
              <div className="flex flex-wrap gap-1 border-t border-slate-900 pt-2.5">
                {analysisResult.tags.map((tag, idx) => (
                  <span key={idx} className="text-[10px] font-mono bg-slate-900 text-slate-300 px-2 py-0.5 rounded-md border border-slate-800">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="text-[9px] text-amber-400 font-medium flex items-center gap-1 bg-amber-500/5 px-2.5 py-1.5 rounded-lg border border-amber-500/10">
                <CheckCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Inspection complete. Auto-tags and quality details synced to report card below.</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
