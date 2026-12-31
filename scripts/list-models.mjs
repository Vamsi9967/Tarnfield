// Which models this key can actually reach. Never guess a model ID.
import { GoogleGenAI } from "@google/genai";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const names = [];
for await (const m of await ai.models.list()) {
  names.push(`${m.name?.replace("models/", "")}  —  in ${m.inputTokenLimit ?? "?"} / out ${m.outputTokenLimit ?? "?"}`);
}
console.log(names.length ? names.join("\n") : "(none returned)");
