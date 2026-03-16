
import { GoogleGenAI, Type } from "@google/genai";
import { Character, Panel, AspectRatio } from "../types.ts";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Usage Tracking Helpers
 */
export const getUsageStats = () => {
  const date = new Date().toISOString().split('T')[0];
  const key = `comic_ai_usage_${date}`;
  const saved = localStorage.getItem(key);
  return saved ? parseInt(saved, 10) : 0;
};

const trackImageGeneration = () => {
  const date = new Date().toISOString().split('T')[0];
  const key = `comic_ai_usage_${date}`;
  const current = getUsageStats();
  localStorage.setItem(key, (current + 1).toString());
  window.dispatchEvent(new Event('usage_updated'));
};

/**
 * Enhanced retry helper for Gemini API
 */
async function generateWithRetry(
  model: string, 
  params: any, 
  retries = 5
): Promise<any> {
  let lastError: any;

  for (let i = 0; i < retries; i++) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
      const response = await ai.models.generateContent({ model, ...params });
      return response;
    } catch (e: any) {
      lastError = e;
      const errorMsg = e.message?.toLowerCase() || "";
      const status = e.status || e.code;
      
      const isRetryable = 
        status === 429 || status === 503 ||
        errorMsg.includes('high demand') || 
        errorMsg.includes('unavailable') ||
        errorMsg.includes('exhausted') ||
        errorMsg.includes('temporary');

      if (isRetryable && i < retries - 1) {
        const waitTime = Math.pow(2, i + 1) * 1000 + Math.random() * 1000;
        console.warn(`Gemini API busy (${status}). Retrying in ${Math.round(waitTime)}ms...`);
        await delay(waitTime);
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

export async function suggestComicStyles(imageBase64: string, existingCharacters: Character[] = [], isPro: boolean = false): Promise<string[]> {
  const parts: any[] = [];
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  parts.push({ inlineData: { mimeType, data } });

  existingCharacters.slice(0, 3).forEach(c => {
    const cMatch = c.imageUrl.match(/^data:(.+);base64,(.+)$/);
    if (cMatch) parts.push({ inlineData: { mimeType: cMatch[1], data: cMatch[2] } });
  });

  const prompt = `Suggest 4 creative comic book character archetypes for this person. Return a JSON array of strings.`;

  try {
    const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
    const response = await generateWithRetry(model, {
      contents: { parts: [...parts, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    });
    return JSON.parse(response.text?.trim() || "[]");
  } catch (error) {
    console.error(error);
    return ["Hero", "Villain", "Sidekick", "Anti-Hero"];
  }
}

export async function generateCharacterVariant(imageBase64: string, styleDescription: string, projectArtStyle: string, isPro: boolean = false): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const model = isPro ? 'gemini-3.1-flash-image-preview' : 'gemini-2.5-flash-image';
  const response = await generateWithRetry(model, {
    contents: {
      parts: [
        { inlineData: { mimeType, data } },
        { text: `Transform into a comic character portrait. Style: ${projectArtStyle}. Archetype: ${styleDescription}. Close-up face only.` }
      ]
    },
    config: { 
      imageConfig: { 
        aspectRatio: "1:1",
        ...(isPro ? { imageSize: "1K" } : {})
      } 
    }
  });

  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Failed variant gen");
}

export async function detectArtStyle(characters: Character[], isPro: boolean = false): Promise<string> {
  if (characters.length === 0) return "Modern comic book art style";
  const parts = characters.slice(0, 3).map(c => ({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } }));
  parts.push({ text: "Describe this art style's specific visual characteristics (line weight, coloring style, level of detail) in one short sentence for an AI image generation prompt." } as any);
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  const response = await generateWithRetry(model, { contents: { parts } });
  return response.text?.trim() || "Modern comic book art style";
}

export async function suggestNarration(
  projectTitle: string, 
  currentNarration: string, 
  characters: Character[], 
  previousNarrations: string[] = [], 
  actPremise: string = "",
  isPro: boolean = false
): Promise<string> {
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  
  let context = "";
  if (previousNarrations.length > 0) {
    context = `\nPrevious story context:\n${previousNarrations.map((n, i) => `Panel ${i+1}: ${n}`).join('\n')}`;
  } else {
    context = "\nThis is the FIRST panel of the act. Establish the scene and atmosphere.";
  }

  const premiseContext = actPremise ? `\nOverall Act Premise: ${actPremise}` : "";

  const response = await generateWithRetry(model, {
    contents: `Write a punchy, atmospheric comic panel narration for: "${currentNarration}". 
    Characters: ${characters.map(c => c.name).join(', ')}. 
    Project: ${projectTitle}.
    ${premiseContext}
    ${context}
    
    Ensure this new panel flows logically from the previous ones (if any) and maintains narrative continuity.`
  });
  return response.text?.trim() || currentNarration;
}

export async function getClarifyingQuestions(narration: string, characters: Character[], isPro: boolean = false): Promise<string[]> {
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  const response = await generateWithRetry(model, {
    contents: `Analyze this panel narration: "${narration}". Return 1-2 short clarifying questions about the visual scene or "NONE".`
  });
  const text = response.text?.trim() || "NONE";
  return text === "NONE" ? [] : text.split('\n').filter(Boolean).slice(0, 2);
}

export async function refinePrompt(narration: string, charactersInScene: Character[], answers: string[] = [], overallStyle: string = "Comic art", isPro: boolean = false): Promise<string> {
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  const response = await generateWithRetry(model, {
    contents: `Create a detailed visual prompt for: "${narration}". Styles: ${overallStyle}. Characters: ${charactersInScene.map(c => `${c.name} (${c.size || 'Average build'}): ${c.description}`).join('; ')}. Any specific answers: ${answers.join(', ')}.`
  });
  return response.text || narration;
}

export async function generateCharacterDescription(name: string, size?: string, isPro: boolean = false): Promise<string> {
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  const response = await generateWithRetry(model, { 
    contents: `Visual description for a comic character named "${name}" with a ${size || 'average'} build. Max 20 words.` 
  });
  return response.text?.trim() || "A character.";
}

export async function describeCharacterFromImage(imageBase64: string, isPro: boolean = false): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const model = isPro ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
  const response = await generateWithRetry(model, {
    contents: {
      parts: [
        { inlineData: { mimeType: match ? match[1] : "image/png", data: match ? match[2] : imageBase64 } },
        { text: "Describe this character's appearance, costume, and physical build/size concisely." }
      ]
    }
  });
  return response.text?.trim() || "A mysterious figure.";
}

export async function generateCharacterPortrait(
  description: string, 
  artStyle: string, 
  size?: string, 
  referenceImageBase64?: string,
  styleReferences: string[] = [],
  isPro: boolean = false
): Promise<string> {
  const parts: any[] = [];
  
  // Person/Identity Reference (if provided)
  if (referenceImageBase64) {
    const match = referenceImageBase64.match(/^data:(.+);base64,(.+)$/);
    parts.push({ text: "IDENTITY REFERENCE: Use the facial features and physical likeness of this person." });
    parts.push({ 
      inlineData: { 
        mimeType: match ? match[1] : "image/png", 
        data: match ? match[2] : referenceImageBase64 
      } 
    });
  }

  // Art Style References (Existing Cast)
  if (styleReferences.length > 0) {
    parts.push({ text: "STYLE REFERENCES: Strictly ADOPT the following art style, line work, and coloring for the final output." });
    styleReferences.forEach((img, idx) => {
      const match = img.match(/^data:(.+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2]
          }
        });
      }
    });
  }

  const identityInstruction = referenceImageBase64 
    ? "Maintain the exact facial structure and physical identity from the IDENTITY REFERENCE image." 
    : "";
    
  const styleInstruction = styleReferences.length > 0 
    ? "MANDATORY: Convert the person into the EXACT visual art style shown in the STYLE REFERENCES. Match the stroke weight, shading, and saturation perfectly. DO NOT produce a realistic photograph." 
    : `Use the master art style: ${artStyle}.`;

  parts.push({ 
    text: `ACTION: Generate a professional comic character portrait. 
    Character Name/Description: ${description}. 
    Physical Build: ${size || 'Average'}. 
    
    ${identityInstruction} 
    ${styleInstruction} 
    
    The final image MUST BE an artistic comic book character illustration. No photographic elements. Close-up face and upper torso.` 
  });

  const model = isPro ? 'gemini-3.1-flash-image-preview' : 'gemini-2.5-flash-image';
  const response = await generateWithRetry(model, { 
    contents: { parts }, 
    config: { 
      imageConfig: { 
        aspectRatio: "1:1",
        ...(isPro ? { imageSize: "1K" } : {})
      } 
    } 
  });

  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Portrait gen failed");
}

export async function generatePanelImage(promptText: string, characters: Character[], aspectRatio: AspectRatio = "16:9", isPro: boolean = false): Promise<string> {
  const parts: any[] = [];
  
  characters.forEach((c, i) => {
    parts.push({ text: `CHARACTER REFERENCE ${i+1} (${c.name}):` });
    parts.push({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } });
  });

  parts.push({ 
    text: `Generate a comic panel based on the following narration. 
    SCENE PROMPT: ${promptText}. 
    
    MAINTAIN VISUAL CONSISTENCY: 
    ${characters.map((c, i) => `- Character ${i+1} is ${c.name}, ${c.size || 'Average'}. Match their face and costume from the reference.`).join('\n')}
    
    The art style must strictly follow the character references provided. High quality comic book composition.` 
  } as any);

  const model = isPro ? 'gemini-3.1-flash-image-preview' : 'gemini-2.5-flash-image';
  const response = await generateWithRetry(model, { 
    contents: { parts }, 
    config: { 
      imageConfig: { 
        aspectRatio,
        ...(isPro ? { imageSize: "1K" } : {})
      } 
    } 
  });
  
  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Panel gen failed");
}

export async function editPanelImage(currentImageBase64: string, instruction: string, aspectRatio: AspectRatio = "16:9", isPro: boolean = false): Promise<string> {
  const match = currentImageBase64.match(/^data:(.+);base64,(.+)$/);
  const model = isPro ? 'gemini-3.1-flash-image-preview' : 'gemini-2.5-flash-image';
  const response = await generateWithRetry(model, {
    contents: { parts: [{ inlineData: { mimeType: match ? match[1] : "image/png", data: match ? match[2] : currentImageBase64 } }, { text: instruction }] },
    config: { 
      imageConfig: { 
        aspectRatio,
        ...(isPro ? { imageSize: "1K" } : {})
      } 
    }
  });
  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Edit failed");
}
