import { GoogleGenAI, Type } from "@google/genai";
import { Character, AspectRatio } from "../types.ts";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type ImageProvider = 'gemini' | 'huggingface';

const IMAGE_PROVIDER = ((process.env.IMAGE_PROVIDER || 'gemini').toLowerCase() as ImageProvider);
const GEMINI_API_KEY = process.env.API_KEY || process.env.GEMINI_API_KEY || "";
const HUGGINGFACE_API_KEY = process.env.HUGGINGFACE_API_KEY || "";
const HF_IMAGE_MODEL = process.env.HF_IMAGE_MODEL || 'stabilityai/stable-diffusion-xl-base-1.0';

const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '1:1': { width: 1024, height: 1024 },
  '4:3': { width: 1024, height: 768 },
  '16:9': { width: 1344, height: 768 },
  '9:16': { width: 768, height: 1344 },
  '3:4': { width: 768, height: 1024 }
};

const blobToDataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onloadend = () => resolve(reader.result as string);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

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
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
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

async function generateImageWithHuggingFace(prompt: string, aspectRatio: AspectRatio = '16:9'): Promise<string> {
  if (!HUGGINGFACE_API_KEY) throw new Error('HUGGINGFACE_API_KEY is missing.');
  const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const response = await fetch(`https://api-inference.huggingface.co/models/${HF_IMAGE_MODEL}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${HUGGINGFACE_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      inputs: prompt,
      parameters: {
        width: dims.width,
        height: dims.height,
        num_inference_steps: 30,
        guidance_scale: 7.5
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Unknown HF error');
    throw new Error(`Hugging Face failed (${response.status}): ${errText}`);
  }

  const blob = await response.blob();
  return blobToDataUrl(blob);
}

async function generateImageFromPrompt(prompt: string, aspectRatio: AspectRatio = '16:9'): Promise<string> {
  const orderedProviders: ImageProvider[] = IMAGE_PROVIDER === 'huggingface'
    ? ['huggingface', 'gemini']
    : ['gemini', 'huggingface'];

  let lastError: unknown;

  for (const provider of orderedProviders) {
    try {
      if (provider === 'huggingface') {
        return await generateImageWithHuggingFace(prompt, aspectRatio);
      }

      const response = await generateWithRetry('gemini-2.5-flash-image', {
        contents: { parts: [{ text: prompt }] },
        config: { imageConfig: { aspectRatio } }
      });

      const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
      if (part?.inlineData) {
        return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
      }
      throw new Error('Gemini returned no inline image data.');
    } catch (error) {
      lastError = error;
      console.warn(`Image generation failed on ${provider}, trying fallback.`, error);
    }
  }

  throw lastError || new Error('All image providers failed.');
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

  const prompt = `Transform this person into a comic character portrait. Style: ${projectArtStyle}. Archetype: ${styleDescription}. Close-up face only.`;

  if (IMAGE_PROVIDER === 'huggingface') {
    const imageUrl = await generateImageWithHuggingFace(prompt, '1:1');
    trackImageGeneration();
    return imageUrl;
  }

  const response = await generateWithRetry('gemini-2.5-flash-image', {
    contents: {
      parts: [
        { inlineData: { mimeType, data } },
        { text: prompt }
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
  if (characters.length === 0) return "Modern comic book art style";
  const parts = characters.slice(0, 3).map(c => ({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } }));
  parts.push({ text: "Describe this art style's specific visual characteristics (line weight, coloring style, level of detail) in one short sentence for an AI image generation prompt." } as any);
  const response = await generateWithRetry('gemini-3-flash-preview', { contents: { parts } });
  return response.text?.trim() || "Modern comic book art style";
}

export async function suggestNarration(projectTitle: string, currentNarration: string, characters: Character[]): Promise<string> {
  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: `Write a punchy, atmospheric comic panel narration for: "${currentNarration}". Characters: ${characters.map(c => c.name).join(', ')}. Project: ${projectTitle}.`
  });
  return response.text?.trim() || currentNarration;
}

export async function getClarifyingQuestions(narration: string, _characters: Character[]): Promise<string[]> {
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
    styleReferences.forEach((img) => {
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

  const prompt = `ACTION: Generate a professional comic character portrait.
  Character Name/Description: ${description}.
  Physical Build: ${size || 'Average'}.

  ${identityInstruction}
  ${styleInstruction}

  The final image MUST BE an artistic comic book character illustration. No photographic elements. Close-up face and upper torso.`;

  if (IMAGE_PROVIDER === 'huggingface') {
    const imageUrl = await generateImageWithHuggingFace(prompt, '1:1');
    trackImageGeneration();
    return imageUrl;
  }

  parts.push({ text: prompt });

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
  const parts: any[] = [];

  characters.forEach((c, i) => {
    parts.push({ text: `CHARACTER REFERENCE ${i + 1} (${c.name}):` });
    parts.push({ inlineData: { mimeType: "image/png", data: c.imageUrl.split(',')[1] } });
  });

  const prompt = `Generate a comic panel based on the following narration.
  SCENE PROMPT: ${promptText}.

  MAINTAIN VISUAL CONSISTENCY:
  ${characters.map((c, i) => `- Character ${i + 1} is ${c.name}, ${c.size || 'Average'}. Match their face and costume from the reference.`).join('\n')}

  The art style must strictly follow the character references provided. High quality comic book composition.`;

  if (IMAGE_PROVIDER === 'huggingface') {
    const imageUrl = await generateImageWithHuggingFace(prompt, aspectRatio);
    trackImageGeneration();
    return imageUrl;
  }

  parts.push({ text: prompt } as any);

  const response = await generateWithRetry('gemini-2.5-flash-image', {
    contents: { parts },
    config: { imageConfig: { aspectRatio } }
  });

  trackImageGeneration();
  const part = response.candidates?.[0]?.content?.parts.find((p: any) => p.inlineData);
  if (part?.inlineData) return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  throw new Error("Panel gen failed");
}

export async function editPanelImage(currentImageBase64: string, instruction: string, aspectRatio: AspectRatio = "16:9"): Promise<string> {
  const prompt = `Edit this comic panel with the following instruction: ${instruction}. Preserve character identity and art style consistency.`;

  if (IMAGE_PROVIDER === 'huggingface') {
    const imageUrl = await generateImageWithHuggingFace(prompt, aspectRatio);
    trackImageGeneration();
    return imageUrl;
  }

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
