export interface Hazard {
  id: string;
  latitude: number;
  longitude: number;
  roadName: string;
  type: 'pothole' | 'crack' | 'uneven' | 'debris' | 'flooding' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  rating: number; // 1-10 (10 being perfect, 1 being dangerous/undriveable)
  description: string;
  tags: string[];
  reportedBy: string;
  reportedAt: string; // ISO string
  verificationCount: number;
  imageUrl?: string; // base64 or empty
}

export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: number;
}

export interface AnalysisResult {
  potholeDetected: boolean;
  roadQualityRating: number; // 1-10
  severity: 'low' | 'medium' | 'high' | 'critical';
  tags: string[];
  description: string;
}
