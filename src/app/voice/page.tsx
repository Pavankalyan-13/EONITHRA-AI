"use client";

import { useEffect, useRef, useState, FormEvent } from "react";

// ==================== TYPES ====================

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Chat = {
  id: string;
  clientId: string;
  title: string;
  messages: Message[];
  updatedAt?: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

// ==================== CONSTANTS ====================

const VOICE_PREFIX = "voice-";

const welcomeMessage: Message = {
  role: "assistant",
  content:
    "Hello! Welcome to EONITHRA AI Voice Assistant. Speak to me or type your question.",
};

// ==================== MAIN COMPONENT ====================

export default function VoiceAssistant() {
  // Authentication
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  // Conversation
  const [messages, setMessages] = useState<Message[]>([
    welcomeMessage,
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Voice controls
  const [listening, setListening] = useState(false);
  const [language, setLanguage] = useState("en-IN");
  const [speakResponses, setSpeakResponses] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);

  // Voice conversation history
  const [voiceHistory, setVoiceHistory] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(
    null
  );

  // Interface
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Browser reference
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // ==================== LOAD VOICE HISTORY ====================

  async function loadVoiceHistory() {
    const response = await fetch("/api/chats", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load voice history.");
    }

    // Only load conversations created by Voice Assistant
    const chats: Chat[] = (Array.isArray(data.chats) ? data.chats : [])
      .filter(
        (chat: Chat) =>
          typeof chat.clientId === "string" &&
          chat.clientId.startsWith(VOICE_PREFIX)
      );

    setVoiceHistory(chats);

    setAuthenticated(true);

    if (chats.length > 0) {
      setCurrentChatId(chats[0].clientId);
      setMessages(chats[0].messages || [welcomeMessage]);
    } else {
      setCurrentChatId(null);
      setMessages([welcomeMessage]);
    }
  }

  // ==================== CHECK SESSION ====================

  useEffect(() => {
    const speechWindow = window as SpeechWindow;

    setSpeechSupported(
      Boolean(
        speechWindow.SpeechRecognition ||
        speechWindow.webkitSpeechRecognition
      )
    );

    async function checkSession() {
      try {
        await loadVoiceHistory();
      } catch {
        setAuthenticated(false);
      } finally {
        setChecking(false);
      }
    }

    checkSession();

    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  // ==================== SAVE VOICE CHAT ====================

  async function saveVoiceChat(
    clientId: string,
    updatedMessages: Message[]
  ) {
    const response = await fetch("/api/chats", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        clientId,
        messages: updatedMessages,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Unable to save voice conversation."
      );
    }

    const savedChat: Chat = data.chat;

    setVoiceHistory((previous) =>
      [
        savedChat,
        ...previous.filter(
          (chat) => chat.clientId !== clientId
        ),
      ].slice(0, 50)
    );
  }

  // ==================== START MICROPHONE ====================

  function startListening() {
    const speechWindow = window as SpeechWindow;

    const Recognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setError(
        "Speech recognition is unavailable. Please use Chrome or type your message."
      );
      return;
    }

    try {
      setError("");

      const recognition = new Recognition();

      recognition.lang = language;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;

        if (transcript) {
          setInput(transcript);
        }
      };

      recognition.onerror = (event) => {
        setError(`Microphone error: ${event.error}`);
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;

      recognition.start();

      setListening(true);
    } catch {
      setListening(false);

      setError(
        "Unable to start microphone. Check your browser permissions."
      );
    }
  }

  // ==================== STOP MICROPHONE ====================

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  // ==================== SPEAK AI RESPONSE ====================

  function speakText(text: string) {
    if (!("speechSynthesis" in window)) {
      setError("Speech playback is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = language;
    speech.rate = 1;
    speech.pitch = 1;

    speech.onerror = () => {
      setError("Unable to play the speech response.");
    };

    window.speechSynthesis.speak(speech);
  }

  // ==================== STOP SPEAKING ====================

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
  }

  // ==================== SEND MESSAGE TO GEMINI ====================

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const question = input.trim();

    if (!question || loading) return;

    setError("");
    setStatusMessage("");

    // Each voice conversation receives its own ID
    const clientId =
      currentChatId || `${VOICE_PREFIX}${crypto.randomUUID()}`;

    const updatedMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: question,
      },
    ];

    setCurrentChatId(clientId);
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      // First save the user message
      await saveVoiceChat(clientId, updatedMessages);

      // Request Gemini response
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "AI response failed."
        );
      }

      const answer = String(data.reply);

      const finalMessages: Message[] = [
        ...updatedMessages,
        {
          role: "assistant",
          content: answer,
        },
      ];

      setMessages(finalMessages);

      // Save the AI response permanently
      await saveVoiceChat(clientId, finalMessages);

      setStatusMessage("Voice conversation saved successfully.");

      if (speakResponses) {
        speakText(answer);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // ==================== NEW CONVERSATION ====================

  function newConversation() {
    if (loading) return;

    stopSpeaking();
    stopListening();

    setMessages([
      {
        role: "assistant",
        content: "Your new voice conversation is ready. How can I help?",
      },
    ]);

    setCurrentChatId(null);
    setInput("");
    setError("");
    setStatusMessage("");
    setSidebarOpen(false);
  }

  // ==================== OPEN SAVED CONVERSATION ====================

  function openConversation(chat: Chat) {
    if (loading) return;

    stopSpeaking();
    stopListening();

    setCurrentChatId(chat.clientId);
    setMessages(chat.messages || [welcomeMessage]);

    setInput("");
    setError("");
    setStatusMessage("");
    setSidebarOpen(false);
  }

  // ==================== RENAME CONVERSATION ====================

  async function renameConversation(chat: Chat) {
    if (loading) return;

    const newTitle = window.prompt(
      "Enter a new name for this voice conversation:",
      chat.title
    );

    if (newTitle === null) return;

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle) {
      setError("Conversation title cannot be empty.");
      return;
    }

    try {
      const response = await fetch("/api/chats", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId: chat.clientId,
          title: trimmedTitle,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to rename conversation.");
      }

      setVoiceHistory((previous) =>
        previous.map((item) =>
          item.clientId === chat.clientId
            ? {
                ...item,
                title: data.chat?.title || trimmedTitle,
              }
            : item
        )
      );

      setStatusMessage("Conversation renamed successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Rename failed."
      );
    }
  }

  // ==================== DELETE CONVERSATION ====================

  async function deleteConversation(chat: Chat) {
    if (loading) return;

    const confirmed = window.confirm(
      `Permanently delete "${chat.title}"?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch("/api/chats", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId: chat.clientId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete conversation.");
      }

      setVoiceHistory((previous) =>
        previous.filter(
          (item) => item.clientId !== chat.clientId
        )
      );

      if (currentChatId === chat.clientId) {
        newConversation();
      }

      setStatusMessage("Voice conversation deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Delete failed."
      );
    }
  }

  // ==================== SEARCH VOICE HISTORY ====================

  const filteredHistory = voiceHistory.filter((chat) => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return true;

    return (
      chat.title.toLowerCase().includes(query) ||
      chat.messages.some((message) =>
        message.content.toLowerCase().includes(query)
      )
    );
  });

  // ==================== CLEAR CURRENT CONVERSATION ====================

  function clearConversation() {
    newConversation();
  }

  // ==================== LOADING SCREEN ====================

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080b14] text-white">
        <div className="text-center">
          <h1 className="mb-3 text-3xl font-bold text-violet-400">
            EONITHRA AI
          </h1>
          <p className="text-sm text-gray-400">
            Loading Voice Assistant...
          </p>
        </div>
      </main>
    );
  }

  // ==================== LOGIN REQUIRED ====================

  if (!authenticated) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#080b14] p-6 text-white">
        <h1 className="text-3xl font-bold text-violet-400">
          EONITHRA AI
        </h1>

        <p className="mt-4 text-gray-400">
          Please log in before using Voice Assistant.
        </p>

        <a
          href="/"
          className="mt-6 rounded-xl bg-violet-600 px-6 py-3"
        >
          Go to Login
        </a>
      </main>
    );
  }

  // ==================== MAIN VOICE APPLICATION ====================

  return (
    <main className="flex min-h-screen bg-[#080b14] text-white">

      {/* SIDEBAR */}

      <aside
        className={`${
          sidebarOpen ? "flex" : "hidden md:flex"
        } fixed md:static z-20 h-screen w-72 shrink-0 flex-col border-r border-white/10 bg-[#0d1220] p-5`}
      >
        <h1 className="mb-2 text-2xl font-bold text-violet-400">
          EONITHRA AI
        </h1>

        <p className="mb-8 text-xs text-gray-500">
          Intelligent Voice Assistant
        </p>

        <button
          onClick={newConversation}
          disabled={loading}
          className="rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500 disabled:opacity-50"
        >
          + New Voice Chat
        </button>

        <div className="mt-8 flex min-h-0 flex-1 flex-col">

          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-500">
            Voice History
          </p>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search voice chats..."
            className="mb-3 w-full rounded-lg border border-white/10 bg-[#080b14] px-3 py-2 text-xs text-white outline-none placeholder:text-gray-600 focus:border-violet-500"
          />

          <div className="flex-1 space-y-2 overflow-y-auto">

            {voiceHistory.length === 0 && (
              <p className="text-xs text-gray-600">
                No saved voice conversations.
              </p>
            )}

            {voiceHistory.length > 0 && filteredHistory.length === 0 && (
              <p className="text-xs text-gray-500">
                No matching conversations.
              </p>
            )}

            {filteredHistory.map((chat) => (
              <div
                key={chat.clientId}
                className={`rounded-lg border ${
                  currentChatId === chat.clientId
                    ? "border-violet-500/30 bg-violet-600/15"
                    : "border-transparent hover:bg-white/5"
                }`}
              >
                <div className="flex items-center gap-1 p-1">

                  <button
                    onClick={() => openConversation(chat)}
                    disabled={loading}
                    title={chat.title}
                    className="min-w-0 flex-1 truncate px-2 py-2 text-left text-xs text-gray-300 hover:text-white"
                  >
                    🎙️ {chat.title}
                  </button>

                  <button
                    onClick={() => renameConversation(chat)}
                    disabled={loading}
                    title="Rename"
                    className="rounded-md px-2 py-2 text-xs text-gray-500 hover:text-violet-300"
                  >
                    ✏️
                  </button>

                  <button
                    onClick={() => deleteConversation(chat)}
                    disabled={loading}
                    title="Delete"
                    className="rounded-md px-2 py-2 text-xs text-gray-500 hover:text-red-400"
                  >
                    🗑️
                  </button>

                </div>
              </div>
            ))}

          </div>
        </div>

        <a
          href="/"
          className="mt-4 rounded-xl border border-white/10 p-3 text-center text-sm text-gray-300 hover:bg-white/5"
        >
          ← Back to AI Chat
        </a>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm font-semibold">EONITHRA AI</p>
          <p className="mt-1 text-xs text-gray-500">
            Powered by Google Gemini
          </p>
        </div>

      </aside>

      {/* MAIN CONTENT */}

      <section className="flex min-w-0 flex-1 flex-col">

        {/* HEADER */}

        <header className="flex h-16 items-center justify-between border-b border-white/10 px-4 md:px-8">

          <div className="flex items-center gap-3">

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-lg border border-white/10 px-3 py-2 md:hidden"
              aria-label="Toggle sidebar"
            >
              ☰
            </button>

            <div>
              <h2 className="text-sm font-semibold">
                Voice Assistant
              </h2>

              <p className="text-xs text-emerald-400">
                ● AI Online
              </p>
            </div>

          </div>

          <div className="flex items-center gap-2">

            <button
              onClick={clearConversation}
              disabled={loading}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-50"
            >
              Clear
            </button>

            <a
              href="/"
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/10"
            >
              Chat
            </a>

          </div>

        </header>

        {/* VOICE WORKSPACE */}

        <div className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">

          {/* TITLE */}

          <div className="mb-8 text-center">

            <div className="mb-4 text-6xl">
              🎙️
            </div>

            <h2 className="text-3xl font-bold md:text-4xl">
              Talk with EONITHRA AI
            </h2>

            <p className="mt-3 text-sm text-gray-400">
              Speak naturally. Ask questions. Hear intelligent responses.
            </p>

          </div>

          {/* VOICE CONTROLS */}

          <section className="rounded-3xl border border-white/10 bg-[#111827] p-6 shadow-2xl md:p-8">

            {/* LANGUAGE */}

            <div className="mb-8">

              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Recognition Language
              </label>

              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={listening || loading}
                className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 text-white outline-none"
              >
                <option value="en-IN">English (India)</option>
                <option value="te-IN">Telugu</option>
                <option value="hi-IN">Hindi</option>
                <option value="en-US">English (US)</option>
              </select>

            </div>

            {/* MICROPHONE */}

            <div className="flex flex-col items-center py-8">

              <div
                className={`mb-6 flex h-32 w-32 items-center justify-center rounded-full border-4 ${
                  listening
                    ? "animate-pulse border-emerald-400 bg-emerald-500/20"
                    : "border-violet-500/40 bg-violet-600/10"
                }`}
              >
                <span className="text-6xl">
                  {listening ? "🔴" : "🎙️"}
                </span>
              </div>

              <p className="mb-6 text-sm text-gray-400">
                {listening
                  ? "Listening... Speak now"
                  : "Microphone ready"}
              </p>

              {!listening ? (
                <button
                  onClick={startListening}
                  disabled={!speechSupported || loading}
                  className="rounded-xl bg-violet-600 px-8 py-4 font-semibold hover:bg-violet-500 disabled:opacity-40"
                >
                  🎤 Start Speaking
                </button>
              ) : (
                <button
                  onClick={stopListening}
                  className="rounded-xl bg-red-600 px-8 py-4 font-semibold hover:bg-red-500"
                >
                  Stop Recording
                </button>
              )}

              {!speechSupported && (
                <p className="mt-4 text-center text-xs text-yellow-400">
                  Speech recognition is unavailable in this browser. Use Chrome or type your message.
                </p>
              )}

            </div>

            {/* MESSAGE INPUT */}

            <div className="mb-5">

              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Your Message
              </label>

              <form onSubmit={sendMessage} className="space-y-3">

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Your recognized speech will appear here. You can also type..."
                  rows={3}
                  maxLength={10000}
                  disabled={loading}
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 text-sm text-white outline-none focus:border-violet-500"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="w-full rounded-xl bg-violet-600 py-4 font-semibold hover:bg-violet-500 disabled:opacity-40"
                >
                  {loading
                    ? "EONITHRA AI is thinking..."
                    : "Send to EONITHRA AI ↑"}
                </button>

              </form>

            </div>

            {/* RESPONSE SETTINGS */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">

              <label className="flex items-center gap-3 text-sm text-gray-300">

                <input
                  type="checkbox"
                  checked={speakResponses}
                  onChange={(e) => setSpeakResponses(e.target.checked)}
                  className="h-4 w-4 accent-violet-600"
                />

                Speak AI responses

              </label>

              <button
                onClick={stopSpeaking}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs text-gray-300 hover:bg-white/10"
              >
                🔇 Stop Speaking
              </button>

            </div>

            {error && (
              <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                {error}
              </div>
            )}

            {statusMessage && (
              <p className="mt-4 text-center text-xs text-emerald-400">
                {statusMessage}
              </p>
            )}

          </section>

          {/* CONVERSATION */}

          <section className="mt-8 rounded-3xl border border-white/10 bg-[#111827] p-6">

            <div className="mb-6 flex items-center justify-between">

              <h3 className="font-semibold">
                Voice Conversation
              </h3>

              <span className="text-xs text-emerald-400">
                {currentChatId ? "Saved Conversation" : "New Conversation"}
              </span>

            </div>

            <div className="max-h-[500px] space-y-5 overflow-y-auto">

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >

                  <div
                    className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-5 py-4 text-sm leading-7 ${
                      message.role === "user"
                        ? "bg-blue-600/20 text-blue-100"
                        : "border border-white/10 bg-[#080b14] text-gray-200"
                    }`}
                  >

                    <p className="mb-2 text-xs font-semibold text-violet-300">
                      {message.role === "user"
                        ? "You"
                        : "EONITHRA AI"}
                    </p>

                    {message.content}

                    {message.role === "assistant" && (
                      <button
                        onClick={() => speakText(message.content)}
                        className="mt-3 block text-xs text-violet-400 hover:text-violet-300"
                      >
                        🔊 Play Response
                      </button>
                    )}

                  </div>

                </div>
              ))}

              {loading && (
                <p className="text-sm text-violet-300">
                  EONITHRA AI is preparing your response...
                </p>
              )}

            </div>

          </section>

          <p className="mt-8 text-center text-xs text-gray-600">
            EONITHRA AI · Voice Conversations · Powered by Google Gemini
          </p>

        </div>

      </section>

    </main>
  );
}