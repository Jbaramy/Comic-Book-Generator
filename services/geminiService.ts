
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
 */
export async function refinePrompt(
  narration: string,
  charactersInScene: Character[],
  answers: string[] = [],
  overallStyle: string = "High-quality comic book art, detailed ink, vibrant colors, cinematic lighting, sharp focus, professional comic illustration"
): Promise<string> {
  const ai = getGeminiClient();
  const characterContext = charactersInScene
    .map(c => `Character "${c.name}": ${c.description}`)
    .join("\n");

  const answersText = answers.length > 0 ? `User clarifications: ${answers.join(". ")}` : "";

  const prompt = `
    Convert the following comic narration into a highly detailed visual prompt for an image generator.
    Maintain character consistency based on these descriptions:
    ${characterContext}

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
