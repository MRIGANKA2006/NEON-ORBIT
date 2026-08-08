import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { firestore } from "./src/lib/firebase";

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

interface PilotProfile {
  email: string;
  scrap: number;
  highScore: number;
  totalGames: number;
  techTree: any;
  customization: any;
  achievements: any[];
  updatedAt: string;
}

interface ChatMessage {
  id: string;
  sender: 'player' | 'copilot';
  text: string;
  timestamp: string;
}

interface ChatSession {
  id: string;
  email: string;
  messages: ChatMessage[];
  updatedAt: string;
}

interface DatabaseSchema {
  profiles: Record<string, PilotProfile>;
  chatSessions: Record<string, ChatSession>;
}

class Database {
  private memoryCache: DatabaseSchema = {
    profiles: {},
    chatSessions: {}
  };
  private isLoaded = false;
  private writeQueue: Promise<void> = Promise.resolve();

  private sanitizeDocId(key: string): string {
    return key.replace(/[^a-zA-Z0-9_-]/g, "_");
  }

  private async ensureInitialized() {
    if (this.isLoaded) return;
    try {
      await fs.mkdir(DB_DIR, { recursive: true });
      try {
        const raw = await fs.readFile(DB_FILE, "utf-8");
        this.memoryCache = JSON.parse(raw);
      } catch (e) {
        this.memoryCache = {
          profiles: {},
          chatSessions: {}
        };
        await this.persist();
      }
      this.isLoaded = true;
    } catch (err) {
      console.error("Failed to initialize local cache:", err);
    }
  }

  private async persist(): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        const tempFile = `${DB_FILE}.tmp`;
        const data = JSON.stringify(this.memoryCache, null, 2);
        await fs.writeFile(tempFile, data, "utf-8");
        await fs.rename(tempFile, DB_FILE);
      } catch (err) {
        console.error("Database persistence write failed:", err);
      }
    });
    return this.writeQueue;
  }

  // --- PILOT PROFILES ---

  public async getProfile(email: string): Promise<PilotProfile> {
    await this.ensureInitialized();
    const cleanEmail = email.toLowerCase().trim() || "anonymous";
    const docId = this.sanitizeDocId(cleanEmail);

    // Try Firestore first
    try {
      const docRef = doc(firestore, "pilotProfiles", docId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as PilotProfile;
        this.memoryCache.profiles[cleanEmail] = data;
        await this.persist();
        return data;
      }
    } catch (err) {
      console.warn("Firestore fetch profile warning (using local fallback):", err);
    }

    if (!this.memoryCache.profiles[cleanEmail]) {
      const defaultProfile: PilotProfile = {
        email: cleanEmail,
        scrap: 500,
        highScore: 0,
        totalGames: 0,
        techTree: {
          weaponLevel: 1,
          shieldLevel: 1,
          engineLevel: 1,
          droneUnlocked: false,
          empUnlocked: false
        },
        customization: {
          primaryColor: '#daefff',
          engineGlow: 'cyan',
          wingsStyle: 'swept',
          weaponPods: 'none',
          cockpitStyle: 'faceted'
        },
        achievements: [],
        updatedAt: new Date().toISOString()
      };
      this.memoryCache.profiles[cleanEmail] = defaultProfile;
      await this.persist();

      try {
        const docRef = doc(firestore, "pilotProfiles", docId);
        await setDoc(docRef, defaultProfile, { merge: true });
      } catch (err) {
        console.warn("Firestore save default profile warning:", err);
      }
    }

    return this.memoryCache.profiles[cleanEmail];
  }

  public async saveProfile(email: string, updates: Partial<PilotProfile>): Promise<PilotProfile> {
    await this.ensureInitialized();
    const cleanEmail = email.toLowerCase().trim() || "anonymous";
    const current = await this.getProfile(cleanEmail);
    const docId = this.sanitizeDocId(cleanEmail);
    
    const updatedProfile: PilotProfile = {
      ...current,
      ...updates,
      email: cleanEmail,
      updatedAt: new Date().toISOString()
    };

    this.memoryCache.profiles[cleanEmail] = updatedProfile;
    await this.persist();

    // Sync to Firestore cloud database
    try {
      const docRef = doc(firestore, "pilotProfiles", docId);
      await setDoc(docRef, updatedProfile, { merge: true });
    } catch (err) {
      console.warn("Firestore save profile warning:", err);
    }

    return updatedProfile;
  }

  // --- CO-PILOT CHATS ---

  public async getChatSession(email: string): Promise<ChatSession> {
    await this.ensureInitialized();
    const cleanEmail = email.toLowerCase().trim() || "anonymous";
    const docId = this.sanitizeDocId(cleanEmail);

    try {
      const docRef = doc(firestore, "chatSessions", docId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data() as ChatSession;
        this.memoryCache.chatSessions[cleanEmail] = data;
        await this.persist();
        return data;
      }
    } catch (err) {
      console.warn("Firestore fetch chat session warning (using local fallback):", err);
    }

    if (!this.memoryCache.chatSessions[cleanEmail]) {
      const defaultSession: ChatSession = {
        id: cleanEmail,
        email: cleanEmail,
        messages: [
          {
            id: 'init-msg',
            sender: 'copilot',
            text: "Welcome back, Commander. Core flight systems online. Awaiting engine launch sequence.",
            timestamp: new Date().toISOString()
          }
        ],
        updatedAt: new Date().toISOString()
      };
      this.memoryCache.chatSessions[cleanEmail] = defaultSession;
      await this.persist();

      try {
        const docRef = doc(firestore, "chatSessions", docId);
        await setDoc(docRef, defaultSession, { merge: true });
      } catch (err) {
        console.warn("Firestore save chat session warning:", err);
      }
    }

    return this.memoryCache.chatSessions[cleanEmail];
  }

  public async appendChatMessage(email: string, sender: 'player' | 'copilot', text: string): Promise<ChatSession> {
    await this.ensureInitialized();
    const cleanEmail = email.toLowerCase().trim() || "anonymous";
    const session = await this.getChatSession(cleanEmail);
    const docId = this.sanitizeDocId(cleanEmail);
    
    const newMsg: ChatMessage = {
      id: `${sender}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      sender,
      text,
      timestamp: new Date().toISOString()
    };

    session.messages.push(newMsg);
    session.updatedAt = new Date().toISOString();
    
    this.memoryCache.chatSessions[cleanEmail] = session;
    await this.persist();

    try {
      const docRef = doc(firestore, "chatSessions", docId);
      await setDoc(docRef, session, { merge: true });
    } catch (err) {
      console.warn("Firestore append chat message warning:", err);
    }

    return session;
  }

  public async clearChatSession(email: string): Promise<ChatSession> {
    await this.ensureInitialized();
    const cleanEmail = email.toLowerCase().trim() || "anonymous";
    const docId = this.sanitizeDocId(cleanEmail);

    delete this.memoryCache.chatSessions[cleanEmail];
    await this.persist();

    try {
      const docRef = doc(firestore, "chatSessions", docId);
      await setDoc(docRef, {
        id: cleanEmail,
        email: cleanEmail,
        messages: [],
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn("Firestore clear chat session warning:", err);
    }

    return this.getChatSession(cleanEmail);
  }
}

export const db = new Database();

