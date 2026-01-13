
import { GoogleGenAI } from "@google/genai";

export const processIdPhoto = async (
  base64Image: string,
  userPrompt: string,
  additionalParams: string,
  targetPresetLabel: string
): Promise<string | null> => {
  // Initialize AI instance right before usage as per best practices
  if (!process.env.API_KEY) {
    console.error("API Key not found in environment variables");
    return null;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Base64 cleaning: remove prefix if exists
  const base64Data = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

  const prompt = `
    Edit this photo to be used as a formal ID document (${targetPresetLabel}).
    Requirements:
    1. Replace the background with solid white.
    2. Center the face, ensure the gaze is directly into the camera.
    3. Lighting should be even, professional, with no harsh shadows on the face.
    4. User style instructions: ${userPrompt}.
    5. Additional parameters: ${additionalParams}.
    6. Maintain facial features exactly, just enhance the overall quality and formal appearance.
    7. Output ONLY the resulting image.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: 'image/png',
            },
          },
          { text: prompt },
        ],
      },
    });

    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }

    return null;
  } catch (error) {
    console.error("Error generating ID photo:", error);
    return null;
  }
};
