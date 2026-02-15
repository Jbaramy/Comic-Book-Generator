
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

export async function suggestComicStyles(imageBase64: string, existingCharacters: Character[] = []): Promise<string[]> {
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
    const response = await generateWithRetry('gemini-3-flash-preview', {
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

export async function generateCharacterVariant(imageBase64: string, styleDescription: string, projectArtStyle: string): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const response = await generateWithRetry('gemini-2.5-flash-image', {
    contents: {
      parts: [
        { inlineData: { mimeType, data } },
        { text: `Transform into a comic character portrait. Style: ${projectArtStyle}. Archetype: ${styleDescription}. Close-up face only.` }
      ]
    },
    config: { imageConfig: { aspectRatio: "1:1" } }
  });

  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Failed variant gen");
}

export async function detectArtStyle(characters: Character[]): Promise<string> {
  const parts = characters.slice(0, 3).map(c => ({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } }));
  parts.push({ text: "Describe this art style in one short sentence for an AI prompt." } as any);
  const response = await generateWithRetry('gemini-3-flash-preview', { contents: { parts } });
  return response.text?.trim() || "Classic comic style";
}

export async function suggestNarration(projectTitle: string, currentNarration: string, characters: Character[]): Promise<string> {
  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: `Write a punchy, atmospheric comic panel narration for: "${currentNarration}". Characters: ${characters.map(c => c.name).join(', ')}. Project: ${projectTitle}.`
  });
  return response.text?.trim() || currentNarration;
}

export async function getClarifyingQuestions(narration: string, characters: Character[]): Promise<string[]> {
  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: `Analyze this panel narration: "${narration}". Return 1-2 short clarifying questions about the visual scene or "NONE".`
  });
  const text = response.text?.trim() || "NONE";
  return text === "NONE" ? [] : text.split('\n').filter(Boolean).slice(0, 2);
}

export async function refinePrompt(narration: string, charactersInScene: Character[], answers: string[] = [], overallStyle: string = "Comic art"): Promise<string> {
  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: `Create a detailed visual prompt for: "${narration}". Styles: ${overallStyle}. Characters: ${charactersInScene.map(c => `${c.name} (${c.size || 'Average build'}): ${c.description}`).join('; ')}. Any specific answers: ${answers.join(', ')}.`
  });
  return response.text || narration;
}

export async function generateCharacterDescription(name: string, size?: string): Promise<string> {
  const response = await generateWithRetry('gemini-3-flash-preview', { 
    contents: `Visual description for a comic character named "${name}" with a ${size || 'average'} build. Max 20 words.` 
  });
  return response.text?.trim() || "A character.";
}

export async function describeCharacterFromImage(imageBase64: string): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const response = await generateWithRetry('gemini-3-flash-preview', {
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
  styleReferences: string[] = []
): Promise<string> {
  const parts: any[] = [];
  
  // Person/Identity Reference (if provided)
  if (referenceImageBase64) {
    const match = referenceImageBase64.match(/^data:(.+);base64,(.+)$/);
    parts.push({ 
      inlineData: { 
        mimeType: match ? match[1] : "image/png", 
        data: match ? match[2] : referenceImageBase64 
      } 
    });
  }

  // Art Style References (Existing Cast)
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

  const identityInstruction = referenceImageBase64 ? "Maintain the physical identity and facial features of the first reference image provided." : "";
  const styleInstruction = styleReferences.length > 0 ? "Strictly follow the exact art style, line work, coloring technique, and aesthetic of the other provided reference images." : `Use the style: ${artStyle}.`;

  parts.push({ 
    text: `Generate a character portrait. Description: ${description}. Build/Size: ${size || 'Average'}. 
    ${identityInstruction} 
    ${styleInstruction} 
    The final image should be a professional high-quality comic book character profile. Close-up face and upper torso.` 
  });

  const response = await generateWithRetry('gemini-2.5-flash-image', { 
    contents: { parts }, 
    config: { imageConfig: { aspectRatio: "1:1" } } 
  });

  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Portrait gen failed");
}

export async function generatePanelImage(promptText: string, characters: Character[], aspectRatio: AspectRatio = "16:9"): Promise<string> {
  const parts = characters.map(c => ({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } }));
  parts.push({ text: `Generate a comic panel. Prompt: ${promptText}. Physical characteristics to maintain: ${characters.map(c => `${c.name} is ${c.size || 'Average'}`).join(', ')}. Ensure characters match references.` } as any);
  const response = await generateWithRetry('gemini-2.5-flash-image', { contents: { parts }, config: { imageConfig: { aspectRatio } } });
  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Panel gen failed");
}

export async function editPanelImage(currentImageBase64: string, instruction: string, aspectRatio: AspectRatio = "16:9"): Promise<string> {
  const match = currentImageBase64.match(/^data:(.+);base64,(.+)$/);
  const response = await generateWithRetry('gemini-2.5-flash-image', {
    contents: { parts: [{ inlineData: { mimeType: match ? match[1] : "image/png", data: match ? match[2] : currentImageBase64 } }, { text: instruction }] },
    config: { imageConfig: { aspectRatio } }
  });
  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Edit failed");
}
