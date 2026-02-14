
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Character, Panel, AspectRatio } from "../types";

const API_KEY = process.env.API_KEY || "";

export const getGeminiClient = () => {
  if (!API_KEY) {
    throw new Error("API Key is missing. Please ensure process.env.API_KEY is set.");
  }
  return new GoogleGenAI({ apiKey: API_KEY });
};

/**
 * Analyzes a user-uploaded photo and suggests 4 distinct comic book styles/archetypes
 * that would fit the person's look.
 * 
 * If existingCharacters are provided, suggestions will align with their theme.
 */
export async function suggestComicStyles(imageBase64: string, existingCharacters: Character[] = []): Promise<string[]> {
  const ai = getGeminiClient();
  const parts: any[] = [];
  
  // 1. Add the user's uploaded photo (The subject)
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  parts.push({ inlineData: { mimeType, data } });

  // 2. Add up to 3 existing characters for context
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
    For example, if the existing characters are "Cyberpunk", suggest "Cyberpunk Hacker", "Street Samurai", etc. 
    If they are "High Fantasy", suggest "Elven Ranger", "Mage", etc.
    `;
  } else {
    prompt += `
    Task: Suggest 4 distinct, creative comic book character archetypes or visual styles that this person could be transformed into (e.g., 'Gritty Noir Detective', 'Cyberpunk Rebel', 'Silver Age Superhero', 'Fantasy Warlock').
    `;
  }

  prompt += `
    Return a JSON array of strings containing the 4 suggestions.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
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
    });

    const text = response.text?.trim() || "[]";
    const styles = JSON.parse(text);
    if (Array.isArray(styles) && styles.length > 0) {
      return styles.slice(0, 4);
    }
    throw new Error("Invalid JSON response");
  } catch (error) {
    console.error("Error suggesting styles:", error);
    // Fallback styles
    return ["Classic Superhero", "Noir Detective", "Sci-Fi Rebel", "Modern Action Hero"];
  }
}

/**
 * Generates a specific character variant based on an uploaded photo and a selected style.
 */
export async function generateCharacterVariant(
  imageBase64: string,
  styleDescription: string,
  projectArtStyle: string
): Promise<string> {
  const ai = getGeminiClient();
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const prompt = `
    Transform the person in this image into a comic book character.
    
    Target Archetype/Theme: ${styleDescription}
    Overall Art Style: ${projectArtStyle}
    
    Instructions:
    1. FRAMING: Generate a CLOSE-UP FACE PORTRAIT (Head and Shoulders ONLY).
    2. IDENTITY: Keep the person's key facial features identifiable (hair color, face shape, beard/glasses if any).
    3. COSTUME: Change their clothing/costume to match the "${styleDescription}".
    4. STYLE: Render strictly in the requested comic art style.
    5. BACKGROUND: Simple solid color or abstract background.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { inlineData: { mimeType, data } },
        { text: prompt }
      ]
    },
    config: {
      imageConfig: { aspectRatio: "1:1" }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  throw new Error("Failed to generate variant");
}

/**
 * Analyzes character reference images to detect their art style.
 */
export async function detectArtStyle(characters: Character[]): Promise<string> {
  const ai = getGeminiClient();
  const parts: any[] = [];
  
  // Use up to 3 characters for analysis to get a representative style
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

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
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
  const ai = getGeminiClient();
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

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });

  return response.text?.trim() || currentNarration;
}

/**
 * Checks the narration and character context to see if more details are needed.
 * Returns a list of 0-2 clarifying questions.
 */
export async function getClarifyingQuestions(
  narration: string,
  characters: Character[]
): Promise<string[]> {
  const ai = getGeminiClient();
  const characterContext = characters
    .map(c => `Character "${c.name}": ${c.description}`)
    .join("\n");

  const prompt = `
    You are an expert storyboard artist. A user wants to generate a comic panel from this narration:
    "${narration}"

    Character references:
    ${characterContext}

    If the narration is vague about background, lighting, or specific character expressions/poses, provide 1 or 2 SHORT, direct questions to the user to get more detail (e.g., "What is the lighting like?", "What is [Character] doing with their hands?").
    If the narration is detailed enough, return "NONE".
    
    Response format: Just the questions separated by new lines, or "NONE".
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });

  const text = response.text?.trim() || "NONE";
  if (text === "NONE") return [];
  return text.split('\n').filter(q => q.trim().length > 0).slice(0, 2);
}

/**
 * Generates an optimized prompt for image generation based on scene narration and character descriptions.
 * The characters array passed here should already contain the overridden descriptions for this panel.
 */
export async function refinePrompt(
  narration: string,
  charactersInScene: Character[],
  answers: string[] = [],
  overallStyle: string = "High-quality comic book art, detailed ink, vibrant colors, cinematic lighting, sharp focus, professional comic illustration"
): Promise<string> {
  const ai = getGeminiClient();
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

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });

  return response.text || narration;
}

/**
 * Generates a character description based on name.
 */
export async function generateCharacterDescription(name: string): Promise<string> {
  const ai = getGeminiClient();
  const prompt = `Create a brief, visual character description (costume, physical traits) for a comic book character named "${name}". Keep it under 30 words.`;
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt
  });
  return response.text?.trim() || "A mysterious character.";
}

/**
 * Generates a character description based on an uploaded image.
 */
export async function describeCharacterFromImage(imageBase64: string): Promise<string> {
  const ai = getGeminiClient();
  
  // Extract mime type and data
  const match = imageBase64.match(/^data:(.+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/png";
  const data = match ? match[2] : imageBase64;

  const prompt = "Analyze this character image. Provide a concise visual description of their costume, clothing style, key physical traits, and colors. Keep it under 40 words, suitable for character consistency in comic generation.";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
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
 * Now supports optional reference image for consistency/stylization.
 */
export async function generateCharacterPortrait(
  description: string,
  artStyle: string,
  referenceImageBase64?: string
): Promise<string> {
  const ai = getGeminiClient();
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
      text: `Generate a character portrait for a comic book based on this reference image.
      
      Character Description: ${description}
      Art Style: ${artStyle}
      
      Instructions:
      1. FRAMING: Generate a CLOSE-UP FACE PORTRAIT (Head and Shoulders ONLY).
      2. If the reference is a real photo, HEAVILY STYLIZE it to match the "${artStyle}" while preserving the person's identity (facial features, hair) and costume. 
      3. Do NOT just copy the photo; make it look like a drawing/illustration in the requested style.
      4. Background: Simple, solid color or abstract.`
    });
  } else {
    parts.push({ 
      text: `Generate a character portrait for a comic book.
      
      Character Description: ${description}
      Art Style: ${artStyle}
      
      Instructions:
      1. FRAMING: Generate a CLOSE-UP FACE PORTRAIT (Head and Shoulders ONLY).
      2. Ensure high quality and clear facial details matching the description.
      3. Background: Neutral or simple, solid color.`
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: "1:1"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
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
  const ai = getGeminiClient();
  
  // Use character images as reference for consistency
  const parts: any[] = characters.map(char => ({
    inlineData: {
      mimeType: "image/png",
      data: char.imageUrl.split(',')[1]
    }
  }));

  parts.push({ text: `Generate a single comic panel based on this description. Ensure characters look exactly like the provided reference images. Visual Prompt: ${promptText}` });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: aspectRatio
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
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
  const ai = getGeminiClient();
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/png",
            data: currentImageBase64.split(',')[1]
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
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Failed to edit image");
}
