import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Sparkles, Upload, Camera, ShieldAlert, CheckCircle2, AlertTriangle,
  Wrench, Scale, FileText, Settings, LayoutGrid, Search, Trash2,
  Printer, Download, RefreshCw, Send, ChevronRight, Eye, Compass,
  HelpCircle, Stethoscope, Layers, Maximize2, RotateCcw, Sun, Moon,
  Sliders, Cpu, Leaf, DollarSign, Clock, Info, X, Plus, ArrowRight,
  Zap, Check, Copy, ExternalLink, Activity, Box, ShieldCheck,
  Image as ImageIcon, MessageSquare, Save, Filter, ChevronDown,
  AlertOctagon, Award, Sparkle
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE INITIALIZATION (OUTSIDE COMPONENT - STRICT RULES)
// ============================================================================
const appId = typeof __app_id !== 'undefined' ? __app_id : 'project-genesis-repair-v1';
let firebaseApp = null;
let auth = null;
let db = null;
let firebaseInitError = null;

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = typeof __firebase_config === 'string'
      ? JSON.parse(__firebase_config)
      : __firebase_config;
    firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  firebaseInitError = err?.message || 'Cloud storage configuration unavailable.';
}

// ============================================================================
// 2. CONSTANTS, CURRENCIES, CATEGORIES & GEMINI SCHEMA
// ============================================================================
const CATEGORIES = [
  'Auto-Detect',
  'Electronics',
  'Home Appliances',
  'Furniture & Wood',
  'Mechanical & Tools',
  'Automotive',
  'Plumbing & Fixtures',
  'Textiles / Gear',
  'Other'
];

const QUICK_SYMPTOMS = [
  'Cracked / Broken',
  "Won't Power On",
  'Leaking',
  'Overheating',
  'Strange Noise',
  'Loose Part',
  'Swollen Battery',
  'Error Code'
];

const REPAIR_STATUSES = [
  'Diagnosed',
  'In Progress',
  'Parts Ordered',
  'Repaired',
  'Replaced'
];

const CURRENCIES = {
  USD: { symbol: '$', rate: 1, label: 'USD ($)' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€)' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£)' },
  INR: { symbol: '₹', rate: 84.5, label: 'INR (₹)' }
};

const PIPELINE_STAGES = [
  { id: 1, key: 'INPUT', label: 'Input Validation', desc: 'Processing image & symptom telemetry' },
  { id: 2, key: 'RECOGNITION', label: 'Object Recognition', desc: 'Identifying model, class & visual cues' },
  { id: 3, key: 'ANALYSIS', label: 'Damage Analysis', desc: 'Isolating defects & affected zones' },
  { id: 4, key: 'DIAGNOSIS', label: 'Causal Reasoning', desc: 'Evaluating hypotheses & safety hazards' },
  { id: 5, key: 'RECOMMENDATION', label: 'Feasibility & Cost', desc: 'Estimating repairability & next steps' },
  { id: 6, key: 'REPORT', label: 'Technical Report', desc: 'Compiling 12-section engineering brief' }
];

const DIAGNOSIS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    objectIdentification: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        category: { type: 'STRING' },
        type: { type: 'STRING' },
        brandOrModel: { type: 'STRING' },
        confidenceNote: { type: 'STRING' }
      },
      required: ['name', 'category', 'type', 'brandOrModel', 'confidenceNote']
    },
    imageQuality: {
      type: 'OBJECT',
      properties: {
        qualityRating: { type: 'STRING' },
        limitations: { type: 'ARRAY', items: { type: 'STRING' } }
      },
      required: ['qualityRating', 'limitations']
    },
    directVisualObservations: {
      type: 'ARRAY',
      items: { type: 'STRING' }
    },
    diagnosticHypotheses: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          cause: { type: 'STRING' },
          likelihood: { type: 'STRING' },
          reasoning: { type: 'STRING' }
        },
        required: ['cause', 'likelihood', 'reasoning']
      }
    },
    affectedComponents: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          role: { type: 'STRING' },
          suspectedCondition: { type: 'STRING' },
          riskLevel: { type: 'STRING' },
          schematicZone: { type: 'STRING' }
        },
        required: ['name', 'role', 'suspectedCondition', 'riskLevel', 'schematicZone']
      }
    },
    severity: { type: 'STRING' },
    confidenceScore: { type: 'INTEGER' },
    confidenceExplanation: { type: 'STRING' },
    safetyAssessment: {
      type: 'OBJECT',
      properties: {
        isHazardous: { type: 'BOOLEAN' },
        hazardTypes: { type: 'ARRAY', items: { type: 'STRING' } },
        stopUsingImmediately: { type: 'BOOLEAN' },
        warnings: { type: 'ARRAY', items: { type: 'STRING' } },
        diyAllowed: { type: 'BOOLEAN' },
        safetySummary: { type: 'STRING' }
      },
      required: ['isHazardous', 'hazardTypes', 'stopUsingImmediately', 'warnings', 'diyAllowed', 'safetySummary']
    },
    missingInformation: {
      type: 'ARRAY',
      items: { type: 'STRING' }
    },
    contextualFollowUpQuestions: {
      type: 'ARRAY',
      items: { type: 'STRING' }
    },
    repairFeasibility: {
      type: 'OBJECT',
      properties: {
        rating: { type: 'STRING' },
        summary: { type: 'STRING' },
        estimatedTimeRange: { type: 'STRING' },
        toolsTypicallyNeeded: { type: 'ARRAY', items: { type: 'STRING' } }
      },
      required: ['rating', 'summary', 'estimatedTimeRange', 'toolsTypicallyNeeded']
    },
    costEstimates: {
      type: 'OBJECT',
      properties: {
        sufficientData: { type: 'BOOLEAN' },
        repairCostLowUSD: { type: 'NUMBER' },
        repairCostHighUSD: { type: 'NUMBER' },
        replacementCostLowUSD: { type: 'NUMBER' },
        replacementCostHighUSD: { type: 'NUMBER' },
        costDisclaimer: { type: 'STRING' }
      },
      required: ['sufficientData', 'repairCostLowUSD', 'repairCostHighUSD', 'replacementCostLowUSD', 'replacementCostHighUSD', 'costDisclaimer']
    },
    recommendedNextSteps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          stepTitle: { type: 'STRING' },
          detail: { type: 'STRING' },
          isSafetyStep: { type: 'BOOLEAN' }
        },
        required: ['stepTitle', 'detail', 'isSafetyStep']
      }
    },
    professionalAssistance: {
      type: 'OBJECT',
      properties: {
        specialistType: { type: 'STRING' },
        whatToAskTechnician: { type: 'ARRAY', items: { type: 'STRING' } },
        typicalServiceChannel: { type: 'STRING' }
      },
      required: ['specialistType', 'whatToAskTechnician', 'typicalServiceChannel']
    },
    environmentalNote: { type: 'STRING' }
  },
  required: [
    'objectIdentification', 'imageQuality', 'directVisualObservations',
    'diagnosticHypotheses', 'affectedComponents', 'severity',
    'confidenceScore', 'confidenceExplanation', 'safetyAssessment',
    'missingInformation', 'contextualFollowUpQuestions', 'repairFeasibility',
    'costEstimates', 'recommendedNextSteps', 'professionalAssistance',
    'environmentalNote'
  ]
};

// ============================================================================
// 3. GEMINI API CLIENT WITH EXPONENTIAL BACKOFF
// ============================================================================
const GEMINI_MODEL = 'gemini-3-flash-preview';
const GEMINI_API_KEY = '';

async function fetchGeminiWithRetry(payload, maxRetries = 3) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
          await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
          continue;
        }
        throw new Error(`AI service returned status ${response.status}${errBody ? `: ${errBody.slice(0, 180)}` : ''}`);
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('AI service returned an empty or incomplete response.');
      }
      return text;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
      }
    }
  }
  throw lastError || new Error('Unable to reach AI diagnostic engine.');
}

async function runStructuredDiagnosis({ imageBase64, category, description, symptoms, qaHistory = [] }) {
  const hasImage = Boolean(imageBase64);
  const systemPrompt = `You are PROJECT GENESIS, a principal repair diagnostics engineer and computer vision specialist.
Your mission is to provide honest, structured, safety-first physical repair diagnostics.

CRITICAL EPISTEMIC & SAFETY RULES:
1. NEVER fabricate visual observations. If no image is provided, directVisualObservations MUST contain ["No photograph provided — text-only assessment based on user description"] and confidenceScore MUST be capped at <= 60.
2. Strictly separate what is directly visible in the photograph (directVisualObservations) from what is hypothesized (diagnosticHypotheses).
3. SAFETY FIRST: If the object involves swollen/damaged lithium batteries, exposed mains electricity, pressurized steam/boilers, gas lines, structural load-bearing failure, or hazardous chemicals:
   - Set safetyAssessment.isHazardous = true, stopUsingImmediately = true, diyAllowed = false.
   - NEVER provide hazardous DIY disassembly or repair steps. Recommend safe isolation and qualified professional service.
   - Always note that a photograph alone cannot certify an object as safe.
4. schematicZone for each affectedComponent MUST be one of: "outer_shell", "core_internal", "joint_connector", "power_module", "display_interface".
5. severity MUST be one of: "Low", "Moderate", "High", "Critical / Safety Hazard".
6. likelihood MUST be one of: "High", "Medium", "Low".
7. riskLevel MUST be one of: "Low", "Moderate", "High", "Critical".
8. repairFeasibility.rating MUST be one of: "DIY Friendly", "Intermediate DIY", "Professional Recommended", "Do Not DIY — Safety Risk", "Likely Beyond Economical Repair".
9. Provide realistic, non-binding USD cost ranges only if sufficient info exists (otherwise set sufficientData = false and costs to 0).
10. contextualFollowUpQuestions must be 3 to 5 specific, sharp diagnostic questions tailored to this exact object and damage.`;

  const qaBlock = qaHistory.length > 0
    ? `\n\nFOLLOW-UP Q&A TRANSCRIPT (Incorporate these new user answers to refine hypotheses, confidenceScore, and recommendations):\n${qaHistory.map(m => `${m.role === 'user' ? 'USER' : 'ASSISTANT'}: ${m.text}`).join('\n')}`
    : '';

  const userPrompt = `Perform a comprehensive repair diagnostic assessment.
Selected Category: ${category}
Selected Symptom Tags: ${symptoms.length ? symptoms.join(', ') : 'None specified'}
User Problem Description: ${description || 'No text description provided.'}${qaBlock}

Return strictly valid JSON matching the required schema.`;

  const parts = [{ text: userPrompt }];
  if (hasImage) {
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: cleanBase64
      }
    });
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: DIAGNOSIS_RESPONSE_SCHEMA
    }
  };

  const rawText = await fetchGeminiWithRetry(payload);
  try {
    return JSON.parse(rawText);
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Diagnostic engine returned malformed JSON. Please retry.');
  }
}

async function runContextualChat({ diagnosis, history, userMessage }) {
  const systemPrompt = `You are the PROJECT GENESIS Interactive Diagnostic Assistant.
You are helping a user diagnose and safely address a damaged object.
Current Diagnostic Context:
- Object: ${diagnosis?.objectIdentification?.name || 'Unknown'} (${diagnosis?.objectIdentification?.category || 'General'})
- Severity: ${diagnosis?.severity || 'Unknown'}
- Confidence: ${diagnosis?.confidenceScore ?? 0}%
- Hazardous: ${diagnosis?.safetyAssessment?.isHazardous ? 'YES - SAFETY PRIORITY' : 'No known acute hazard'}
- Visual Observations: ${(diagnosis?.directVisualObservations || []).join('; ')}
- Current Hypotheses: ${(diagnosis?.diagnosticHypotheses || []).map(h => `${h.cause} (${h.likelihood})`).join('; ')}

RULES:
- Be concise, warm, technically sharp, and structured (use short paragraphs or bullet points).
- Incorporate the user's new answer into your reasoning.
- If there is any electrical, battery, pressurized, gas, or structural hazard, prioritize safety and refuse unsafe DIY instructions.
- Ask 1 helpful, specific follow-up question if more clarity would improve the diagnosis, or suggest clicking "Synthesize Q&A & Refine Diagnosis" when enough new info has been gathered.`;

  const contents = [
    ...history.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    })),
    { role: 'user', parts: [{ text: userMessage }] }
  ];

  const payload = {
    contents,
    systemInstruction: { parts: [{ text: systemPrompt }] }
  };

  return await fetchGeminiWithRetry(payload);
}

// ============================================================================
// 4. IMAGE COMPRESSION & DEMO SCENARIO CANVAS GENERATOR
// ============================================================================
function compressImageFile(file, maxDim = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const fullDataUrl = canvas.toDataURL('image/jpeg', quality);

        // Lightweight thumbnail for Firestore (<= 360px)
        const thumbScale = Math.min(1, 360 / Math.max(img.width, img.height));
        const tw = Math.round(img.width * thumbScale);
        const th = Math.round(img.height * thumbScale);
        const tCanvas = document.createElement('canvas');
        tCanvas.width = tw;
        tCanvas.height = th;
        tCanvas.getContext('2d').drawImage(img, 0, 0, tw, th);
        const thumbDataUrl = tCanvas.toDataURL('image/jpeg', 0.68);

        resolve({ fullDataUrl, thumbDataUrl, width: w, height: h });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function generateDemoScenarioImage(scenarioId) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  // Studio workbench backdrop
  const bg = ctx.createLinearGradient(0, 0, 960, 640);
  bg.addColorStop(0, '#1e2430');
  bg.addColorStop(1, '#0f131a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 640);

  // Subtle surface grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 960; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 640); ctx.stroke();
  }
  for (let y = 0; y < 640; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(960, y); ctx.stroke();
  }

  if (scenarioId === 'laptop_hinge') {
    // Aluminum Laptop Base
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath();
    ctx.roundRect(140, 420, 680, 38, 10);
    ctx.fill();
    ctx.fillStyle = '#6f7887';
    ctx.fillRect(160, 444, 640, 14);

    // Tilted Display Lid
    ctx.save();
    ctx.translate(180, 420);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#242933';
    ctx.beginPath();
    ctx.roundRect(0, -320, 600, 320, 14);
    ctx.fill();

    // Screen area with backlight bleed & crack
    const scr = ctx.createLinearGradient(20, -300, 580, -20);
    scr.addColorStop(0, '#101827');
    scr.addColorStop(1, '#1e293b');
    ctx.fillStyle = scr;
    ctx.fillRect(22, -298, 556, 276);

    // Separated Bezel on bottom-right hinge
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(470, -10);
    ctx.lineTo(605, -28);
    ctx.lineTo(605, 8);
    ctx.lineTo(470, 8);
    ctx.closePath();
    ctx.fill();

    // Exposed metallic hinge bracket
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(510, -22, 65, 22);
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(528, -11, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(556, -11, 4, 0, Math.PI * 2); ctx.fill();

    // Spiderweb glass crack radiating from right hinge
    ctx.strokeStyle = 'rgba(226,232,240,0.85)';
    ctx.lineWidth = 2.2;
    const rays = [
      [525, -18, 430, -140], [525, -18, 490, -210],
      [525, -18, 360, -85], [525, -18, 565, -170],
      [485, -80, 445, -70], [460, -110, 505, -135]
    ];
    rays.forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });

    // Vertical LCD artifact lines near crack
    ctx.fillStyle = 'rgba(56,189,248,0.45)';
    ctx.fillRect(518, -298, 4, 276);
    ctx.fillStyle = 'rgba(244,63,94,0.45)';
    ctx.fillRect(526, -298, 3, 276);
    ctx.restore();
  } else if (scenarioId === 'espresso_leak') {
    // Stainless Espresso Machine Body
    const steel = ctx.createLinearGradient(250, 90, 710, 520);
    steel.addColorStop(0, '#cbd5e1');
    steel.addColorStop(0.5, '#94a3b8');
    steel.addColorStop(1, '#475569');
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.roundRect(260, 100, 440, 420, 20);
    ctx.fill();

    // Pressure Gauge
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(480, 190, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(480, 190, 38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(480, 190); ctx.lineTo(506, 172); ctx.stroke();

    // Grouphead & Portafilter
    ctx.fillStyle = '#334155';
    ctx.fillRect(410, 270, 140, 52);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(425, 322, 110, 42);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(535, 334, 150, 18);

    // Mineral scale buildup around grouphead gasket
    ctx.fillStyle = 'rgba(241,245,249,0.75)';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc(425 + i * 6.5, 322 + (i % 3) * 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water leak stream & puddle
    ctx.strokeStyle = 'rgba(186,230,253,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(432, 326); ctx.quadraticCurveTo(426, 405, 434, 495); ctx.stroke();
    ctx.fillStyle = 'rgba(125,211,252,0.45)';
    ctx.beginPath(); ctx.ellipse(455, 515, 115, 22, 0, 0, Math.PI * 2); ctx.fill();

    // Steam plume
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(395, 310, 34, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(365, 285, 46, 0, Math.PI * 2); ctx.fill();
  } else {
    // Swollen Cordless Drill Battery Pack (Safety Override Demo)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(230, 190, 500, 270, 26);
    ctx.fill();

    // Bulging yellow/amber industrial casing seam split open
    const casing = ctx.createLinearGradient(240, 200, 720, 450);
    casing.addColorStop(0, '#f59e0b');
    casing.addColorStop(1, '#b45309');
    ctx.fillStyle = casing;
    ctx.beginPath();
    ctx.moveTo(250, 220);
    ctx.quadraticCurveTo(480, 155, 710, 220);
    ctx.lineTo(710, 430);
    ctx.quadraticCurveTo(480, 470, 250, 430);
    ctx.closePath();
    ctx.fill();

    // Split seam revealing swollen silver Li-Ion pouch / cell
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(480, 325, 190, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    const cell = ctx.createLinearGradient(320, 290, 640, 360);
    cell.addColorStop(0, '#cbd5e1');
    cell.addColorStop(0.5, '#64748b');
    cell.addColorStop(1, '#334155');
    ctx.fillStyle = cell;
    ctx.beginPath();
    ctx.ellipse(480, 325, 165, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scorch / thermal discoloration
    const burn = ctx.createRadialGradient(540, 315, 5, 540, 315, 75);
    burn.addColorStop(0, 'rgba(15,23,42,0.9)');
    burn.addColorStop(0.6, 'rgba(127,29,29,0.55)');
    burn.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = burn;
    ctx.beginPath(); ctx.arc(540, 315, 75, 0, Math.PI * 2); ctx.fill();

    // Voltage label
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('20V MAX  5.0Ah  LI-ION', 310, 255);
  }

  // Subtle corner stamp
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '600 13px monospace';
  ctx.fillText('SAMPLE DIAGNOSTIC INPUT • PROJECT GENESIS', 28, 612);

  const fullDataUrl = canvas.toDataURL('image/jpeg', 0.88);
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 360;
  tCanvas.height = 240;
  tCanvas.getContext('2d').drawImage(canvas, 0, 0, 360, 240);
  const thumbDataUrl = tCanvas.toDataURL('image/jpeg', 0.7);
  return { fullDataUrl, thumbDataUrl };
}

const DEMO_SCENARIOS = [
  {
    id: 'laptop_hinge',
    title: 'Cracked Laptop Hinge & Bezel',
    category: 'Electronics',
    symptoms: ['Cracked / Broken', 'Loose Part'],
    description: 'Right display hinge snapped while opening the lid. The plastic bezel separated near the corner, glass cracked outward from the hinge, and two thin colored vertical lines appeared on the right side of the screen. Laptop still boots.',
    badge: 'Structural / Display'
  },
  {
    id: 'espresso_leak',
    title: 'Espresso Grouphead Steam Leak',
    category: 'Home Appliances',
    symptoms: ['Leaking', 'Strange Noise'],
    description: 'Home espresso machine leaks hot water and hisses steam around the grouphead collar whenever brewing pressure rises above 6 bar. White chalky mineral buildup is visible around the portafilter ring.',
    badge: 'Pressurized / Seal'
  },
  {
    id: 'swollen_battery',
    title: 'Swollen 20V Drill Battery Pack',
    category: 'Mechanical & Tools',
    symptoms: ['Swollen Battery', 'Overheating', 'Cracked / Broken'],
    description: '20V lithium-ion cordless drill battery pack became very warm during charging, the outer yellow plastic seam split open, and an internal silver cell is visibly bulging with a dark scorch mark.',
    badge: 'Safety Override Demo'
  }
];

// ============================================================================
// 5. THREE.JS LOADER & INTERACTIVE 3D SPATIAL INSPECTION VIEWER
// ============================================================================
function useThreeJS() {
  const [ready, setReady] = useState(typeof window !== 'undefined' && Boolean(window.THREE));
  useEffect(() => {
    if (window.THREE) {
      setReady(true);
      return;
    }
    const existing = document.querySelector('script[data-threejs="r128"]');
    if (existing) {
      existing.addEventListener('load', () => setReady(true));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.async = true;
    script.dataset.threejs = 'r128';
    script.onload = () => setReady(true);
    document.head.appendChild(script);
  }, []);
  return ready;
}

const RISK_COLORS = {
  Low: 0x10b981,
  Moderate: 0xf59e0b,
  High: 0xf97316,
  Critical: 0xef4444
};

function SpatialInspection3D({ category, affectedComponents = [], darkMode, reducedMotion }) {
  const threeReady = useThreeJS();
  const mountRef = useRef(null);
  const [explode, setExplode] = useState(25);
  const [xray, setXray] = useState(false);
  const [selectedZone, setSelectedZone] = useState(null);
  const stateRef = useRef({ explode: 25, xray: false, rotX: 0.38, rotY: 0.55, zoom: 5.4, selectedZone: null });

  useEffect(() => {
    stateRef.current.explode = explode;
    stateRef.current.xray = xray;
    stateRef.current.selectedZone = selectedZone;
  }, [explode, xray, selectedZone]);

  const zoneRiskMap = useMemo(() => {
    const map = {};
    const order = { Low: 1, Moderate: 2, High: 3, Critical: 4 };
    affectedComponents.forEach(c => {
      const z = c.schematicZone || 'core_internal';
      if (!map[z] || (order[c.riskLevel] || 0) > (order[map[z].riskLevel] || 0)) {
        map[z] = c;
      }
    });
    return map;
  }, [affectedComponents]);

  useEffect(() => {
    if (!threeReady || !mountRef.current) return;
    const THREE = window.THREE;
    const container = mountRef.current;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 0.8, stateRef.current.zoom);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, darkMode ? 0.7 : 0.95);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0x93c5fd, 1.25);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rimLight.position.set(-5, -3, -5);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Determine assembly archetype from category
    const catLower = (category || '').toLowerCase();
    const archetype = catLower.includes('electronic') ? 'electronics'
      : catLower.includes('appliance') || catLower.includes('plumbing') ? 'appliance'
      : catLower.includes('tool') || catLower.includes('auto') || catLower.includes('mech') ? 'tool'
      : 'general';

    const parts = [];
    const addZonePart = (zone, geometry, basePos, explodeVec, defaultColor) => {
      const comp = zoneRiskMap[zone];
      const color = comp ? (RISK_COLORS[comp.riskLevel] || defaultColor) : defaultColor;
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.25,
        roughness: 0.22,
        transparent: true,
        opacity: comp ? 0.88 : 0.65,
        clearcoat: 0.8
      });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(...basePos);
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })
      );
      mesh.add(wire);
      rootGroup.add(mesh);
      parts.push({ zone, mesh, basePos, explodeVec, hasIssue: Boolean(comp), baseColor: color });
    };

    if (archetype === 'electronics') {
      addZonePart('outer_shell', new THREE.BoxGeometry(2.6, 0.14, 1.8), [0, -0.55, 0], [0, -0.7, 0], 0x64748b);
      addZonePart('core_internal', new THREE.BoxGeometry(2.2, 0.08, 1.45), [0, -0.36, 0], [0, -0.15, 0], 0x0ea5e9);
      addZonePart('power_module', new THREE.BoxGeometry(1.5, 0.1, 0.55), [0, -0.25, 0.42], [0, 0.1, 0.85], 0x6366f1);
      addZonePart('joint_connector', new THREE.CylinderGeometry(0.1, 0.1, 2.2, 16), [0, -0.22, -0.82], [0, 0.2, -0.75], 0x94a3b8);
      parts[parts.length - 1].mesh.rotation.z = Math.PI / 2;
      addZonePart('display_interface', new THREE.BoxGeometry(2.55, 1.65, 0.1), [0, 0.6, -0.86], [0, 0.95, -0.5], 0x38bdf8);
    } else if (archetype === 'appliance') {
      addZonePart('outer_shell', new THREE.CylinderGeometry(1.05, 1.15, 2.1, 28, 1, true), [0, 0, 0], [0, 0.6, 0], 0x64748b);
      addZonePart('core_internal', new THREE.CylinderGeometry(0.65, 0.65, 1.3, 24), [0, -0.1, 0], [0, 0, 0], 0x0ea5e9);
      addZonePart('power_module', new THREE.BoxGeometry(1.2, 0.35, 1.2), [0, -0.95, 0], [0, -0.95, 0], 0x6366f1);
      addZonePart('joint_connector', new THREE.TorusGeometry(0.55, 0.11, 14, 28), [0, 0.55, 0.65], [0, 0.4, 0.95], 0x94a3b8);
      addZonePart('display_interface', new THREE.BoxGeometry(0.95, 0.42, 0.16), [0, 0.72, 1.05], [0, 0.7, 0.85], 0x38bdf8);
    } else if (archetype === 'tool') {
      addZonePart('outer_shell', new THREE.BoxGeometry(2.1, 0.85, 0.9), [0, 0.35, 0], [0, 0.75, 0], 0x64748b);
      addZonePart('core_internal', new THREE.CylinderGeometry(0.32, 0.32, 1.4, 20), [0, 0.35, 0], [0, 0.15, 0], 0x0ea5e9);
      parts[parts.length - 1].mesh.rotation.z = Math.PI / 2;
      addZonePart('joint_connector', new THREE.CylinderGeometry(0.24, 0.32, 0.65, 18), [1.3, 0.35, 0], [0.9, 0.15, 0], 0x94a3b8);
      parts[parts.length - 1].mesh.rotation.z = Math.PI / 2;
      addZonePart('power_module', new THREE.BoxGeometry(1.25, 0.52, 0.85), [-0.35, -0.75, 0], [-0.2, -0.95, 0], 0xf59e0b);
      addZonePart('display_interface', new THREE.BoxGeometry(0.45, 0.65, 0.52), [-0.35, -0.2, 0], [-0.2, -0.35, 0.65], 0x38bdf8);
    } else {
      addZonePart('outer_shell', new THREE.BoxGeometry(2.0, 1.4, 1.2), [0, 0, 0], [0, 0.75, 0], 0x64748b);
      addZonePart('core_internal', new THREE.OctahedronGeometry(0.55, 0), [0, 0, 0], [0, 0, 0], 0x0ea5e9);
      addZonePart('joint_connector', new THREE.TorusGeometry(0.85, 0.08, 12, 32), [0, 0, 0], [0, 0, 0.85], 0x94a3b8);
      addZonePart('power_module', new THREE.BoxGeometry(1.1, 0.28, 0.8), [0, -0.82, 0], [0, -0.85, 0], 0x6366f1);
      addZonePart('display_interface', new THREE.BoxGeometry(1.2, 0.65, 0.08), [0, 0.1, 0.72], [0, 0.2, 0.95], 0x38bdf8);
    }

    // Pointer orbit interaction
    let dragging = false;
    let prevX = 0;
    let prevY = 0;

    const onDown = (e) => {
      dragging = true;
      prevX = e.clientX || e.touches?.[0]?.clientX || 0;
      prevY = e.clientY || e.touches?.[0]?.clientY || 0;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const cx = e.clientX || e.touches?.[0]?.clientX || 0;
      const cy = e.clientY || e.touches?.[0]?.clientY || 0;
      stateRef.current.rotY += (cx - prevX) * 0.009;
      stateRef.current.rotX = Math.max(-1.2, Math.min(1.2, stateRef.current.rotX + (cy - prevY) * 0.009));
      prevX = cx;
      prevY = cy;
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e) => {
      e.preventDefault();
      stateRef.current.zoom = Math.max(3.2, Math.min(9, stateRef.current.zoom + e.deltaY * 0.004));
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    dom.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let rafId;
    let t = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      t += 0.02;
      if (!dragging && !reducedMotion) {
        stateRef.current.rotY += 0.003;
      }
      rootGroup.rotation.y = stateRef.current.rotY;
      rootGroup.rotation.x = stateRef.current.rotX;
      camera.position.z += (stateRef.current.zoom - camera.position.z) * 0.1;

      const factor = stateRef.current.explode / 100;
      parts.forEach(p => {
        p.mesh.position.x = p.basePos[0] + p.explodeVec[0] * factor;
        p.mesh.position.y = p.basePos[1] + p.explodeVec[1] * factor;
        p.mesh.position.z = p.basePos[2] + p.explodeVec[2] * factor;

        const isSelected = stateRef.current.selectedZone === p.zone;
        p.mesh.material.wireframe = stateRef.current.xray;
        p.mesh.material.opacity = stateRef.current.xray
          ? 0.45
          : isSelected ? 0.98 : p.hasIssue ? 0.85 : 0.48;

        if (p.hasIssue && !reducedMotion) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.5);
          p.mesh.material.emissive = new THREE.Color(p.baseColor);
          p.mesh.material.emissiveIntensity = isSelected ? 0.65 : 0.25 + pulse * 0.25;
        } else {
          p.mesh.material.emissiveIntensity = isSelected ? 0.45 : 0;
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      dom.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [threeReady, category, zoneRiskMap, darkMode, reducedMotion]);

  const activeComp = selectedZone ? zoneRiskMap[selectedZone] : null;

  return (
    <div className="liquid-glass rounded-3xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl liquid-pill flex items-center justify-center text-sky-400">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Spatial Inspection Viewer</h3>
            <p className="text-xs opacity-65">Illustrative 3D Component Schematic • Drag to orbit</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setXray(v => !v)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              xray ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40' : 'liquid-pill opacity-80 hover:opacity-100'
            }`}
          >
            {xray ? 'X-Ray On' : 'X-Ray'}
          </button>
          <button
            onClick={() => {
              stateRef.current.rotX = 0.38;
              stateRef.current.rotY = 0.55;
              stateRef.current.zoom = 5.4;
              setExplode(25);
              setSelectedZone(null);
            }}
            className="p-1.5 rounded-full liquid-pill opacity-80 hover:opacity-100"
            title="Reset 3D View"
            aria-label="Reset 3D View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative h-64 sm:h-72 rounded-2xl overflow-hidden border border-white/10 bg-black/20">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        {!threeReady && (
          <div className="absolute inset-0 flex items-center justify-center text-xs opacity-70">
            Initializing 3D spatial engine...
          </div>
        )}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-medium liquid-pill backdrop-blur-md">
          Illustrative Schematic • Not a 3D Scan
        </div>
      </div>

      {/* Exploded View Slider */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium opacity-75 whitespace-nowrap">Exploded View</span>
        <input
          type="range"
          min="0"
          max="100"
          value={explode}
          onChange={e => setExplode(Number(e.target.value))}
          className="w-full accent-sky-400 cursor-pointer"
          aria-label="Exploded view percentage"
        />
        <span className="text-xs font-mono tabular-nums w-10 text-right opacity-80">{explode}%</span>
      </div>

      {/* Component Callout Pills */}
      {affectedComponents.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {affectedComponents.map((comp, idx) => {
            const isSel = selectedZone === comp.schematicZone;
            const dotColor = comp.riskLevel === 'Critical' ? 'bg-rose-500'
              : comp.riskLevel === 'High' ? 'bg-orange-400'
              : comp.riskLevel === 'Moderate' ? 'bg-amber-400' : 'bg-emerald-400';
            return (
              <button
                key={idx}
                onClick={() => setSelectedZone(isSel ? null : comp.schematicZone)}
                className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-2 transition-all ${
                  isSel
                    ? 'bg-sky-500/25 border border-sky-400/50 text-sky-200'
                    : 'liquid-pill hover:bg-white/10'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                <span className="font-medium">{comp.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeComp && (
        <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{activeComp.name}</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/10 font-mono">
              {activeComp.riskLevel} Risk
            </span>
          </div>
          <p className="opacity-75"><span className="opacity-60">Role:</span> {activeComp.role}</p>
          <p className="opacity-85"><span className="opacity-60">Condition:</span> {activeComp.suspectedCondition}</p>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. ERROR BOUNDARY
// ============================================================================
class GenesisErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error.' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-white">
          <div className="max-w-md w-full rounded-3xl p-8 border border-white/15 bg-white/5 backdrop-blur-2xl text-center space-y-4">
            <AlertOctagon className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="text-xl font-semibold">Workspace Recovery</h2>
            <p className="text-sm opacity-75">{this.state.errorMsg}</p>
            <button
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
              className="px-5 py-2.5 rounded-full bg-sky-500 text-white text-sm font-medium"
            >
              Reload Interface
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 7. MAIN APPLICATION COMPONENT
// ============================================================================
function ProjectGenesisApp() {
  // Theme & Accessibility Settings
  const [darkMode, setDarkMode] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [currency, setCurrency] = useState('USD');

  // Navigation: 'diagnose' | 'repairs' | 'compare' | 'settings'
  const [activeNav, setActiveNav] = useState('diagnose');
  // Sub-view inside Diagnose: 'intake' | 'workspace' | 'report'
  const [diagnoseView, setDiagnoseView] = useState('intake');

  // Firebase Auth & Persistent Repairs
  const [user, setUser] = useState(null);
  const [savedRepairs, setSavedRepairs] = useState([]);
  const [cloudStatus, setCloudStatus] = useState(db ? 'Connecting...' : 'Local Session Mode');

  // Intake Form State
  const [imageFull, setImageFull] = useState(null);
  const [imageThumb, setImageThumb] = useState(null);
  const [isDemoInput, setIsDemoInput] = useState(false);
  const [category, setCategory] = useState('Auto-Detect');
  const [description, setDescription] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [uploadError, setUploadError] = useState('');

  // Active Diagnostic Session State
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeStatus, setActiveStatus] = useState('Diagnosed');
  const [diagnosis, setDiagnosis] = useState(null);
  const [prevConfidence, setPrevConfidence] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Pipeline Loading & Error State
  const [analyzing, setAnalyzing] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [apiError, setApiError] = useState('');

  // Repair vs Replace Studio State
  const [rvrRepairCost, setRvrRepairCost] = useState(140);
  const [rvrReplaceCost, setRvrReplaceCost] = useState(650);
  const [rvrAge, setRvrAge] = useState(3);
  const [rvrAddedYears, setRvrAddedYears] = useState(3);
  const [rvrParts, setRvrParts] = useState('Moderate / OEM Order');
  const [rvrMode, setRvrMode] = useState('Professional Service');
  const [rvrSafetyOverride, setRvrSafetyOverride] = useState(false);

  // Workspace Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Toast & Delete Confirm Modal
  const [toast, setToast] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(prev => (prev?.message === message ? null : prev)), 3600);
  }, []);

  // Currency formatter
  const formatMoney = useCallback((usdAmount) => {
    const c = CURRENCIES[currency] || CURRENCIES.USD;
    const val = Math.round((Number(usdAmount) || 0) * c.rate);
    return `${c.symbol}${val.toLocaleString()}`;
  }, [currency]);

  // Pointer specular glare tracker
  const handleGlassPointerMove = useCallback((e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }, [reducedMotion]);

  // Firebase Auth Init (RULE 3)
  useEffect(() => {
    if (!auth) return;
    let mounted = true;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        if (mounted) setCloudStatus('Local Session Mode');
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      if (mounted) {
        setUser(u);
        setCloudStatus(u ? 'Cloud Synced' : 'Local Session Mode');
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Firestore Realtime Listener (RULES 1, 2, 3)
  useEffect(() => {
    if (!user || !db) return;
    const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'repairs');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setSavedRepairs(items);
      },
      () => {
        setCloudStatus('Sync Paused (Local Fallback)');
      }
    );
    return () => unsub();
  }, [user]);

  // Sync Repair-vs-Replace values when diagnosis updates
  useEffect(() => {
    if (!diagnosis) return;
    const ce = diagnosis.costEstimates;
    if (ce?.sufficientData) {
      const repMid = Math.round(((ce.repairCostLowUSD || 0) + (ce.repairCostHighUSD || 0)) / 2);
      const replMid = Math.round(((ce.replacementCostLowUSD || 0) + (ce.replacementCostHighUSD || 0)) / 2);
      if (repMid > 0) setRvrRepairCost(repMid);
      if (replMid > 0) setRvrReplaceCost(replMid);
    }
    setRvrSafetyOverride(Boolean(diagnosis.safetyAssessment?.isHazardous && !diagnosis.safetyAssessment?.diyAllowed));
  }, [diagnosis]);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [chatHistory, chatLoading, reducedMotion]);

  // Image Upload Handler
  const handleFileSelect = async (file) => {
    setUploadError('');
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Unsupported file type. Please upload JPEG, PNG, or WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File exceeds 10 MB limit. Please select a smaller photo.');
      return;
    }
    try {
      const { fullDataUrl, thumbDataUrl } = await compressImageFile(file);
      setImageFull(fullDataUrl);
      setImageThumb(thumbDataUrl);
      setIsDemoInput(false);
    } catch (err) {
      setUploadError(err.message || 'Could not process image.');
    }
  };

  // Load Demo Scenario
  const loadDemoScenario = (scenario) => {
    const { fullDataUrl, thumbDataUrl } = generateDemoScenarioImage(scenario.id);
    setImageFull(fullDataUrl);
    setImageThumb(thumbDataUrl);
    setCategory(scenario.category);
    setSelectedSymptoms(scenario.symptoms);
    setDescription(scenario.description);
    setIsDemoInput(true);
    setUploadError('');
    showToast(`Loaded sample: ${scenario.title}. Click "Run AI Diagnostic Analysis" to analyze live.`, 'info');
  };

  // Run 6-Stage AI Diagnostic Engine
  const handleRunDiagnosis = async (isRefinement = false) => {
    if (!imageFull && !description.trim()) {
      setUploadError('Please upload a photograph or describe the problem to begin.');
      return;
    }

    setApiError('');
    setAnalyzing(true);
    setPipelineStage(1);
    setElapsedSec(0);

    const startTime = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(((Date.now() - startTime) / 1000).toFixed(1));
    }, 100);

    // Advance visual pipeline stages smoothly while Gemini processes
    const stageTimer = setInterval(() => {
      setPipelineStage(prev => (prev < 5 ? prev + 1 : prev));
    }, 950);

    try {
      if (isRefinement && diagnosis) {
        setPrevConfidence(diagnosis.confidenceScore);
      } else {
        setPrevConfidence(null);
      }

      const result = await runStructuredDiagnosis({
        imageBase64: imageFull,
        category,
        description,
        symptoms: selectedSymptoms,
        qaHistory: isRefinement ? chatHistory : []
      });

      setPipelineStage(6);
      await new Promise(r => setTimeout(r, 350));

      setDiagnosis(result);
      if (!isRefinement) {
        const newId = `GEN-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
        setActiveSessionId(newId);
        setActiveStatus('Diagnosed');
        setChatHistory([
          {
            role: 'assistant',
            text: `Initial assessment complete for **${result.objectIdentification.name}**. Confidence is currently **${result.confidenceScore}%**. Answer any of the contextual questions below or share extra details to refine this diagnosis.`
          }
        ]);
      } else {
        setChatHistory(prev => [
          ...prev,
          {
            role: 'assistant',
            text: `Diagnosis refined using your answers. Updated confidence: **${result.confidenceScore}%** (${result.severity} severity). The 12-section technical report has been updated.`
          }
        ]);
        showToast(`Diagnosis refined! Confidence updated to ${result.confidenceScore}%.`, 'success');
      }

      setDiagnoseView('workspace');
    } catch (err) {
      setApiError(err.message || 'AI diagnostic engine is currently unavailable.');
      showToast('Diagnostic analysis failed. See error details.', 'error');
    } finally {
      clearInterval(timer);
      clearInterval(stageTimer);
      setAnalyzing(false);
    }
  };

  // Send Follow-up Chat Message
  const handleSendChat = async (customText) => {
    const text = (customText ?? chatInput).trim();
    if (!text || chatLoading || !diagnosis) return;
    setChatInput('');
    const nextHistory = [...chatHistory, { role: 'user', text }];
    setChatHistory(nextHistory);
    setChatLoading(true);

    try {
      const reply = await runContextualChat({
        diagnosis,
        history: chatHistory,
        userMessage: text
      });
      setChatHistory([...nextHistory, { role: 'assistant', text: reply }]);
    } catch (err) {
      setChatHistory([
        ...nextHistory,
        { role: 'assistant', text: `I encountered a connection issue (${err.message}). Please try again.` }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Save Session to Firestore (or local state fallback)
  const handleSaveSession = async (overrideStatus) => {
    if (!diagnosis) return;
    const id = activeSessionId || `GEN-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const statusToSave = overrideStatus || activeStatus;
    const record = {
      id,
      objectName: diagnosis.objectIdentification?.name || 'Untitled Object',
      category: diagnosis.objectIdentification?.category || category,
      severity: diagnosis.severity,
      confidenceScore: diagnosis.confidenceScore,
      status: statusToSave,
      isDemoInput,
      imageThumb: imageThumb || null,
      description,
      symptoms: selectedSymptoms,
      diagnosis,
      chatHistory,
      createdAt: savedRepairs.find(r => r.id === id)?.createdAt || Date.now(),
      updatedAt: Date.now()
    };

    setActiveSessionId(id);
    setActiveStatus(statusToSave);

    if (user && db) {
      try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'repairs', id);
        await setDoc(docRef, record);
        showToast('Diagnostic session saved to workspace.', 'success');
      } catch (err) {
        // Fallback to local state
        setSavedRepairs(prev => [record, ...prev.filter(r => r.id !== id)]);
        showToast('Saved locally (cloud sync unavailable).', 'info');
      }
    } else {
      setSavedRepairs(prev => [record, ...prev.filter(r => r.id !== id)]);
      showToast('Saved to local workspace.', 'success');
    }
  };

  // Update Saved Repair Status
  const handleUpdateRepairStatus = async (repair, newStatus) => {
    const updated = { ...repair, status: newStatus, updatedAt: Date.now() };
    if (activeSessionId === repair.id) setActiveStatus(newStatus);

    if (user && db) {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'repairs', repair.id), updated);
        showToast(`Status updated to "${newStatus}".`, 'success');
      } catch {
        setSavedRepairs(prev => prev.map(r => (r.id === repair.id ? updated : r)));
      }
    } else {
      setSavedRepairs(prev => prev.map(r => (r.id === repair.id ? updated : r)));
      showToast(`Status updated to "${newStatus}".`, 'success');
    }
  };

  // Delete Saved Repair
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);

    if (user && db) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'repairs', id));
        showToast('Repair session deleted.', 'info');
      } catch {
        setSavedRepairs(prev => prev.filter(r => r.id !== id));
      }
    } else {
      setSavedRepairs(prev => prev.filter(r => r.id !== id));
      showToast('Repair session deleted.', 'info');
    }
  };

  // Open Saved Repair
  const openSavedRepair = (repair, targetSubView = 'workspace') => {
    setActiveSessionId(repair.id);
    setActiveStatus(repair.status || 'Diagnosed');
    setDiagnosis(repair.diagnosis);
    setImageFull(repair.imageThumb || null);
    setImageThumb(repair.imageThumb || null);
    setCategory(repair.category || 'Auto-Detect');
    setDescription(repair.description || '');
    setSelectedSymptoms(repair.symptoms || []);
    setChatHistory(repair.chatHistory || []);
    setIsDemoInput(Boolean(repair.isDemoInput));
    setPrevConfidence(null);
    setActiveNav('diagnose');
    setDiagnoseView(targetSubView);
  };

  // Start New Diagnosis
  const startNewDiagnosis = () => {
    setActiveSessionId(null);
    setDiagnosis(null);
    setImageFull(null);
    setImageThumb(null);
    setDescription('');
    setSelectedSymptoms([]);
    setCategory('Auto-Detect');
    setChatHistory([]);
    setIsDemoInput(false);
    setApiError('');
    setUploadError('');
    setActiveNav('diagnose');
    setDiagnoseView('intake');
  };

  // Export Markdown Report
  const handleDownloadMarkdown = () => {
    if (!diagnosis) return;
    const d = diagnosis;
    const md = `# PROJECT GENESIS — TECHNICAL REPAIR DIAGNOSTIC REPORT
Case ID: ${activeSessionId || 'UNSAVED'} | Date: ${new Date().toLocaleDateString()} | Status: ${activeStatus}

## 1. Object Identification
- **Name:** ${d.objectIdentification.name}
- **Category / Type:** ${d.objectIdentification.category} / ${d.objectIdentification.type}
- **Brand / Model:** ${d.objectIdentification.brandOrModel}
- **Note:** ${d.objectIdentification.confidenceNote}

## 2. Damage Overview
### Direct Visual Observations (Confirmed from Photo)
${d.directVisualObservations.map(o => `- ${o}`).join('\n')}

## 3. Observed Symptoms & Description
${description || 'None provided'}
Tags: ${selectedSymptoms.join(', ') || 'None'}

## 4. Potential Underlying Causes (AI Hypotheses)
${d.diagnosticHypotheses.map(h => `- **${h.cause}** (${h.likelihood} Likelihood): ${h.reasoning}`).join('\n')}

## 5. Affected Components
${d.affectedComponents.map(c => `- **${c.name}** [${c.riskLevel} Risk] — ${c.role}: ${c.suspectedCondition}`).join('\n')}

## 6. Severity Classification
**${d.severity}**

## 7. Confidence Assessment & Limitations
- **Confidence Score:** ${d.confidenceScore}% — ${d.confidenceExplanation}
- **Image Quality:** ${d.imageQuality.qualityRating}
- **Missing Information:** ${d.missingInformation.join('; ') || 'None noted'}

## 8. Safety Considerations
- **Hazardous:** ${d.safetyAssessment.isHazardous ? 'YES' : 'No acute hazard detected'}
- **Stop Using Immediately:** ${d.safetyAssessment.stopUsingImmediately ? 'YES' : 'No'}
- **Summary:** ${d.safetyAssessment.safetySummary}
${d.safetyAssessment.warnings.map(w => `- ⚠️ ${w}`).join('\n')}
*Note: A photograph alone can never certify an object as safe.*

## 9. Repair Feasibility & Recommended Next Steps
- **Feasibility:** ${d.repairFeasibility.rating} (${d.repairFeasibility.estimatedTimeRange})
- **Summary:** ${d.repairFeasibility.summary}
${d.recommendedNextSteps.map((s, i) => `${i + 1}. **${s.stepTitle}:** ${s.detail}`).join('\n')}

## 10. Estimated Cost Range
${d.costEstimates.sufficientData
  ? `- Repair Range: ${formatMoney(d.costEstimates.repairCostLowUSD)} – ${formatMoney(d.costEstimates.repairCostHighUSD)}\n- Replacement Range: ${formatMoney(d.costEstimates.replacementCostLowUSD)} – ${formatMoney(d.costEstimates.replacementCostHighUSD)}`
  : 'Insufficient data to estimate cost range.'}
*Disclaimer: ${d.costEstimates.costDisclaimer}*

## 11. Relevant Professional Assistance
- **Specialist:** ${d.professionalAssistance.specialistType} (${d.professionalAssistance.typicalServiceChannel})
- **Questions to Ask:**
${d.professionalAssistance.whatToAskTechnician.map(q => `  - ${q}`).join('\n')}

## 12. Sustainability & Second-Chance Impact
${d.environmentalNote}
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Genesis-Report-${activeSessionId || 'Diagnostic'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded technical report (.md).', 'success');
  };

  // Repair vs Replace Calculations
  const rvrAnalysis = useMemo(() => {
    const ratio = rvrReplaceCost > 0 ? (rvrRepairCost / rvrReplaceCost) * 100 : 100;
    const repairCostPerYear = rvrAddedYears > 0 ? rvrRepairCost / rvrAddedYears : rvrRepairCost;
    const replaceExpectedLife = Math.max(4, rvrAge + rvrAddedYears);
    const replaceCostPerYear = rvrReplaceCost / replaceExpectedLife;
    const partsPenalty = rvrParts === 'Scarce / Discontinued' ? 20 : rvrParts === 'Moderate / OEM Order' ? 8 : 0;
    const effectiveScore = ratio + partsPenalty;

    let verdict = 'Repair Recommended';
    let tone = 'emerald';
    let rationale = 'Repairing delivers strong economic value per year of remaining life and prevents unnecessary waste.';

    if (rvrSafetyOverride) {
      verdict = 'Safety Override — Professional / Replace';
      tone = 'rose';
      rationale = 'Identified safety hazards prohibit DIY repair. Consult a certified technician or replace the unit safely.';
    } else if (effectiveScore > 65 || rvrAddedYears <= 1) {
      verdict = 'Replacement Sensible';
      tone = 'amber';
      rationale = 'Repair cost approaches a high fraction of replacement value or yields limited remaining lifespan.';
    } else if (effectiveScore > 45) {
      verdict = 'Borderline — Weigh Tradeoffs';
      tone = 'sky';
      rationale = 'Costs are balanced. Consider parts lead time, warranty coverage, and whether you prefer keeping this model.';
    }

    return {
      ratio: Math.min(150, Math.round(ratio)),
      repairCostPerYear: Math.round(repairCostPerYear),
      replaceCostPerYear: Math.round(replaceCostPerYear),
      verdict,
      tone,
      rationale,
      estWasteKg: (rvrReplaceCost > 400 ? 3.2 : 1.4).toFixed(1),
      estCo2Kg: Math.round(rvrReplaceCost * 0.14)
    };
  }, [rvrRepairCost, rvrReplaceCost, rvrAge, rvrAddedYears, rvrParts, rvrSafetyOverride]);

  // Filtered Repairs
  const filteredRepairs = useMemo(() => {
    return savedRepairs.filter(r => {
      const matchStatus = statusFilter === 'All' || r.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchQuery = !q || (r.objectName || '').toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q) || (r.id || '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [savedRepairs, statusFilter, searchQuery]);

  const severityBadgeClass = (sev) => {
    if (!sev) return 'bg-slate-500/20 text-slate-300 border-slate-400/30';
    if (sev.includes('Critical')) return 'bg-rose-500/25 text-rose-300 border-rose-400/50';
    if (sev === 'High') return 'bg-orange-500/25 text-orange-300 border-orange-400/50';
    if (sev === 'Moderate') return 'bg-amber-500/25 text-amber-300 border-amber-400/50';
    return 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50';
  };

  return (
    <div className={`genesis-root min-h-screen relative overflow-x-hidden transition-colors duration-500 ${
      darkMode ? 'theme-dark text-slate-100' : 'theme-light text-slate-900'
    } ${highContrast ? 'high-contrast' : ''} ${reducedMotion ? 'reduced-motion' : ''}`}>

      {/* ====================================================================
          LIQUID GLASS DESIGN SYSTEM STYLESHEET
         ==================================================================== */}
      <style>{`
        .genesis-root {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .theme-dark {
          background-color: #050811;
          --glass-bg: rgba(18, 25, 42, 0.56);
          --glass-bg-elevated: rgba(24, 34, 56, 0.68);
          --glass-border: rgba(255, 255, 255, 0.14);
          --glass-rim: rgba(255, 255, 255, 0.42);
          --glass-bevel: rgba(0, 0, 0, 0.35);
          --glass-shadow: 0 24px 64px -16px rgba(0, 0, 0, 0.65), 0 4px 16px -4px rgba(0, 0, 0, 0.4);
          --pill-bg: rgba(255, 255, 255, 0.08);
          --glare: rgba(186, 230, 253, 0.14);
        }
        .theme-light {
          background-color: #eef3f9;
          --glass-bg: rgba(255, 255, 255, 0.62);
          --glass-bg-elevated: rgba(255, 255, 255, 0.78);
          --glass-border: rgba(255, 255, 255, 0.75);
          --glass-rim: rgba(255, 255, 255, 0.95);
          --glass-bevel: rgba(148, 163, 184, 0.25);
          --glass-shadow: 0 20px 50px -15px rgba(15, 23, 42, 0.12), 0 4px 16px -4px rgba(15, 23, 42, 0.06);
          --pill-bg: rgba(15, 23, 42, 0.06);
          --glare: rgba(255, 255, 255, 0.65);
        }
        .high-contrast.theme-dark { --glass-bg: rgba(12, 17, 29, 0.88); --glass-border: rgba(255,255,255,0.28); }
        .high-contrast.theme-light { --glass-bg: rgba(255, 255, 255, 0.92); --glass-border: rgba(15,23,42,0.2); }

        /* Living Refractive Ambient Mesh */
        .refractive-backdrop {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .caustic-orb {
          position: absolute;
          border-radius: 9999px;
          filter: blur(110px);
          opacity: 0.55;
          animation: floatCaustic 22s ease-in-out infinite alternate;
        }
        .reduced-motion .caustic-orb { animation: none !important; }
        @keyframes floatCaustic {
          0% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(4vw, -3vh, 0) scale(1.08); }
          100% { transform: translate3d(-3vw, 4vh, 0) scale(0.96); }
        }

        /* True Multi-Layer Liquid Glass Surface */
        .liquid-glass {
          position: relative;
          background: var(--glass-bg);
          backdrop-filter: blur(28px) saturate(190%);
          -webkit-backdrop-filter: blur(28px) saturate(190%);
          border: 1px solid var(--glass-border);
          box-shadow:
            inset 0 1px 1.5px var(--glass-rim),
            inset 0 -1px 1.5px var(--glass-bevel),
            var(--glass-shadow);
          transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease;
        }
        .liquid-glass-interactive::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          background: radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), var(--glare), transparent 60%);
          opacity: 0;
          transition: opacity 0.35s ease;
        }
        .liquid-glass-interactive:hover::before { opacity: 1; }

        .liquid-pill {
          background: var(--pill-bg);
          backdrop-filter: blur(16px) saturate(160%);
          -webkit-backdrop-filter: blur(16px) saturate(160%);
          border: 1px solid var(--glass-border);
          box-shadow: inset 0 1px 0.5px var(--glass-rim);
        }

        /* Scanning Beam Animation */
        .scan-beam {
          position: absolute;
          left: 0; right: 0;
          height: 3px;
          background: linear-gradient(90deg, transparent, #38bdf8, #e0f2fe, #38bdf8, transparent);
          box-shadow: 0 0 24px 6px rgba(56, 189, 248, 0.55);
          animation: scanMove 2.2s ease-in-out infinite;
        }
        @keyframes scanMove {
          0% { top: 4%; opacity: 0.2; }
          50% { top: 94%; opacity: 1; }
          100% { top: 4%; opacity: 0.2; }
        }

        /* Print-Optimized Light Engineering Report */
        @media print {
          body { background: #fff !important; color: #0f172a !important; }
          .no-print, .refractive-backdrop { display: none !important; }
          .print-report {
            display: block !important;
            background: #fff !important;
            color: #0f172a !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
          }
          .print-report * {
            color: #0f172a !important;
            border-color: #cbd5e1 !important;
            background: transparent !important;
            backdrop-filter: none !important;
          }
        }
      `}</style>

      {/* Living Refractive Backdrop */}
      <div className="refractive-backdrop">
        {darkMode ? (
          <>
            <div className="caustic-orb w-[44vw] h-[44vw] -top-24 -left-20 bg-sky-600/30" />
            <div className="caustic-orb w-[38vw] h-[38vw] top-1/3 -right-24 bg-indigo-600/25" style={{ animationDelay: '-7s' }} />
            <div className="caustic-orb w-[34vw] h-[34vw] -bottom-24 left-1/3 bg-cyan-500/20" style={{ animationDelay: '-13s' }} />
          </>
        ) : (
          <>
            <div className="caustic-orb w-[44vw] h-[44vw] -top-24 -left-20 bg-sky-300/45" />
            <div className="caustic-orb w-[38vw] h-[38vw] top-1/3 -right-24 bg-indigo-200/50" style={{ animationDelay: '-7s' }} />
            <div className="caustic-orb w-[34vw] h-[34vw] -bottom-24 left-1/3 bg-cyan-200/45" style={{ animationDelay: '-13s' }} />
          </>
        )}
      </div>

      {/* ====================================================================
          APP SHELL: DESKTOP FLOATING RAIL + MOBILE TOP/BOTTOM LIQUID DOCK
         ==================================================================== */}
      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Floating Liquid Glass Navigation Rail */}
        <aside className="no-print hidden lg:flex flex-col justify-between w-64 p-4 fixed top-0 bottom-0 left-0 z-30">
          <div className="liquid-glass rounded-[28px] p-4 flex flex-col gap-6 h-full">
            {/* Brand */}
            <div className="flex items-center gap-3 px-2 pt-1">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-cyan-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-sky-500/30 text-white">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight">PROJECT GENESIS</div>
                <div className="text-[11px] opacity-60 font-mono">AI REPAIR ENGINE</div>
              </div>
            </div>

            {/* Primary Nav */}
            <nav className="flex flex-col gap-1.5" aria-label="Main Navigation">
              {[
                { id: 'diagnose', label: 'Diagnose', icon: Stethoscope },
                { id: 'repairs', label: 'My Repairs', icon: LayoutGrid, count: savedRepairs.length },
                { id: 'compare', label: 'Repair vs. Replace', icon: Scale },
                { id: 'settings', label: 'Settings', icon: Settings }
              ].map(item => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveNav(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                      active
                        ? 'bg-sky-500/20 text-sky-400 border border-sky-400/35 shadow-inner'
                        : 'opacity-75 hover:opacity-100 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.count > 0 && (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full liquid-pill">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Quick New Diagnosis CTA */}
            <button
              onClick={startNewDiagnosis}
              className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white text-sm font-semibold shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              New Assessment
            </button>

            {/* Bottom Status & Theme Toggle */}
            <div className="mt-auto space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between px-2 text-xs">
                <span className="flex items-center gap-2 opacity-75">
                  <span className={`w-2 h-2 rounded-full ${cloudStatus === 'Cloud Synced' ? 'bg-emerald-400' : 'bg-sky-400'}`} />
                  {cloudStatus}
                </span>
                <button
                  onClick={() => setDarkMode(d => !d)}
                  className="p-2 rounded-xl liquid-pill hover:scale-105 transition-transform"
                  aria-label="Toggle theme"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Stage */}
        <main className="flex-1 lg:ml-64 pb-24 lg:pb-10">
          {/* Mobile Top Bar */}
          <header className="no-print lg:hidden sticky top-0 z-30 px-4 pt-3 pb-2">
            <div className="liquid-glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm tracking-tight">PROJECT GENESIS</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={startNewDiagnosis}
                  className="px-3 py-1.5 rounded-full bg-sky-500 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
                <button
                  onClick={() => setDarkMode(d => !d)}
                  className="p-2 rounded-full liquid-pill"
                  aria-label="Toggle theme"
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-600" />}
                </button>
              </div>
            </div>
          </header>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-8">

            {/* ==============================================================
                VIEW 1: DIAGNOSE (INTAKE / ACTIVE WORKSPACE / 12-SECTION REPORT)
               ============================================================== */}
            {activeNav === 'diagnose' && (
              <>
                {/* Sub-navigation Pill when a diagnosis exists */}
                {diagnosis && !analyzing && (
                  <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div className="liquid-glass rounded-full p-1 inline-flex items-center gap-1">
                      {[
                        { id: 'intake', label: '1. Input' },
                        { id: 'workspace', label: '2. Diagnostic Studio' },
                        { id: 'report', label: '3. Technical Report' }
                      ].map(tab => (
                        <button
                          key={tab.id}
                          onClick={() => setDiagnoseView(tab.id)}
                          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
                            diagnoseView === tab.id
                              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSaveSession()}
                        className="px-4 py-2 rounded-full liquid-pill text-xs sm:text-sm font-medium flex items-center gap-2 hover:bg-white/15 transition-all"
                      >
                        <Save className="w-3.5 h-3.5 text-sky-400" />
                        Save to Workspace
                      </button>
                    </div>
                  </div>
                )}

                {/* ----------------------------------------------------------
                    ACTIVE 6-STAGE AI PIPELINE LOADING VIEW
                   ---------------------------------------------------------- */}
                {analyzing && (
                  <div className="liquid-glass rounded-[32px] p-6 sm:p-10 max-w-3xl mx-auto my-6 space-y-8">
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                      {imageFull && (
                        <div className="relative w-44 h-36 rounded-2xl overflow-hidden border border-sky-400/40 shrink-0">
                          <img src={imageFull} alt="Analyzing" className="w-full h-full object-cover" />
                          <div className="scan-beam" />
                        </div>
                      )}
                      <div className="space-y-2 text-center sm:text-left">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-400 text-xs font-mono">
                          <Activity className="w-3.5 h-3.5 animate-pulse" />
                          GEMINI MULTIMODAL ENGINE • {elapsedSec}s
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight">Analyzing Object & Damage</h2>
                        <p className="text-sm opacity-70">
                          Separating direct visual observations from probabilistic hypotheses and safety checks.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {PIPELINE_STAGES.map(st => {
                        const done = pipelineStage > st.id;
                        const active = pipelineStage === st.id;
                        return (
                          <div
                            key={st.id}
                            className={`rounded-2xl p-3.5 border transition-all ${
                              active
                                ? 'bg-sky-500/15 border-sky-400/50 scale-[1.02]'
                                : done
                                ? 'bg-emerald-500/10 border-emerald-400/30'
                                : 'bg-white/5 border-white/10 opacity-50'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[11px] font-mono opacity-75">0{st.id} • {st.key}</span>
                              {done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : active ? (
                                <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin" />
                              ) : null}
                            </div>
                            <div className="text-sm font-semibold">{st.label}</div>
                            <div className="text-xs opacity-65 mt-0.5">{st.desc}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ----------------------------------------------------------
                    SUB-VIEW A: INTAKE STUDIO ("What's broken? Let's figure it out.")
                   ---------------------------------------------------------- */}
                {!analyzing && diagnoseView === 'intake' && (
                  <div className="space-y-8">
                    {/* Hero Header */}
                    <div className="text-center max-w-2xl mx-auto space-y-3 pt-2">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-pill text-xs font-medium">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                        <span>Give Every Object a Second Chance</span>
                      </div>
                      <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                        What&apos;s broken?{' '}
                        <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
                          Let&apos;s figure it out.
                        </span>
                      </h1>
                      <p className="text-sm sm:text-base opacity-70">
                        Upload a photograph and describe the issue. Our multimodal AI engine inspects visible damage, evaluates safety, and generates an engineering-grade repair report.
                      </p>
                    </div>

                    {/* Central Liquid Glass Intake Console */}
                    <div
                      onMouseMove={handleGlassPointerMove}
                      className="liquid-glass liquid-glass-interactive rounded-[32px] p-5 sm:p-8 max-w-4xl mx-auto space-y-6"
                    >
                      {apiError && (
                        <div className="rounded-2xl p-4 bg-rose-500/15 border border-rose-400/40 flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                            <div className="text-sm">
                              <div className="font-semibold text-rose-300">Diagnostic Engine Error</div>
                              <p className="opacity-85 mt-0.5">{apiError}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleRunDiagnosis(false)}
                            className="px-3 py-1.5 rounded-full bg-rose-500/30 hover:bg-rose-500/40 text-xs font-semibold shrink-0"
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Left: Drag & Drop / Camera Uploader */}
                        <div className="space-y-3">
                          <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
                            1. Photograph of Damaged Object
                          </label>

                          {!imageFull ? (
                            <div
                              onDragOver={e => e.preventDefault()}
                              onDrop={e => {
                                e.preventDefault();
                                handleFileSelect(e.dataTransfer.files?.[0]);
                              }}
                              onClick={() => fileInputRef.current?.click()}
                              className="h-60 rounded-2xl border-2 border-dashed border-sky-400/35 hover:border-sky-400/70 bg-white/5 hover:bg-sky-500/5 transition-all cursor-pointer flex flex-col items-center justify-center p-6 text-center gap-3"
                            >
                              <div className="w-12 h-12 rounded-2xl liquid-pill flex items-center justify-center text-sky-400">
                                <Upload className="w-6 h-6" />
                              </div>
                              <div>
                                <div className="text-sm font-semibold">Drop photo here or click to browse</div>
                                <div className="text-xs opacity-60 mt-1">JPEG, PNG, WEBP up to 10 MB • Supports mobile camera</div>
                              </div>
                            </div>
                          ) : (
                            <div className="relative h-60 rounded-2xl overflow-hidden border border-white/15 group">
                              <img src={imageFull} alt="Uploaded object" className="w-full h-full object-cover" />
                              {isDemoInput && (
                                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-500/85 text-slate-950 text-[11px] font-bold">
                                  Demo Sample Photo
                                </div>
                              )}
                              <button
                                onClick={() => { setImageFull(null); setImageThumb(null); setIsDemoInput(false); }}
                                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 hover:bg-rose-500 text-white transition-colors"
                                aria-label="Remove image"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            className="hidden"
                            onChange={e => handleFileSelect(e.target.files?.[0])}
                          />

                          {uploadError && (
                            <p className="text-xs text-rose-400 flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5" /> {uploadError}
                            </p>
                          )}
                        </div>

                        {/* Right: Category, Description & Symptoms */}
                        <div className="space-y-4">
                          <div className="space-y-1.5">
                            <label htmlFor="cat-select" className="text-xs font-semibold uppercase tracking-wider opacity-70">
                              2. Object Category
                            </label>
                            <select
                              id="cat-select"
                              value={category}
                              onChange={e => setCategory(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-2xl liquid-pill text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-transparent"
                            >
                              {CATEGORIES.map(c => (
                                <option key={c} value={c} className="bg-slate-900 text-white">{c}</option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label htmlFor="desc-input" className="text-xs font-semibold uppercase tracking-wider opacity-70">
                              3. Describe What Happened
                            </label>
                            <textarea
                              id="desc-input"
                              rows={4}
                              value={description}
                              onChange={e => setDescription(e.target.value)}
                              placeholder="Describe symptoms, impacts, unusual sounds, smells, or warning lights..."
                              className="w-full px-3.5 py-2.5 rounded-2xl liquid-pill text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-transparent resize-none"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-xs font-semibold uppercase tracking-wider opacity-70">Quick Symptom Tags</span>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_SYMPTOMS.map(sym => {
                                const active = selectedSymptoms.includes(sym);
                                return (
                                  <button
                                    key={sym}
                                    type="button"
                                    onClick={() =>
                                      setSelectedSymptoms(prev =>
                                        prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym]
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                                      active
                                        ? 'bg-sky-500/25 text-sky-300 border border-sky-400/50'
                                        : 'liquid-pill opacity-75 hover:opacity-100'
                                    }`}
                                  >
                                    {sym}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Primary Action CTA */}
                      <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10">
                        <p className="text-xs opacity-60 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                          Safety-first AI • Clearly separates visual facts from hypotheses
                        </p>
                        <button
                          onClick={() => handleRunDiagnosis(false)}
                          className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-500 hover:brightness-110 text-white font-semibold text-sm shadow-xl shadow-sky-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                        >
                          <Sparkles className="w-4 h-4" />
                          Run AI Diagnostic Analysis
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Demo Scenario Launcher */}
                    <div className="max-w-4xl mx-auto space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-semibold uppercase tracking-wider opacity-65">
                          Interactive Demo Scenarios (Generates Sample Photo for Live AI Analysis)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {DEMO_SCENARIOS.map(sc => (
                          <button
                            key={sc.id}
                            onClick={() => loadDemoScenario(sc)}
                            onMouseMove={handleGlassPointerMove}
                            className="liquid-glass liquid-glass-interactive rounded-2xl p-4 text-left space-y-2 hover:-translate-y-0.5 transition-all"
                          >
                            <div className="flex items-center justify-between">
                              <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                                sc.id === 'swollen_battery'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                                  : 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                              }`}>
                                {sc.badge}
                              </span>
                              <ChevronRight className="w-4 h-4 opacity-50" />
                            </div>
                            <div className="text-sm font-semibold">{sc.title}</div>
                            <p className="text-xs opacity-65 line-clamp-2">{sc.description}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ----------------------------------------------------------
                    SUB-VIEW B: ACTIVE DIAGNOSTIC WORKSPACE
                   ---------------------------------------------------------- */}
                {!analyzing && diagnoseView === 'workspace' && diagnosis && (
                  <div className="space-y-6">
                    {/* SAFETY-FIRST GUARDRAIL BANNER */}
                    {(diagnosis.safetyAssessment?.isHazardous || diagnosis.safetyAssessment?.stopUsingImmediately) && (
                      <div className="rounded-3xl p-5 bg-rose-500/15 border border-rose-400/50 backdrop-blur-xl shadow-lg shadow-rose-950/30 space-y-2.5">
                        <div className="flex items-center gap-3 text-rose-300">
                          <ShieldAlert className="w-6 h-6 shrink-0" />
                          <div>
                            <div className="font-bold text-base">
                              SAFETY ALERT — {diagnosis.safetyAssessment.stopUsingImmediately ? 'STOP USING IMMEDIATELY' : 'HAZARD DETECTED'}
                            </div>
                            <div className="text-xs opacity-90">{diagnosis.safetyAssessment.safetySummary}</div>
                          </div>
                        </div>
                        {diagnosis.safetyAssessment.warnings?.length > 0 && (
                          <ul className="text-xs space-y-1 pl-9 list-disc text-rose-200/90">
                            {diagnosis.safetyAssessment.warnings.map((w, i) => <li key={i}>{w}</li>)}
                          </ul>
                        )}
                        <div className="text-[11px] pl-9 opacity-75">
                          Important: A photograph alone can never certify an object as safe. Consult a qualified professional.
                        </div>
                      </div>
                    )}

                    {/* Top Object Summary Bar */}
                    <div className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                      <div className="flex items-center gap-4">
                        {imageFull && (
                          <img src={imageFull} alt={diagnosis.objectIdentification.name} className="w-20 h-20 rounded-2xl object-cover border border-white/15 shrink-0" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-xs font-mono opacity-60">{activeSessionId}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${severityBadgeClass(diagnosis.severity)}`}>
                              {diagnosis.severity}
                            </span>
                            {isDemoInput && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-500/20 text-amber-300 border border-amber-400/30">
                                Demo Input • Live AI
                              </span>
                            )}
                          </div>
                          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{diagnosis.objectIdentification.name}</h2>
                          <p className="text-xs sm:text-sm opacity-70">
                            {diagnosis.objectIdentification.category} • {diagnosis.objectIdentification.brandOrModel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                        <div className="text-right">
                          <div className="text-xs opacity-60">Diagnostic Confidence</div>
                          <div className="text-2xl font-bold font-mono tabular-nums flex items-center justify-end gap-2">
                            {prevConfidence !== null && prevConfidence !== diagnosis.confidenceScore && (
                              <span className="text-xs text-emerald-400 font-normal">
                                ({prevConfidence}% →)
                              </span>
                            )}
                            <span className="text-sky-400">{diagnosis.confidenceScore}%</span>
                          </div>
                        </div>
                        <button
                          onClick={() => setDiagnoseView('report')}
                          className="px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shadow-sky-500/25"
                        >
                          <FileText className="w-4 h-4" />
                          12-Section Report
                        </button>
                      </div>
                    </div>

                    {/* Main 2-Column Workspace Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Left Column (7 cols): Epistemic Observations, Hypotheses, Components, Feasibility */}
                      <div className="lg:col-span-7 space-y-6">
                        {/* Epistemic Separation Card */}
                        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5">
                          {/* Direct Visual Observations */}
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2 text-emerald-400">
                              <Eye className="w-4 h-4" />
                              <h3 className="text-sm font-bold uppercase tracking-wider">Direct Visual Observations</h3>
                            </div>
                            <ul className="space-y-1.5 text-sm">
                              {diagnosis.directVisualObservations.map((obs, i) => (
                                <li key={i} className="flex items-start gap-2.5 opacity-90">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                  <span>{obs}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="border-t border-white/10" />

                          {/* AI Diagnostic Hypotheses */}
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2 text-sky-400">
                              <Compass className="w-4 h-4" />
                              <h3 className="text-sm font-bold uppercase tracking-wider">AI Diagnostic Hypotheses</h3>
                            </div>
                            <div className="space-y-2.5">
                              {diagnosis.diagnosticHypotheses.map((h, i) => (
                                <div key={i} className="rounded-2xl p-3.5 bg-white/5 border border-white/10 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-sm">{h.cause}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                                      h.likelihood === 'High' ? 'bg-sky-500/20 text-sky-300' : 'bg-white/10 opacity-80'
                                    }`}>
                                      {h.likelihood} Likelihood
                                    </span>
                                  </div>
                                  <p className="text-xs opacity-75">{h.reasoning}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Missing Info & Limitations */}
                          {diagnosis.missingInformation?.length > 0 && (
                            <>
                              <div className="border-t border-white/10" />
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-amber-400">
                                  <HelpCircle className="w-4 h-4" />
                                  <h3 className="text-xs font-bold uppercase tracking-wider">Needs More Info / Physical Inspection</h3>
                                </div>
                                <ul className="text-xs space-y-1 opacity-80 list-disc pl-5">
                                  {diagnosis.missingInformation.map((m, i) => <li key={i}>{m}</li>)}
                                </ul>
                              </div>
                            </>
                          )}
                        </div>

                        {/* Repair Feasibility & Next Steps */}
                        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Wrench className="w-4 h-4 text-sky-400" />
                              <h3 className="text-sm font-bold uppercase tracking-wider">Repair Feasibility & Next Steps</h3>
                            </div>
                            <span className="px-3 py-1 rounded-full text-xs font-semibold liquid-pill">
                              {diagnosis.repairFeasibility.rating}
                            </span>
                          </div>
                          <p className="text-sm opacity-80">{diagnosis.repairFeasibility.summary}</p>
                          <div className="space-y-2">
                            {diagnosis.recommendedNextSteps.map((st, i) => (
                              <div key={i} className={`rounded-2xl p-3.5 border text-sm flex items-start gap-3 ${
                                st.isSafetyStep ? 'bg-rose-500/10 border-rose-400/30' : 'bg-white/5 border-white/10'
                              }`}>
                                <span className="w-6 h-6 rounded-full liquid-pill flex items-center justify-center text-xs font-mono shrink-0">
                                  {i + 1}
                                </span>
                                <div>
                                  <div className="font-semibold">{st.stepTitle}</div>
                                  <div className="text-xs opacity-75 mt-0.5">{st.detail}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                            <div className="text-xs opacity-75">
                              {diagnosis.costEstimates?.sufficientData
                                ? `Est. Repair: ${formatMoney(diagnosis.costEstimates.repairCostLowUSD)} – ${formatMoney(diagnosis.costEstimates.repairCostHighUSD)}`
                                : 'Cost estimate requires further physical inspection'}
                            </div>
                            <button
                              onClick={() => setActiveNav('compare')}
                              className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1"
                            >
                              Open Repair vs. Replace Studio <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right Column (5 cols): 3D Spatial Inspection + Interactive AI Chat */}
                      <div className="lg:col-span-5 space-y-6">
                        <SpatialInspection3D
                          category={diagnosis.objectIdentification.category}
                          affectedComponents={diagnosis.affectedComponents}
                          darkMode={darkMode}
                          reducedMotion={reducedMotion}
                        />

                        {/* Interactive Contextual AI Diagnostic Assistant */}
                        <div className="liquid-glass rounded-3xl p-5 flex flex-col h-[460px]">
                          <div className="flex items-center justify-between pb-3 border-b border-white/10">
                            <div className="flex items-center gap-2">
                              <MessageSquare className="w-4 h-4 text-sky-400" />
                              <h3 className="text-sm font-bold">Interactive Diagnostic Q&A</h3>
                            </div>
                            {chatHistory.filter(m => m.role === 'user').length > 0 && (
                              <button
                                onClick={() => handleRunDiagnosis(true)}
                                className="px-3 py-1 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-[11px] font-semibold flex items-center gap-1.5"
                              >
                                <Sparkles className="w-3 h-3" />
                                Refine Diagnosis
                              </button>
                            )}
                          </div>

                          {/* Messages */}
                          <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
                            {chatHistory.map((m, idx) => (
                              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                                  m.role === 'user'
                                    ? 'bg-sky-500 text-white'
                                    : 'bg-white/10 border border-white/10'
                                }`}>
                                  {m.text}
                                </div>
                              </div>
                            ))}
                            {chatLoading && (
                              <div className="text-xs opacity-60 flex items-center gap-2 px-2">
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Thinking...
                              </div>
                            )}
                            <div ref={chatEndRef} />
                          </div>

                          {/* Contextual Follow-Up Chips */}
                          {diagnosis.contextualFollowUpQuestions?.length > 0 && (
                            <div className="flex gap-1.5 overflow-x-auto pb-2.5 pt-1">
                              {diagnosis.contextualFollowUpQuestions.slice(0, 3).map((q, i) => (
                                <button
                                  key={i}
                                  onClick={() => handleSendChat(q)}
                                  className="shrink-0 max-w-[230px] truncate px-3 py-1.5 rounded-full liquid-pill text-[11px] hover:bg-sky-500/20 transition-colors"
                                  title={q}
                                >
                                  {q}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Chat Input */}
                          <form
                            onSubmit={e => { e.preventDefault(); handleSendChat(); }}
                            className="flex items-center gap-2 pt-2 border-t border-white/10"
                          >
                            <input
                              type="text"
                              value={chatInput}
                              onChange={e => setChatInput(e.target.value)}
                              placeholder="Answer a question or add details..."
                              className="flex-1 px-3.5 py-2 rounded-full liquid-pill text-xs sm:text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-sky-400"
                            />
                            <button
                              type="submit"
                              disabled={chatLoading || !chatInput.trim()}
                              className="p-2.5 rounded-full bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white"
                              aria-label="Send message"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          </form>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ----------------------------------------------------------
                    SUB-VIEW C: 12-SECTION TECHNICAL REPAIR REPORT & PDF EXPORT
                   ---------------------------------------------------------- */}
                {!analyzing && diagnoseView === 'report' && diagnosis && (
                  <div className="space-y-5">
                    <div className="no-print flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold">12-Section Technical Diagnostic Report</h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={handleDownloadMarkdown}
                          className="px-4 py-2 rounded-full liquid-pill text-xs font-semibold flex items-center gap-2 hover:bg-white/15"
                        >
                          <Download className="w-3.5 h-3.5" /> Download .MD
                        </button>
                        <button
                          onClick={() => window.print()}
                          className="px-4 py-2 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-sky-500/25"
                        >
                          <Printer className="w-3.5 h-3.5" /> Export / Print PDF
                        </button>
                      </div>
                    </div>

                    <article className="print-report liquid-glass rounded-[32px] p-6 sm:p-10 space-y-8">
                      {/* Header */}
                      <div className="flex flex-col sm:flex-row justify-between gap-4 pb-6 border-b border-white/15">
                        <div>
                          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
                            PROJECT GENESIS • TECHNICAL ASSESSMENT
                          </div>
                          <h1 className="text-2xl sm:text-3xl font-bold mt-1">{diagnosis.objectIdentification.name}</h1>
                          <div className="text-xs opacity-70 font-mono mt-1">
                            CASE ID: {activeSessionId || 'DRAFT'} • DATE: {new Date().toLocaleDateString()} • STATUS: {activeStatus}
                          </div>
                        </div>
                        {imageFull && (
                          <img src={imageFull} alt="Object" className="w-28 h-20 rounded-xl object-cover border border-white/15" />
                        )}
                      </div>

                      {/* 1 & 2 */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">01. Object Identification</h3>
                          <div className="text-sm space-y-1 opacity-90">
                            <p><strong>Category:</strong> {diagnosis.objectIdentification.category}</p>
                            <p><strong>Type:</strong> {diagnosis.objectIdentification.type}</p>
                            <p><strong>Brand / Model:</strong> {diagnosis.objectIdentification.brandOrModel}</p>
                            <p className="text-xs opacity-75">{diagnosis.objectIdentification.confidenceNote}</p>
                          </div>
                        </section>

                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">02. Damage Overview (Visual Observations)</h3>
                          <ul className="text-sm space-y-1 list-disc pl-5 opacity-90">
                            {diagnosis.directVisualObservations.map((o, i) => <li key={i}>{o}</li>)}
                          </ul>
                        </section>
                      </div>

                      {/* 3 & 4 */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/10">
                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">03. Observed Symptoms & Q&A Findings</h3>
                          <p className="text-sm opacity-90">{description || 'No text description provided.'}</p>
                          {selectedSymptoms.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {selectedSymptoms.map(s => (
                                <span key={s} className="px-2 py-0.5 rounded-full text-xs liquid-pill">{s}</span>
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">04. Potential Underlying Causes</h3>
                          <div className="space-y-2">
                            {diagnosis.diagnosticHypotheses.map((h, i) => (
                              <div key={i} className="text-sm">
                                <span className="font-semibold">{h.cause}</span>{' '}
                                <span className="text-xs font-mono opacity-70">({h.likelihood})</span>
                                <p className="text-xs opacity-75">{h.reasoning}</p>
                              </div>
                            ))}
                          </div>
                        </section>
                      </div>

                      {/* 5. Affected Components Table */}
                      <section className="space-y-3 pt-4 border-t border-white/10">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">05. Affected Components Breakdown</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs sm:text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-white/15 opacity-70">
                                <th className="py-2 pr-4">Component</th>
                                <th className="py-2 pr-4">Role</th>
                                <th className="py-2 pr-4">Suspected Condition</th>
                                <th className="py-2">Risk</th>
                              </tr>
                            </thead>
                            <tbody>
                              {diagnosis.affectedComponents.map((c, i) => (
                                <tr key={i} className="border-b border-white/10">
                                  <td className="py-2.5 pr-4 font-semibold">{c.name}</td>
                                  <td className="py-2.5 pr-4 opacity-80">{c.role}</td>
                                  <td className="py-2.5 pr-4 opacity-85">{c.suspectedCondition}</td>
                                  <td className="py-2.5 font-mono">{c.riskLevel}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>

                      {/* 6, 7, 8 */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-white/10">
                        <section className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">06. Severity Classification</h3>
                          <div className="text-lg font-bold">{diagnosis.severity}</div>
                        </section>

                        <section className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">07. Confidence & Limitations</h3>
                          <div className="text-lg font-bold font-mono">{diagnosis.confidenceScore}%</div>
                          <p className="text-xs opacity-80">{diagnosis.confidenceExplanation}</p>
                          <p className="text-xs opacity-65">Image Quality: {diagnosis.imageQuality.qualityRating}</p>
                        </section>

                        <section className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-rose-400">08. Safety Considerations</h3>
                          <p className="text-xs font-semibold">{diagnosis.safetyAssessment.safetySummary}</p>
                          <p className="text-[11px] opacity-70">A photograph alone cannot certify an object as safe.</p>
                        </section>
                      </div>

                      {/* 9 & 10 */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/10">
                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">09. Repair Feasibility & Next Steps</h3>
                          <div className="text-sm font-semibold">{diagnosis.repairFeasibility.rating} ({diagnosis.repairFeasibility.estimatedTimeRange})</div>
                          <ol className="text-xs sm:text-sm space-y-1.5 list-decimal pl-5 opacity-90">
                            {diagnosis.recommendedNextSteps.map((s, i) => (
                              <li key={i}><strong>{s.stepTitle}:</strong> {s.detail}</li>
                            ))}
                          </ol>
                        </section>

                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">10. Estimated Cost Range</h3>
                          {diagnosis.costEstimates?.sufficientData ? (
                            <div className="text-sm space-y-1 font-mono">
                              <div>Repair: {formatMoney(diagnosis.costEstimates.repairCostLowUSD)} – {formatMoney(diagnosis.costEstimates.repairCostHighUSD)}</div>
                              <div>Replacement: {formatMoney(diagnosis.costEstimates.replacementCostLowUSD)} – {formatMoney(diagnosis.costEstimates.replacementCostHighUSD)}</div>
                            </div>
                          ) : (
                            <p className="text-sm opacity-80">Insufficient data to provide a reliable cost estimate.</p>
                          )}
                          <p className="text-xs opacity-65">{diagnosis.costEstimates?.costDisclaimer}</p>
                        </section>
                      </div>

                      {/* 11 & 12 */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/10">
                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">11. Relevant Professional Assistance</h3>
                          <p className="text-sm font-semibold">{diagnosis.professionalAssistance.specialistType}</p>
                          <p className="text-xs opacity-75">Channel: {diagnosis.professionalAssistance.typicalServiceChannel}</p>
                          <ul className="text-xs space-y-1 list-disc pl-5 opacity-85">
                            {diagnosis.professionalAssistance.whatToAskTechnician.map((q, i) => <li key={i}>{q}</li>)}
                          </ul>
                        </section>

                        <section className="space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-400">12. Sustainability & Second-Chance Impact</h3>
                          <p className="text-sm opacity-90">{diagnosis.environmentalNote}</p>
                        </section>
                      </div>
                    </article>
                  </div>
                )}
              </>
            )}

            {/* ==============================================================
                VIEW 2: MY REPAIRS (WORKSPACE DASHBOARD)
               ============================================================== */}
            {activeNav === 'repairs' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Repairs Workspace</h1>
                    <p className="text-sm opacity-70">Revisit diagnoses, track repair progress, and export saved reports.</p>
                  </div>
                  <button
                    onClick={startNewDiagnosis}
                    className="px-5 py-2.5 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-sky-500/25"
                  >
                    <Plus className="w-4 h-4" /> New Diagnosis
                  </button>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Diagnostics', val: savedRepairs.length, icon: Stethoscope },
                    { label: 'Active Repairs', val: savedRepairs.filter(r => ['Diagnosed', 'In Progress', 'Parts Ordered'].includes(r.status)).length, icon: Wrench },
                    { label: 'Saved Reports', val: savedRepairs.length, icon: FileText },
                    { label: 'Objects Repaired', val: savedRepairs.filter(r => r.status === 'Repaired').length, icon: Leaf }
                  ].map((k, i) => {
                    const Icon = k.icon;
                    return (
                      <div key={i} className="liquid-glass rounded-2xl p-4 flex items-center justify-between">
                        <div>
                          <div className="text-xs opacity-65">{k.label}</div>
                          <div className="text-2xl font-bold font-mono tabular-nums mt-1">{k.val}</div>
                        </div>
                        <div className="w-10 h-10 rounded-xl liquid-pill flex items-center justify-center text-sky-400">
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Search & Filter */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search by object name, category, or case ID..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl liquid-pill text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {['All', ...REPAIR_STATUSES].map(st => (
                      <button
                        key={st}
                        onClick={() => setStatusFilter(st)}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-medium whitespace-nowrap transition-all ${
                          statusFilter === st ? 'bg-sky-500 text-white' : 'liquid-pill opacity-75 hover:opacity-100'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Repairs Grid or Empty State */}
                {filteredRepairs.length === 0 ? (
                  <div className="liquid-glass rounded-3xl p-12 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl liquid-pill flex items-center justify-center mx-auto text-sky-400">
                      <LayoutGrid className="w-7 h-7" />
                    </div>
                    <h3 className="text-lg font-semibold">No saved repairs yet</h3>
                    <p className="text-sm opacity-65 max-w-md mx-auto">
                      Run a diagnostic assessment and click &ldquo;Save to Workspace&rdquo; to track repairs, update statuses, and export reports anytime.
                    </p>
                    <button
                      onClick={startNewDiagnosis}
                      className="px-5 py-2.5 rounded-full bg-sky-500 text-white text-sm font-semibold"
                    >
                      Start First Diagnosis
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filteredRepairs.map(rep => (
                      <div key={rep.id} className="liquid-glass rounded-3xl p-5 flex flex-col gap-4">
                        <div className="flex items-start gap-4">
                          {rep.imageThumb ? (
                            <img src={rep.imageThumb} alt={rep.objectName} className="w-20 h-20 rounded-2xl object-cover border border-white/15 shrink-0" />
                          ) : (
                            <div className="w-20 h-20 rounded-2xl liquid-pill flex items-center justify-center shrink-0 opacity-50">
                              <ImageIcon className="w-6 h-6" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono opacity-60">{rep.id}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${severityBadgeClass(rep.severity)}`}>
                                {rep.severity}
                              </span>
                            </div>
                            <h3 className="font-bold text-base truncate mt-0.5">{rep.objectName}</h3>
                            <p className="text-xs opacity-65">{rep.category} • Confidence {rep.confidenceScore}%</p>
                            <p className="text-[11px] opacity-50 mt-1">
                              {new Date(rep.updatedAt || rep.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                          <select
                            value={rep.status}
                            onChange={e => handleUpdateRepairStatus(rep, e.target.value)}
                            className="px-3 py-1.5 rounded-xl liquid-pill text-xs font-medium bg-transparent"
                            aria-label="Repair status"
                          >
                            {REPAIR_STATUSES.map(st => (
                              <option key={st} value={st} className="bg-slate-900 text-white">{st}</option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openSavedRepair(rep, 'workspace')}
                              className="px-3 py-1.5 rounded-xl liquid-pill text-xs font-medium hover:bg-white/15"
                            >
                              Open
                            </button>
                            <button
                              onClick={() => openSavedRepair(rep, 'report')}
                              className="px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-medium hover:bg-sky-500/30"
                            >
                              Report
                            </button>
                            <button
                              onClick={() => setDeleteTarget(rep)}
                              className="p-1.5 rounded-xl liquid-pill text-rose-400 hover:bg-rose-500/20"
                              aria-label="Delete repair"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ==============================================================
                VIEW 3: REPAIR VS. REPLACE DECISION STUDIO
               ============================================================== */}
            {activeNav === 'compare' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Repair vs. Replace Studio</h1>
                  <p className="text-sm opacity-70">Transparent economic and sustainability comparison for informed decision-making.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Controls */}
                  <div className="lg:col-span-6 liquid-glass rounded-3xl p-6 space-y-5">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="opacity-80">Estimated Repair Cost</span>
                        <span className="font-mono font-bold text-sky-400">{formatMoney(rvrRepairCost)}</span>
                      </div>
                      <input type="range" min="10" max="2000" step="10" value={rvrRepairCost} onChange={e => setRvrRepairCost(Number(e.target.value))} className="w-full accent-sky-400" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="opacity-80">Estimated Replacement Cost</span>
                        <span className="font-mono font-bold">{formatMoney(rvrReplaceCost)}</span>
                      </div>
                      <input type="range" min="20" max="4000" step="20" value={rvrReplaceCost} onChange={e => setRvrReplaceCost(Number(e.target.value))} className="w-full accent-indigo-400" />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="opacity-75">Product Age</span>
                          <span className="font-mono">{rvrAge} yrs</span>
                        </div>
                        <input type="range" min="0" max="15" value={rvrAge} onChange={e => setRvrAge(Number(e.target.value))} className="w-full accent-sky-400" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="opacity-75">Added Life After Repair</span>
                          <span className="font-mono">{rvrAddedYears} yrs</span>
                        </div>
                        <input type="range" min="1" max="10" value={rvrAddedYears} onChange={e => setRvrAddedYears(Number(e.target.value))} className="w-full accent-emerald-400" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div className="space-y-1">
                        <label className="text-xs opacity-70">Parts Availability</label>
                        <select value={rvrParts} onChange={e => setRvrParts(e.target.value)} className="w-full px-3 py-2 rounded-xl liquid-pill text-xs bg-transparent">
                          <option value="Readily Available" className="bg-slate-900">Readily Available</option>
                          <option value="Moderate / OEM Order" className="bg-slate-900">Moderate / OEM Order</option>
                          <option value="Scarce / Discontinued" className="bg-slate-900">Scarce / Discontinued</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs opacity-70">Repair Mode</label>
                        <select value={rvrMode} onChange={e => setRvrMode(e.target.value)} className="w-full px-3 py-2 rounded-xl liquid-pill text-xs bg-transparent">
                          <option value="DIY" className="bg-slate-900">DIY</option>
                          <option value="Professional Service" className="bg-slate-900">Professional Service</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Live Analysis & Verdict */}
                  <div className="lg:col-span-6 space-y-5">
                    <div className={`liquid-glass rounded-3xl p-6 border-2 ${
                      rvrAnalysis.tone === 'emerald' ? 'border-emerald-400/40'
                        : rvrAnalysis.tone === 'rose' ? 'border-rose-400/50'
                        : rvrAnalysis.tone === 'amber' ? 'border-amber-400/40'
                        : 'border-sky-400/40'
                    }`}>
                      <div className="text-xs font-mono uppercase tracking-wider opacity-65">Decision Verdict</div>
                      <div className="text-2xl font-bold mt-1">{rvrAnalysis.verdict}</div>
                      <p className="text-sm opacity-80 mt-2">{rvrAnalysis.rationale}</p>

                      {/* Ratio Bar */}
                      <div className="mt-5 space-y-2">
                        <div className="flex justify-between text-xs font-mono">
                          <span>Repair-to-Replacement Ratio</span>
                          <span>{rvrAnalysis.ratio}%</span>
                        </div>
                        <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-rose-400 transition-all duration-300"
                            style={{ width: `${Math.min(100, rvrAnalysis.ratio)}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mt-5">
                        <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10">
                          <div className="text-xs opacity-65">Repair Cost / Year</div>
                          <div className="text-xl font-bold font-mono text-sky-400 mt-0.5">{formatMoney(rvrAnalysis.repairCostPerYear)}/yr</div>
                        </div>
                        <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10">
                          <div className="text-xs opacity-65">Replace Cost / Year</div>
                          <div className="text-xl font-bold font-mono mt-0.5">{formatMoney(rvrAnalysis.replaceCostPerYear)}/yr</div>
                        </div>
                      </div>
                    </div>

                    {/* Sustainability Card */}
                    <div className="liquid-glass rounded-3xl p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <Leaf className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">Illustrative Sustainability Impact</div>
                        <p className="text-sm mt-0.5 opacity-85">
                          Repairing instead of replacing could divert ~<strong>{rvrAnalysis.estWasteKg} kg</strong> of waste and save roughly <strong>{rvrAnalysis.estCo2Kg} kg CO₂e</strong> in embodied manufacturing emissions.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==============================================================
                VIEW 4: SETTINGS & SYSTEM DIAGNOSTICS
               ============================================================== */}
            {activeNav === 'settings' && (
              <div className="max-w-3xl space-y-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings & System</h1>
                  <p className="text-sm opacity-70">Customize Liquid Glass appearance, accessibility, and regional currency.</p>
                </div>

                <div className="liquid-glass rounded-3xl p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">Appearance Theme</div>
                      <div className="text-xs opacity-65">Switch between Obsidian Dark and Pearlescent Light Liquid Glass</div>
                    </div>
                    <button
                      onClick={() => setDarkMode(d => !d)}
                      className="px-4 py-2 rounded-full liquid-pill text-xs font-semibold flex items-center gap-2"
                    >
                      {darkMode ? <Moon className="w-3.5 h-3.5 text-sky-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
                      {darkMode ? 'Dark Glass' : 'Light Glass'}
                    </button>
                  </div>

                  <div className="border-t border-white/10" />

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">Reduced Motion</div>
                      <div className="text-xs opacity-65">Disables ambient caustic motion, pointer glare, and 3D auto-orbit</div>
                    </div>
                    <button
                      onClick={() => setReducedMotion(v => !v)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold ${
                        reducedMotion ? 'bg-sky-500 text-white' : 'liquid-pill'
                      }`}
                    >
                      {reducedMotion ? 'Enabled' : 'Off'}
                    </button>
                  </div>

                  <div className="border-t border-white/10" />

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">High-Contrast Glass</div>
                      <div className="text-xs opacity-65">Increases glass surface opacity and border crispness for legibility</div>
                    </div>
                    <button
                      onClick={() => setHighContrast(v => !v)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold ${
                        highContrast ? 'bg-sky-500 text-white' : 'liquid-pill'
                      }`}
                    >
                      {highContrast ? 'Enabled' : 'Off'}
                    </button>
                  </div>

                  <div className="border-t border-white/10" />

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">Preferred Currency</div>
                      <div className="text-xs opacity-65">Updates all repair & replacement cost estimates</div>
                    </div>
                    <select
                      value={currency}
                      onChange={e => setCurrency(e.target.value)}
                      className="px-3.5 py-2 rounded-xl liquid-pill text-xs font-semibold bg-transparent"
                    >
                      {Object.entries(CURRENCIES).map(([code, c]) => (
                        <option key={code} value={code} className="bg-slate-900 text-white">{c.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* System Status */}
                <div className="liquid-glass rounded-3xl p-6 space-y-3">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-sky-400">Engine & Privacy Status</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10">
                      <div className="opacity-65">Multimodal AI Engine</div>
                      <div className="font-semibold mt-0.5 flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Gemini Vision & Reasoning Ready
                      </div>
                    </div>
                    <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10">
                      <div className="opacity-65">Workspace Storage</div>
                      <div className="font-semibold mt-0.5 flex items-center gap-1.5 text-sky-400">
                        <ShieldCheck className="w-3.5 h-3.5" /> {cloudStatus}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs opacity-65 pt-1">
                    Safety & Trust Principle: PROJECT GENESIS never fabricates visual observations, enforces strict safety guardrails for electrical, battery, and pressurized hazards, and never certifies an item as safe from a photograph alone.
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Floating Bottom Liquid Glass Pill Dock */}
      <nav className="no-print lg:hidden fixed bottom-3 left-4 right-4 z-40" aria-label="Mobile Navigation">
        <div className="liquid-glass rounded-full p-1.5 flex items-center justify-around">
          {[
            { id: 'diagnose', label: 'Diagnose', icon: Stethoscope },
            { id: 'repairs', label: 'Repairs', icon: LayoutGrid },
            { id: 'compare', label: 'Compare', icon: Scale },
            { id: 'settings', label: 'Settings', icon: Settings }
          ].map(item => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id)}
                className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-full text-[11px] font-medium transition-all ${
                  active ? 'bg-sky-500/25 text-sky-400' : 'opacity-70'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Delete Confirmation Modal (No browser confirm()) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-lg font-bold">Delete Saved Repair?</h3>
            <p className="text-sm opacity-75">
              Remove <strong>{deleteTarget.objectName}</strong> ({deleteTarget.id}) from your workspace? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full liquid-pill text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed top-5 right-5 z-50 liquid-glass rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2.5 shadow-2xl">
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GenesisErrorBoundary>
      <ProjectGenesisApp />
    </GenesisErrorBoundary>
  );
}