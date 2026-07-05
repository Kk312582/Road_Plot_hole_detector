import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit for base64 image uploads
app.use(express.json({ limit: "10mb" }));

// Initialize Gemini Client safely
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    console.log("Gemini client successfully initialized.");
  } else {
    console.warn("GEMINI_API_KEY not found in environment. AI features will run in mock fallback mode.");
  }
} catch (error) {
  console.error("Failed to initialize Gemini client:", error);
}

// In-memory hazard store
interface Hazard {
  id: string;
  latitude: number;
  longitude: number;
  roadName: string;
  type: string;
  severity: string;
  rating: number;
  description: string;
  tags: string[];
  reportedBy: string;
  reportedAt: string;
  verificationCount: number;
  imageUrl?: string;
}

// Initial seed hazards (default SF coordinates, we will offset relative to user location in frontend if needed)
let hazards: Hazard[] = [
  {
    id: "h1",
    latitude: 37.7749,
    longitude: -122.4194,
    roadName: "Market St",
    type: "pothole",
    severity: "high",
    rating: 3,
    description: "Deep tire-damaging pothole in the middle lane.",
    tags: ["Pothole", "Tire Damage Risk", "Center Lane"],
    reportedBy: "RoadPatrol_42",
    reportedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    verificationCount: 5,
  },
  {
    id: "h2",
    latitude: 37.7833,
    longitude: -122.4167,
    roadName: "Geary Blvd",
    type: "debris",
    severity: "medium",
    rating: 5,
    description: "Construction gravel scattered across the bus lane.",
    tags: ["Slippery Road", "Debris", "Bus Lane"],
    reportedBy: "CivicGuard_99",
    reportedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    verificationCount: 3,
  },
  {
    id: "h3",
    latitude: 37.7699,
    longitude: -122.4468,
    roadName: "Fell St",
    type: "uneven",
    severity: "low",
    rating: 7,
    description: "Slight asphalt bulge near the bike lane line.",
    tags: ["Uneven Lane", "Bike Lane Hazard"],
    reportedBy: "CycleSafe_SF",
    reportedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    verificationCount: 1,
  },
  {
    id: "h4",
    latitude: 37.7599,
    longitude: -122.4368,
    roadName: "Castro St",
    type: "flooding",
    severity: "critical",
    rating: 2,
    description: "Large water buildup covering half of the right lanes after rain.",
    tags: ["Hydroplane Risk", "Standing Water", "Flooding"],
    reportedBy: "SafetyFirst_2026",
    reportedAt: new Date(Date.now() - 1800000).toISOString(),
    verificationCount: 8,
  }
];

// Endpoint: List all hazards
app.get("/api/hazards", (req, res) => {
  res.json(hazards);
});

// Endpoint: Create a hazard
app.post("/api/hazards", (req, res) => {
  const {
    latitude,
    longitude,
    roadName,
    type,
    severity,
    rating,
    description,
    tags,
    reportedBy,
    imageUrl,
  } = req.body;

  if (!latitude || !longitude || !roadName || !type) {
    return res.status(400).json({ error: "Missing required fields (latitude, longitude, roadName, type)" });
  }

  const newHazard: Hazard = {
    id: `h_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    latitude: parseFloat(latitude),
    longitude: parseFloat(longitude),
    roadName: String(roadName),
    type: String(type),
    severity: severity || "medium",
    rating: Number(rating) || 5,
    description: description || "No description provided",
    tags: Array.isArray(tags) ? tags : [],
    reportedBy: reportedBy || "Anonymous Reporter",
    reportedAt: new Date().toISOString(),
    verificationCount: 1,
    imageUrl,
  };

  hazards.unshift(newHazard);
  res.status(201).json(newHazard);
});

// Endpoint: Verify a hazard
app.post("/api/hazards/:id/verify", (req, res) => {
  const { id } = req.params;
  const hazard = hazards.find((h) => h.id === id);

  if (!hazard) {
    return res.status(404).json({ error: "Hazard report not found" });
  }

  hazard.verificationCount += 1;
  res.json(hazard);
});

// Endpoint: Analyze road / identify pothole via Gemini
app.post("/api/analyze", async (req, res) => {
  const { image, description, fallbackType } = req.body;

  // If Gemini API is not available, return a highly realistic mock analysis response
  if (!ai) {
    console.log("No Gemini API key available. Generating realistic simulated analysis.");
    // Simulate some network delay
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const isPothole = fallbackType === "pothole" || (description && description.toLowerCase().includes("hole"));
    const rating = isPothole ? 3 : 6;
    const severity = isPothole ? "high" : "medium";
    const tags = isPothole 
      ? ["Pothole", "High Impact Hazard", "Asphalt Damage"] 
      : ["Rough Asphalt", "Minor Fissure", "Uneven Surface"];

    return res.json({
      potholeDetected: isPothole,
      roadQualityRating: rating,
      severity,
      tags,
      description: description || "A clear surface depression and fracturing detected on the road asphalt layer, presenting a localized impact hazard."
    });
  }

  try {
    const parts: any[] = [];
    let promptText = "Analyze this road surface condition. You must determine if a pothole (or road cavity/hazard) is present. Rate the quality of the road on a scale of 1 to 10 (1 is dangerous/extremely potholed, 10 is perfectly smooth and newly paved). Generate relevant hazard tags and write a concise descriptive summary of what is seen.";

    if (description) {
      promptText += `\n\nUser description: "${description}"`;
    }

    if (image) {
      // Clean base64 header if present
      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: base64Data,
        },
      });
    }

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { parts },
      config: {
        systemInstruction: "You are an advanced civil engineering road quality inspector and road safety AI. Analyze road conditions, identify potholes (or plot holes as typos for potholes), rate road surface durability (1-10), and output precise alert tags.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            potholeDetected: { 
              type: Type.BOOLEAN, 
              description: "True if a pothole, deep cavity, depression, or severe structural road fracture is present." 
            },
            roadQualityRating: { 
              type: Type.INTEGER, 
              description: "Rating from 1 to 10 where 1 is dangerous/undriveable due to potholes and 10 is pristine, perfectly paved smooth highway." 
            },
            severity: { 
              type: Type.STRING, 
              enum: ["low", "medium", "high", "critical"],
              description: "The emergency severity level of the hazard."
            },
            tags: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING }, 
              description: "Auto-generated warning tags like 'Deep Pothole', 'Sharp Edge', 'Cracked Asphalt', 'Tire Damage Risk', etc. Include 2-4 tags." 
            },
            description: { 
              type: Type.STRING, 
              description: "A professional and precise road safety description summarizing the hazard." 
            }
          },
          required: ["potholeDetected", "roadQualityRating", "severity", "tags", "description"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Empty response text from Gemini API.");
    }

    const parsedResult = JSON.parse(resultText);
    res.json(parsedResult);

  } catch (error) {
    console.error("Gemini analysis failed:", error);
    res.status(500).json({ error: "Failed to perform AI road inspection. " + (error instanceof Error ? error.message : String(error)) });
  }
});

// Setup server integration with Vite or production build
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
