import React, { useState, useEffect, useRef } from 'react';
import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { usePlayer } from '../context/PlayerContext.jsx';

export default function OnlineChat({ currentSceneId }) {
  const { player, user } = usePlayer();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const q = query(
      collection(db, 'chat'),
      orderBy('timestamp', 'asc'),
      limit(50)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = [];
      snapshot.forEach((docSnap) => {
        msgs.push({ id: docSnap.id, ...docSnap.data() });
      });
      setMessages(msgs);

      if (!isOpen && msgs.length > 0) {
        setUnreadCount((prev) => prev + 1);
      }
    });

    return unsub;
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !user || !player) return;

    const text = inputText.trim();
    setInputText('');

    try {
      await addDoc(collection(db, 'chat'), {
        uid: user.uid,
        username: player.username || 'Anónimo',
        level: player.level || 1,
        message: text,
        scene: currentSceneId,
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      console.error('Error enviando mensaje de chat:', err);
    }
  };

  return (
    <>
      {/* Botón flotante para abrir chat */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-4 right-4 z-40 bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-800 hover:border-red-900/60 text-white px-3 py-2 rounded-sm backdrop-blur-md shadow-2xl flex items-center gap-2 cursor-pointer transition-all"
      >
        <span className="text-xs">💬</span>
        <span className="font-mono text-xs font-bold tracking-wider uppercase text-zinc-300">
          Chat Once
        </span>
        {unreadCount > 0 && !isOpen && (
          <span className="bg-red-600 text-white font-mono text-[9px] font-bold px-1.5 py-0.2 rounded-full animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Drawer de Chat */}
      {isOpen && (
        <div className="fixed bottom-16 right-4 z-40 w-80 sm:w-96 bg-zinc-950/95 border border-zinc-800 rounded-md backdrop-blur-xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex flex-col h-96 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-zinc-900/60 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
              <span className="font-mono text-xs font-bold tracking-wider text-red-500 uppercase">
                Frecuencia 03:00 AM
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-zinc-500 hover:text-white font-mono text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 font-mono text-xs">
            {messages.length === 0 ? (
              <p className="text-zinc-600 text-center text-[11px] my-auto">
                Silencio en la frecuencia de radio... Sé el primero en hablar.
              </p>
            ) : (
              messages.map((m) => {
                const isMe = m.uid === user?.uid;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isMe ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isMe ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        @{m.username}
                      </span>
                      <span className="text-[9px] text-zinc-600">
                        LVL {m.level || 1}
                      </span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-sm max-w-[85%] break-words leading-relaxed ${
                        isMe
                          ? 'bg-emerald-950/40 border border-emerald-800/50 text-zinc-200'
                          : 'bg-zinc-900/80 border border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input form */}
          <form
            onSubmit={handleSendMessage}
            className="p-2.5 bg-zinc-900/60 border-t border-zinc-800/80 flex gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Escribir mensaje..."
              maxLength={120}
              className="flex-1 bg-zinc-950 border border-zinc-800 text-white font-mono text-xs px-2.5 py-1.5 rounded-sm focus:outline-none focus:border-red-800 placeholder:text-zinc-600"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="bg-red-950 hover:bg-red-900 disabled:opacity-30 border border-red-800 text-white font-mono text-xs px-3 py-1.5 rounded-sm transition-colors cursor-pointer"
            >
              ➤
            </button>
          </form>
        </div>
      )}
    </>
  );
}
