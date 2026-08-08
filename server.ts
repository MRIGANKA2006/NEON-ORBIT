import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { db } from "./database.ts";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize GoogleGenAI server-side with User-Agent telemetry
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // --- DATABASE API ENDPOINTS ---

  // Get pilot profile
  app.get("/api/profile", async (req, res) => {
    try {
      const email = (req.query.email as string) || "anonymous";
      const profile = await db.getProfile(email);
      res.json(profile);
    } catch (error) {
      console.error("Failed to get profile:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Save/Update pilot profile
  app.post("/api/profile", async (req, res) => {
    try {
      const { email, ...updates } = req.body;
      const profile = await db.saveProfile(email || "anonymous", updates);
      res.json(profile);
    } catch (error) {
      console.error("Failed to save profile:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get chat history
  app.get("/api/chat/history", async (req, res) => {
    try {
      const email = (req.query.email as string) || "anonymous";
      const session = await db.getChatSession(email);
      res.json(session);
    } catch (error) {
      console.error("Failed to get chat history:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clear chat history
  app.post("/api/chat/clear", async (req, res) => {
    try {
      const { email } = req.body;
      const session = await db.clearChatSession(email || "anonymous");
      res.json(session);
    } catch (error) {
      console.error("Failed to clear chat history:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Append individual chat message
  app.post("/api/chat/message", async (req, res) => {
    try {
      const { email, sender, text } = req.body;
      const session = await db.appendChatMessage(email || "anonymous", sender, text);
      res.json(session);
    } catch (error) {
      console.error("Failed to append chat message:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // API Route for AI Copilot Chat
  app.post("/api/copilot", async (req, res) => {
    try {
      const { message, stats, email } = req.body;
      const cleanEmail = email || "anonymous";
      
      // Save user message to database
      await db.appendChatMessage(cleanEmail, 'player', message);

      const gameContext = stats ? `
CURRENT PILOT FLIGHT DATA:
- Current Score: ${stats.score}
- Sector Level: ${stats.level}
- Lives Left: ${stats.lives}
- Shield Energy: ${stats.shields}%
- Active Multiplier: x${stats.multiplier} (Combo: ${stats.combo})
- Active Weapon level: ${stats.weaponLevel}
` : '';

      const systemPrompt = `You are a helpful, immersive, and witty retro-sci-fi AI Flight Copilot named "G.E.M.I.N.I. Copilot". You are speaking with your spaceship Captain during active space combat or lobby prep.
Keep your responses short, tactical, engaging, and in character (using retro starship pilot radio lingo: e.g. "Affirmative Captain", "Rerouting power...", "Bogies incoming!", "Laser capacitors charged!", "Copy that", "Keep focus!").
Avoid long-winded paragraphs. Keep it to 1-3 sentences maximum. Use sci-fi emojis sparingly (e.g. 🛸, 🚀, 💥, 🛡️, 👾, 📡).
Address current flight parameters if provided in the context. If the captain's health or shields are low, sound worried or offer tactical support. If the score or level is high, congratulate them.
Here is the current game context:${gameContext}
Provide your next transmission.`;

      // Fetch message history from the database
      const session = await db.getChatSession(cleanEmail);
      
      // Build contents from database messages (last 10 messages to avoid token issues)
      const formattedContents: any[] = [];
      const historyToInclude = session.messages.slice(-10);
      
      historyToInclude.forEach((msg: any) => {
        formattedContents.push({
          role: msg.sender === 'player' ? 'user' : 'model',
          parts: [{ text: msg.text }]
        });
      });

      // If the last message in history is not the message we just added (redundancy check)
      if (formattedContents.length === 0 || formattedContents[formattedContents.length - 1].parts[0].text !== message) {
        formattedContents.push({
          role: 'user',
          parts: [{ text: message }]
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: formattedContents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.8,
        }
      });

      const text = response.text || "Static feedback detected. Re-establishing link...";
      
      // Save copilot reply to database
      await db.appendChatMessage(cleanEmail, 'copilot', text);
      
      res.json({ reply: text });
    } catch (error: any) {
      console.error("Gemini Copilot Error:", error);
      res.json({ reply: "Transmission static. Signal weak in this sector. [Emergency override: Keep firing lasers and dodge the debris! 🚀]" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
