import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, PlayerStats } from '../types';
import { Terminal, Send, Trash2, Radio, Sparkles } from 'lucide-react';

interface CopilotTerminalProps {
  stats: PlayerStats | null;
  incomingComm: { text: string; sender: 'player' | 'copilot' } | null;
  onMinimize?: () => void;
}

const EMAIL = 'mrigankaroy2006@gmail.com';

export default function CopilotTerminal({ stats, incomingComm, onMinimize }: CopilotTerminalProps) {
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load chat history from database (falling back to localStorage) on mount
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const response = await fetch(`/api/chat/history?email=${encodeURIComponent(EMAIL)}`);
        if (response.ok) {
          const session = await response.json();
          if (session && session.messages && session.messages.length > 0) {
            const parsedMessages = session.messages.map((m: any) => ({
              id: m.id,
              sender: m.sender,
              text: m.text,
              timestamp: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            }));
            setHistory(parsedMessages);
            localStorage.setItem('retro_shooter_chats_v2', JSON.stringify(parsedMessages));
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to load chat from server database, using local fallback:', e);
      }

      // Local storage fallback
      const saved = localStorage.getItem('retro_shooter_chats_v2');
      if (saved) {
        setHistory(JSON.parse(saved));
      } else {
        // Seed initial messages
        const initial: ChatMessage[] = [
          {
            id: 'init-1',
            sender: 'copilot',
            text: 'G.E.M.I.N.I. Flight Intelligence systems initialized. Comms link secured. How can I assist you on this mission, Captain?',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ];
        setHistory(initial);
        localStorage.setItem('retro_shooter_chats_v2', JSON.stringify(initial));
      }
    };

    loadHistory();
  }, []);

  // Sync incoming tactical auto-comms from the GameEngine
  useEffect(() => {
    if (incomingComm) {
      // Auto-comms from engine are saved to database (skipDBSave = false)
      appendMessage(incomingComm.sender, incomingComm.text, false);
    }
  }, [incomingComm]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, isTyping]);

  const appendMessage = (sender: 'player' | 'copilot', text: string, skipDBSave = false) => {
    const newMsg: ChatMessage = {
      id: Math.random().toString(36).substr(2, 9),
      sender,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };

    setHistory(prev => {
      const updated = [...prev, newMsg].slice(-40); // Keep last 40 lines
      localStorage.setItem('retro_shooter_chats_v2', JSON.stringify(updated));
      return updated;
    });

    if (!skipDBSave) {
      // Persist to backend database in background
      fetch('/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: EMAIL, sender, text })
      }).catch(err => console.warn('Failed to persist chat message to database:', err));
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const query = inputText.trim();
    setInputText('');
    
    // Append player message locally; database save is handled server-side in /api/copilot
    appendMessage('player', query, true);
    setIsTyping(true);

    try {
      // Call our secure full-stack backend Gemini proxy with profile email
      const response = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          stats,
          email: EMAIL
        })
      });

      const data = await response.json();
      setIsTyping(false);
      // Append copilot reply locally; database save is handled server-side in /api/copilot
      appendMessage('copilot', data.reply, true);
    } catch (err) {
      console.error('Error contacting Gemini Copilot:', err);
      setIsTyping(false);
      // Fallback local clever responses if offline
      setTimeout(() => {
        const fallbacks = [
          "Static in the com-link, Captain! Adjust ship trajectory and let's keep shooting! 🚀",
          "Shield capacitor fluctuating, can't parse text. Focus on the oncoming asteroid wave! 🛡️",
          "Affirmative Captain! Double-check engine subgrids and maintain high-speed evasive rolls!",
          "Threat detection sensors spiking! Recommend direct heavy laser sweeps! 💥"
        ];
        const randomFallback = fallbacks[Math.floor(Math.random() * fallbacks.length)];
        appendMessage('copilot', randomFallback, false); // save fallback to database
      }, 600);
    }
  };

  const clearHistory = async () => {
    if (window.confirm("Acknowledge: Wipe all com-link archives?")) {
      const reset: ChatMessage[] = [
        {
          id: 'init-reset',
          sender: 'copilot',
          text: 'Comms link re-established. Archive cleared. Flight logs primed.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ];
      setHistory(reset);
      localStorage.setItem('retro_shooter_chats_v2', JSON.stringify(reset));

      try {
        await fetch('/api/chat/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: EMAIL })
        });
      } catch (err) {
        console.warn('Failed to clear database logs:', err);
      }
    }
  };

  return (
    <div className="bg-slate-950/90 border border-cyan-500/30 rounded-lg p-4 shadow-[0_0_15px_rgba(6,182,212,0.1)] text-cyan-400 font-mono flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
          <h2 className="text-sm font-bold tracking-wider text-cyan-300">COPILOT COMMS</h2>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
            <button
              onClick={clearHistory}
              className="p-1 hover:bg-cyan-950 hover:text-red-400 rounded transition-all text-cyan-600"
              title="Clear Log History"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          {onMinimize && (
            <button
              onClick={onMinimize}
              className="px-2 py-0.5 bg-cyan-950/60 border border-cyan-500/30 hover:border-cyan-400 text-cyan-300 hover:bg-cyan-900 rounded text-[9px] font-bold tracking-wider uppercase transition-all cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Messages Terminal Scroll */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-3 p-2 bg-slate-950/40 rounded border border-cyan-500/5 min-h-[160px] max-h-[180px] scrollbar-thin scrollbar-thumb-cyan-900 text-xs"
      >
        {history.map((msg) => {
          const isPlayer = msg.sender === 'player';
          return (
            <div key={msg.id} className={`flex flex-col ${isPlayer ? 'items-end' : 'items-start'}`}>
              <div className="flex items-center gap-1.5 text-[9px] text-cyan-500/50 mb-0.5">
                <span className="font-bold uppercase tracking-wider">
                  {isPlayer ? 'Captain (You)' : 'AI Copilot'}
                </span>
                <span>•</span>
                <span>{msg.timestamp}</span>
              </div>
              <div
                className={`max-w-[85%] px-3 py-1.5 rounded-md leading-relaxed border ${
                  isPlayer
                    ? 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200 rounded-tr-none'
                    : 'bg-slate-900/40 border-cyan-500/10 text-cyan-300 rounded-tl-none shadow-[0_0_8px_rgba(6,182,212,0.02)]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-start flex-col">
            <span className="text-[9px] text-cyan-500/50">AI Copilot is responding...</span>
            <div className="flex gap-1 mt-1 bg-slate-900/40 px-3 py-1.5 rounded-md border border-cyan-500/10">
              <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
            </div>
          </div>
        )}
      </div>

      {/* Input box */}
      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Transmit command or request help..."
          className="flex-1 bg-slate-950 border border-cyan-500/30 rounded px-3 py-2 text-xs text-cyan-200 outline-none placeholder:text-cyan-800 focus:border-cyan-400 focus:shadow-[0_0_10px_rgba(6,182,212,0.15)]"
        />
        <button
          type="submit"
          className="bg-cyan-950 border border-cyan-400/30 hover:bg-cyan-900 text-cyan-300 p-2 rounded transition-all active:scale-95"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
