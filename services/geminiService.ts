
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Character, Panel, AspectRatio } from "../types";

const API_KEY = process.env.API_KEY || "";

export const getGeminiClient = () => {
  if (!API_KEY) {
    throw new Error("API Key is missing. Please ensure process.env.API_KEY is set.");
  }
  return new GoogleGenAI({ apiKey: API_KEY });
};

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
  // Dispatch event for UI updates
  window.dispatchEvent(new Event('usage_updated'));
};

/**
 * Helper to retry generation on 429/503 errors.
 */
async function generateWithRetry(
  model: string, 
  params: any, 
  retries = 5
): Promise<GenerateContentResponse> {
  const ai = getGeminiClient();
  let lastError;

  for (let i = 0; i < retries; i++) {
    try {
      return await ai.models.generateContent({ model, ...params });
    } catch (e: any) {
      lastError = e;
      
      // Handle high demand (503) and quota (429) errors
      const errorMsg = e.message?.toLowerCase() || "";
      const isRetryable = 
        e.status === 429 || e.code === 429 || e.status === 503 || e.code === 503 ||
        errorMsg.includes('429') || 
        errorMsg.includes('503') || 
        errorMsg.includes('quota') || 
        errorMsg.includes('exhausted') ||
        errorMsg.includes('high demand') ||
        errorMsg.includes('temporary');

      if (isRetryable && i < retries - 1) {
        // Exponential backoff: 2s, 4s, 8s, 16s...
        const waitTime = Math.pow(2, i + 1) * 1000 + Math.random() * 1000;
        console.warn(`Gemini API busy (${e.status || 'spike'}). Retrying in ${Math.round(waitTime)}ms... (Attempt ${i + 1}/${retries})`);
        await delay(waitTime);
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

/**
 * Analyzes a user-uploaded photo and suggests 4 distinct comic book styles/archetypes.
 */
export async function suggestComicStyles(imageBase64: string, existingCharacters: Character[] = []): Promise<string[]> {
  const parts: any[] = [];
  
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  parts.push({ inlineData: { mimeType, data } });

  existingCharacters.slice(0, 3).forEach(c => {
    const cMatch = c.imageUrl.match(/^data:(.+);base64,(.+)$/);
    if (cMatch) {
       parts.push({ 
         inlineData: { 
           mimeType: cMatch[1], 
           data: cMatch[2] 
         } 
       });
    }
  });

  let prompt = `
    Image 1 is the NEW character (a real person).
  `;

  if (existingCharacters.length > 0) {
    prompt += `
    The subsequent images are EXISTING characters in the comic cast.
    
    Task: Suggest 4 creative comic book character archetypes for the NEW person (Image 1) that fit visually and thematically with the EXISTING characters.
    `;
  } else {
    prompt += `
    Task: Suggest 4 distinct, creative comic book character archetypes or visual styles that this person could be transformed into.
    `;
  }

  prompt += `
    Return a JSON array of strings containing the 4 suggestions.
  `;

  try {
    const response = await generateWithRetry(
      'gemini-3-flash-preview',
      {
        contents: {
          parts: [
            ...parts,
            { text: prompt }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        }
      }
    );

    const text = response.text?.trim() || "[]";
    const styles = JSON.parse(text);
    if (Array.isArray(styles) && styles.length > 0) {
      return styles.slice(0, 4);
    }
    throw new Error("Invalid JSON response");
  } catch (error) {
    console.error("Error suggesting styles:", error);
    return ["Classic Superhero", "Noir Detective", "Sci-Fi Rebel", "Modern Action Hero"];
  }
}

/**
 * Generates a specific character variant.
 */
export async function generateCharacterVariant(
  imageBase64: string,
  styleDescription: string,
  projectArtStyle: string
): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const prompt = `
    Transform the person in this image into a comic book character.
    
    Target Archetype/Theme: ${styleDescription}
    Overall Art Style: ${projectArtStyle}
    
    Instructions:
    1. FRAMING: Generate a CLOSE-UP FACE PORTRAIT (Head and Shoulders ONLY).
    2. IDENTITY: Keep the person's key facial features identifiable.
    3. COSTUME: Change their clothing/costume to match the "${styleDescription}".
    4. STYLE: Render strictly in the requested comic art style.
    5. BACKGROUND: Simple solid color or abstract background.
  `;

  const response = await generateWithRetry(
    'gemini-2.5-flash-image',
    {
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: { aspectRatio: "1:1" }
      }
    }
  );

  trackImageGeneration(); // Track usage

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }
  throw new Error("Failed to generate variant");
}

/**
 * Analyzes character reference images to detect their art style.
 */
export async function detectArtStyle(characters: Character[]): Promise<string> {
  const parts: any[] = [];
  
  characters.slice(0, 3).forEach(c => {
    parts.push({
      inlineData: {
        mimeType: "image/png",
        data: c.imageUrl.split(',')[1]
      }
    });
  });

  parts.push({ 
    text: "Analyze the art style of these character images. Describe the art style (medium, line work, shading, color palette, artistic influence) in a single concise sentence (under 20 words) to be used as a style instruction for an AI image generator. Return ONLY the style description." 
  });

  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: { parts }
  });

  return response.text?.trim() || "High-quality comic book art";
}

/**
 * Suggests a descriptive comic narration based on project context.
 */
export async function suggestNarration(
  projectTitle: string,
  currentNarration: string,
  characters: Character[]
): Promise<string> {
  const characterContext = characters
    .map(c => `- ${c.name}: ${c.description}`)
    .join("\n");

  const prompt = `
    You are a professional comic book writer. 
    The series title is: "${projectTitle}"
    Available Characters:
    ${characterContext}

    Current scene context/draft: "${currentNarration || 'Starting a new scene'}"

    Improve or generate a descriptive narration for a single comic panel. 
    It should be vivid, atmospheric, and punchy. Focus on action, emotion, and environment.
    Keep it under 50 words. 
    Return ONLY the narration text.
  `;

  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: prompt,
  });

  return response.text?.trim() || currentNarration;
}

/**
 * Checks the narration and character context to see if more details are needed.
 */
export async function getClarifyingQuestions(
  narration: string,
  characters: Character[]
): Promise<string[]> {
  const characterContext = characters
    .map(c => `Character "${c.name}": ${c.description}`)
    .join("\n");

  const prompt = `
    You are an expert storyboard artist. A user wants to generate a comic panel from this narration:
    "${narration}"

    Character references:
    ${characterContext}

    If the narration is vague about background, lighting, or specific character expressions/poses, provide 1 or 2 SHORT, direct questions to the user to get more detail.
    If the narration is detailed enough, return "NONE".
    
    Response format: Just the questions separated by new lines, or "NONE".
  `;

  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: prompt,
  });

  const text = response.text?.trim() || "NONE";
  if (text === "NONE") return [];
  return text.split('\n').filter(q => q.trim().length > 0).slice(0, 2);
}

/**
 * Generates an optimized prompt for image generation based on scene narration and character descriptions.
 */
export async function refinePrompt(
  narration: string,
  charactersInScene: Character[],
  answers: string[] = [],
  overallStyle: string = "High-quality comic book art, detailed ink, vibrant colors, cinematic lighting, sharp focus, professional comic illustration"
): Promise<string> {
  const characterContext = charactersInScene
    .map(c => `Character "${c.name}" Look: ${c.description}`)
    .join("\n");

  const answersText = answers.length > 0 ? `User clarifications: ${answers.join(". ")}` : "";

  const prompt = `
    Convert the following comic narration into a highly detailed visual prompt for an image generator.
    
    CRITICAL: You MUST describe the characters exactly as defined below.
    ${characterContext ? `Active Characters:\n${characterContext}` : "No specific characters assigned to this scene, generate generic figures if needed."}

    Style Requirement: ${overallStyle}

    Narration: "${narration}"
    ${answersText}

    Return ONLY the optimized visual prompt string.
  `;

  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: prompt,
  });

  return response.text || narration;
}

/**
 * Generates a character description based on name.
 */
export async function generateCharacterDescription(name: string): Promise<string> {
  const prompt = `Create a brief, visual character description (costume, physical traits) for a comic book character named "${name}". Keep it under 30 words.`;
  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: prompt
  });
  return response.text?.trim() || "A mysterious character.";
}

/**
 * Generates a character description based on an uploaded image.
 */
export async function describeCharacterFromImage(imageBase64: string): Promise<string> {
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const prompt = "Analyze this character image. Provide a concise visual description of their costume, clothing style, key physical traits, and colors. Keep it under 40 words, suitable for character consistency in comic generation.";

  const response = await generateWithRetry('gemini-3-flash-preview', {
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType,
            data: data
          }
        },
        { text: prompt }
      ]
    }
  });

  return response.text?.trim() || "A character with distinct features.";
}

/**
 * Generates a character portrait based on description.
 */
export async function generateCharacterPortrait(
  description: string,
  artStyle: string,
  referenceImageBase64?: string
): Promise<string> {
  const parts: any[] = [];

  if (referenceImageBase64) {
    const match = referenceImageBase64.match(/^data:(.+);base64,(.+)$/);
    const mimeType = match ? match[1] : "image/png";
    const data = match ? match[2] : referenceImageBase64;

    parts.push({
      inlineData: {
        mimeType: mimeType,
        data: data
      }
    });

    parts.push({ 
      text: `Generate a character portrait based on this reference image.
      Character Description: ${description}
      Art Style: ${artStyle}
      Instructions:
      1. CLOSE-UP FACE PORTRAIT.
      2. STYLIZE to match "${artStyle}".
      3. Background: Simple solid color.`
    });
  } else {
    parts.push({ 
      text: `Generate a character portrait for a comic book.
      Character Description: ${description}
      Art Style: ${artStyle}
      Instructions:
      1. CLOSE-UP FACE PORTRAIT.
      2. High quality, clear facial details.
      3. Background: Neutral solid color.`
    });
  }

  const response = await generateWithRetry(
    'gemini-2.5-flash-image',
    {
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    }
  );

  trackImageGeneration(); // Track usage

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image data returned from Gemini");
}

/**
 * Generates a comic panel image using Gemini 2.5 Flash Image.
 */
export async function generatePanelImage(
  promptText: string,
  characters: Character[],
  aspectRatio: AspectRatio = "16:9"
): Promise<string> {
  
  // Use character images as reference for consistency
  const parts: any[] = characters.map(char => {
    const match = char.imageUrl.match(/^data:(.+);base64,(.+)$/);
    return {
      inlineData: {
        mimeType: match ? match[1] : "image/png",
        data: match ? match[2] : char.imageUrl.split(',')[1] // fallback
      }
    };
  });

  parts.push({ text: `Generate a single comic panel. Visual Prompt: ${promptText}. Ensure characters match the provided references.` });

  const response = await generateWithRetry(
    'gemini-2.5-flash-image',
    {
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio
        }
      }
    }
  );

  trackImageGeneration(); // Track usage

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image data returned from Gemini");
}

/**
 * Edits an existing comic panel image based on a user's instruction.
 */
export async function editPanelImage(
  currentImageBase64: string,
  instruction: string,
  aspectRatio: AspectRatio = "16:9"
): Promise<string> {
  
  const match = currentImageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : currentImageBase64;

  const response = await generateWithRetry(
    'gemini-2.5-flash-image',
    {
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: data
            }
          },
          { text: instruction }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio
        }
      }
    }
  );

  trackImageGeneration(); // Track usage

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Failed to edit image");
}
