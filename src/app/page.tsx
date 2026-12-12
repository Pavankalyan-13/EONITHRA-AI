"use client";

import { useEffect, useState, FormEvent } from "react";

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

// ==================== CONSTANTS ====================

const welcomeMessage: Message = {
  role: "assistant",
  content:
    "Hello! I'm EONITHRA AI, your intelligent AI assistant. How can I help you today?",
};

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
];

// ==================== MAIN COMPONENT ====================

export default function Home() {
  // Authentication
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Chat
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Chat history
  const [chatHistory, setChatHistory] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // Document AI
  const [documentPanelOpen, setDocumentPanelOpen] = useState(false);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentQuestion, setDocumentQuestion] = useState("");
  const [documentAnswer, setDocumentAnswer] = useState("");
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");

  // ==================== LOAD CHATS ====================

  async function loadChats() {
    const response = await fetch("/api/chats", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load chats.");
    }

    const chats: Chat[] = Array.isArray(data.chats) ? data.chats : [];

    setChatHistory(chats);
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
    async function checkSession() {
      try {
        await loadChats();
      } catch {
        setAuthenticated(false);
      } finally {
        setAuthChecked(true);
      }
    }

    checkSession();
  }, []);

  // ==================== LOGIN AND REGISTRATION ====================

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setAuthLoading(true);
    setAuthError("");

    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          authMode === "register"
            ? { name, email, password }
            : { email, password }
        ),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Authentication failed.");
      }

      await loadChats();

      setPassword("");
      setAuthError("");
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  // ==================== SAVE CHAT ====================

  async function saveChat(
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
      throw new Error(data.message || "Chat saving failed.");
    }

    const savedChat: Chat = data.chat;

    setChatHistory((previous) =>
      [
        savedChat,
        ...previous.filter((chat) => chat.clientId !== clientId),
      ].slice(0, 50)
    );
  }

  // ==================== SEND MESSAGE TO GEMINI ====================

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const text = input.trim();

    if (!text || loading) return;

    const clientId = currentChatId || crypto.randomUUID();

    const updatedMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: text,
      },
    ];

    setCurrentChatId(clientId);
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);
    setStatusMessage("");

    try {
      await saveChat(clientId, updatedMessages);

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
        throw new Error(data.message || "AI response failed.");
      }

      const finalMessages: Message[] = [
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
        },
      ];

      setMessages(finalMessages);

      await saveChat(clientId, finalMessages);

      setStatusMessage("Chat saved successfully.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // ==================== NEW CHAT ====================

  function newChat() {
    if (loading) return;

    setMessages([welcomeMessage]);
    setCurrentChatId(null);
    setInput("");
    setSidebarOpen(false);
    setStatusMessage("");
    setDocumentPanelOpen(false);
  }

  // ==================== OPEN CHAT ====================

  function openChat(chat: Chat) {
    if (loading) return;

    setCurrentChatId(chat.clientId);
    setMessages(chat.messages || [welcomeMessage]);
    setSidebarOpen(false);
    setStatusMessage("");
    setDocumentPanelOpen(false);
  }

  // ==================== RENAME CHAT ====================

  async function renameChat(chat: Chat) {
    if (loading) return;

    const newTitle = window.prompt(
      "Enter a new name for this conversation:",
      chat.title
    );

    if (newTitle === null) return;

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle) {
      setStatusMessage("Chat title cannot be empty.");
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
        throw new Error(data.message || "Unable to rename chat.");
      }

      setChatHistory((previous) =>
        previous.map((item) =>
          item.clientId === chat.clientId
            ? { ...item, title: data.chat?.title || trimmedTitle }
            : item
        )
      );

      setStatusMessage("Chat renamed successfully.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Rename failed."
      );
    }
  }

  // ==================== DELETE CHAT ====================

  async function deleteChat(chat: Chat) {
    if (loading) return;

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${chat.title}"?`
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
        throw new Error(data.message || "Unable to delete chat.");
      }

      setChatHistory((previous) =>
        previous.filter((item) => item.clientId !== chat.clientId)
      );

      if (currentChatId === chat.clientId) {
        setCurrentChatId(null);
        setMessages([welcomeMessage]);
        setInput("");
      }

      setStatusMessage("Conversation deleted successfully.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Delete failed."
      );
    }
  }

  // ==================== SEARCH CHATS ====================

  const filteredChats = chatHistory.filter((chat) => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return true;

    return (
      chat.title.toLowerCase().includes(query) ||
      chat.messages.some((message) =>
        message.content.toLowerCase().includes(query)
      )
    );
  });

  // ==================== DOCUMENT AI ====================

  async function analyzeDocument(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!documentFile || documentLoading) {
      setDocumentError("Please select a document first.");
      return;
    }

    if (!ALLOWED_DOCUMENT_TYPES.includes(documentFile.type)) {
      setDocumentError("Supported formats: PDF, TXT, JPG, PNG and WEBP.");
      return;
    }

    if (
      documentFile.size === 0 ||
      documentFile.size > MAX_DOCUMENT_SIZE
    ) {
      setDocumentError("File size must be between 1 byte and 10 MB.");
      return;
    }

    setDocumentLoading(true);
    setDocumentError("");
    setDocumentAnswer("");

    try {
      const formData = new FormData();

      formData.append("file", documentFile);
      formData.append("question", documentQuestion.trim());

      const response = await fetch("/api/documents", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Document analysis failed.");
      }

      setDocumentAnswer(data.answer);
    } catch (error) {
      setDocumentError(
        error instanceof Error
          ? error.message
          : "Unable to analyze document."
      );
    } finally {
      setDocumentLoading(false);
    }
  }

  // ==================== RESET DOCUMENT PANEL ====================

  function resetDocumentPanel() {
    if (documentLoading) return;

    setDocumentFile(null);
    setDocumentQuestion("");
    setDocumentAnswer("");
    setDocumentError("");

    const inputElement = document.getElementById(
      "document-upload"
    ) as HTMLInputElement | null;

    if (inputElement) {
      inputElement.value = "";
    }
  }

  // ==================== LOGOUT ====================

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      setAuthenticated(false);
      setChatHistory([]);
      setCurrentChatId(null);
      setMessages([welcomeMessage]);
      setPassword("");
      setSearchQuery("");
      setStatusMessage("");
      setDocumentPanelOpen(false);
      resetDocumentPanel();
    } catch {
      setStatusMessage("Logout failed. Please try again.");
    }
  }

  // ==================== LOADING SCREEN ====================

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080b14] text-white">
        <div className="text-center">
          <h1 className="mb-3 text-3xl font-bold text-violet-400">
            EONITHRA AI
          </h1>

          <p className="text-sm text-gray-400">
            Loading your intelligent AI workspace...
          </p>
        </div>
      </main>
    );
  }

  // ==================== LOGIN SCREEN ====================

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080b14] px-5 text-white">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111827] p-8 shadow-2xl">

          <h1 className="text-center text-3xl font-bold tracking-wider text-violet-400">
            EONITHRA AI
          </h1>

          <p className="mb-8 mt-2 text-center text-sm text-gray-400">
            Your Intelligent AI Platform
          </p>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-black/30 p-1">

            <button
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className={`rounded-lg py-3 text-sm ${
                authMode === "login"
                  ? "bg-violet-600 text-white"
                  : "text-gray-400"
              }`}
            >
              Login
            </button>

            <button
              onClick={() => {
                setAuthMode("register");
                setAuthError("");
              }}
              className={`rounded-lg py-3 text-sm ${
                authMode === "register"
                  ? "bg-violet-600 text-white"
                  : "text-gray-400"
              }`}
            >
              Register
            </button>

          </div>

          <form onSubmit={handleAuth} className="space-y-4">

            {authMode === "register" && (
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 outline-none focus:border-violet-500"
              />
            )}

            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 outline-none focus:border-violet-500"
            />

            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 outline-none focus:border-violet-500"
            />

            {authError && (
              <p className="text-sm text-red-400">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-xl bg-violet-600 py-4 font-semibold hover:bg-violet-500 disabled:opacity-50"
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "Login to EONITHRA AI"
                  : "Create Account"}
            </button>

          </form>

          <p className="mt-6 text-center text-xs text-gray-500">
            Secure authentication · Powered by EONITHRA AI
          </p>

        </div>
      </main>
    );
  }

  // ==================== MAIN APPLICATION ====================

  return (
    <main className="flex min-h-screen bg-[#080b14] text-white">

      {/* SIDEBAR */}

      <aside
        className={`${
          sidebarOpen ? "flex" : "hidden md:flex"
        } fixed md:static z-20 h-screen w-72 flex-col border-r border-white/10 bg-[#0d1220] p-5`}
      >

        <h1 className="mb-2 text-2xl font-bold tracking-wider text-violet-400">
          EONITHRA AI
        </h1>

        <p className="mb-8 text-xs text-gray-500">
          Your Intelligent AI Platform
        </p>

        <button
          onClick={newChat}
          disabled={loading}
          className="rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500 disabled:opacity-50"
        >
          + New Chat
        </button>

        {/* WORKSPACE */}

        <div className="mt-8">

          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-gray-500">
            Workspace
          </p>

          <div className="space-y-3 text-sm">

            <button
              onClick={() => {
                setDocumentPanelOpen(false);
                setSidebarOpen(false);
              }}
              className="w-full rounded-lg bg-white/5 p-3 text-left text-white hover:bg-white/10"
            >
              💬 AI Assistant
            </button>

            <button
              onClick={() => {
                setDocumentPanelOpen(true);
                setDocumentError("");
                setSidebarOpen(false);
              }}
              className={`w-full rounded-lg p-3 text-left hover:bg-white/5 hover:text-white ${
                documentPanelOpen
                  ? "bg-violet-600/20 text-violet-300"
                  : "text-gray-400"
              }`}
            >
              📁 Document AI
            </button>

            {/* IMAGE GENERATION */}

            <button
              onClick={() => {
                window.location.href = "/images";
              }}
              className="w-full rounded-lg p-3 text-left text-gray-400 hover:bg-white/5 hover:text-white"
            >
              🖼️ Image Generation
            </button>

            {/* VOICE ASSISTANT */}

            <button
              onClick={() => {
                window.location.href = "/voice";
              }}
              className="w-full rounded-lg p-3 text-left text-gray-400 hover:bg-white/5 hover:text-white"
            >
              🎙️ Voice Assistant
            </button>

            {/* VIDEO STUDIO */}

            <button
              onClick={() => {
                window.location.href = "/video";
              }}
              className="w-full rounded-lg p-3 text-left text-gray-400 hover:bg-white/5 hover:text-white"
            >
              🎬 Video Studio
            </button>

          </div>
        </div>

        {/* RECENT CHATS */}

        <div className="mt-8 flex min-h-0 flex-1 flex-col">

          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-500">
            Recent Chats
          </p>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search chat history"
            className="mb-3 w-full rounded-lg border border-white/10 bg-[#080b14] px-3 py-2 text-xs text-white outline-none placeholder:text-gray-600 focus:border-violet-500"
          />

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">

            {chatHistory.length === 0 && (
              <p className="text-xs text-gray-600">
                No conversations yet.
              </p>
            )}

            {chatHistory.length > 0 && filteredChats.length === 0 && (
              <p className="text-xs text-gray-500">
                No matching conversations found.
              </p>
            )}

            {filteredChats.map((chat) => (
              <div
                key={chat.clientId}
                className={`group rounded-lg border ${
                  currentChatId === chat.clientId
                    ? "border-violet-500/30 bg-violet-600/15"
                    : "border-transparent hover:border-white/10 hover:bg-white/5"
                }`}
              >

                <div className="flex items-center gap-1 p-1">

                  <button
                    onClick={() => openChat(chat)}
                    disabled={loading}
                    title={chat.title}
                    className={`min-w-0 flex-1 truncate rounded-md px-2 py-2 text-left text-xs ${
                      currentChatId === chat.clientId
                        ? "text-violet-300"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    💬 {chat.title}
                  </button>

                  <button
                    onClick={() => renameChat(chat)}
                    disabled={loading}
                    title="Rename conversation"
                    aria-label={`Rename ${chat.title}`}
                    className="rounded-md px-2 py-2 text-xs text-gray-500 hover:bg-white/10 hover:text-violet-300 disabled:opacity-40"
                  >
                    ✏️
                  </button>

                  <button
                    onClick={() => deleteChat(chat)}
                    disabled={loading}
                    title="Delete conversation"
                    aria-label={`Delete ${chat.title}`}
                    className="rounded-md px-2 py-2 text-xs text-gray-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                  >
                    🗑️
                  </button>

                </div>
              </div>
            ))}

          </div>
        </div>

        {/* LOGOUT */}

        <button
          onClick={logout}
          className="mt-4 rounded-xl border border-white/10 p-3 text-sm text-red-400 hover:bg-white/5"
        >
          Sign Out
        </button>

        {/* BRANDING */}

        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">

          <p className="text-sm font-semibold">
            EONITHRA AI
          </p>

          <p className="mt-1 text-xs text-gray-500">
            Powered by Google Gemini
          </p>

        </div>

      </aside>

      {/* MAIN SECTION */}

      <section className="flex min-h-screen min-w-0 flex-1 flex-col">

        {/* HEADER */}

        <header className="flex h-16 items-center justify-between border-b border-white/10 px-4 md:px-8">

          <div className="flex items-center gap-3">

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle sidebar"
              className="rounded-lg border border-white/10 px-3 py-2 md:hidden"
            >
              ☰
            </button>

            <div>

              <h2 className="text-sm font-semibold">
                {documentPanelOpen ? "Document AI" : "AI Assistant"}
              </h2>

              <p className="text-xs text-emerald-400">
                ● AI Online
              </p>

            </div>

          </div>

          <div className="flex items-center gap-2">

            <button
              onClick={() => {
                setDocumentPanelOpen(!documentPanelOpen);
                setDocumentError("");
              }}
              className={`rounded-lg border px-3 py-2 text-xs ${
                documentPanelOpen
                  ? "border-violet-500 bg-violet-600/20 text-violet-300"
                  : "border-white/10 text-gray-300 hover:bg-white/10"
              }`}
            >
              📄 Document AI
            </button>

            <button
              onClick={newChat}
              disabled={loading}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-50"
            >
              + New Chat
            </button>

          </div>

        </header>

        {/* DOCUMENT AI PANEL */}

        {documentPanelOpen && (
          <div className="border-b border-white/10 bg-[#0d1220] p-5">

            <div className="mx-auto max-w-3xl">

              <div className="mb-5 flex items-center justify-between">

                <div>

                  <h3 className="text-lg font-semibold text-violet-300">
                    📄 EONITHRA Document AI
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Upload documents and ask Gemini questions about their contents.
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() => setDocumentPanelOpen(false)}
                  className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10"
                  aria-label="Close document panel"
                >
                  ✕
                </button>

              </div>

              <form
                onSubmit={analyzeDocument}
                className="space-y-4"
              >

                <div className="rounded-xl border border-dashed border-violet-500/40 bg-[#080b14] p-5">

                  <label
                    htmlFor="document-upload"
                    className="block cursor-pointer text-center"
                  >

                    <div className="mb-3 text-4xl">
                      📁
                    </div>

                    <p className="font-semibold text-gray-200">
                      Upload your document
                    </p>

                    <p className="mt-2 text-xs text-gray-500">
                      PDF, TXT, JPG, PNG or WEBP
                    </p>

                    <p className="mt-1 text-xs text-gray-600">
                      Maximum file size: 10 MB
                    </p>

                  </label>

                  <input
                    id="document-upload"
                    type="file"
                    accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/jpeg,image/png,image/webp"
                    disabled={documentLoading}
                    onChange={(e) => {
                      setDocumentFile(e.target.files?.[0] || null);
                      setDocumentAnswer("");
                      setDocumentError("");
                    }}
                    className="mt-4 block w-full text-sm text-gray-400 file:mr-4 file:rounded-lg file:border-0 file:bg-violet-600 file:px-4 file:py-2 file:text-white hover:file:bg-violet-500"
                  />

                </div>

                {documentFile && (
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">

                    <div className="min-w-0">

                      <p className="truncate text-sm text-emerald-400">
                        ✓ {documentFile.name}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {(documentFile.size / (1024 * 1024)).toFixed(2)} MB
                      </p>

                    </div>

                    <button
                      type="button"
                      disabled={documentLoading}
                      onClick={resetDocumentPanel}
                      className="ml-3 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      Remove
                    </button>

                  </div>
                )}

                <div>

                  <label className="mb-2 block text-xs font-semibold text-gray-400">
                    What would you like to know?
                  </label>

                  <textarea
                    value={documentQuestion}
                    onChange={(e) => setDocumentQuestion(e.target.value)}
                    placeholder="Example: Summarize this document and explain its five most important points."
                    maxLength={2000}
                    rows={3}
                    disabled={documentLoading}
                    className="w-full resize-y rounded-xl border border-white/10 bg-[#080b14] p-4 text-sm text-white outline-none placeholder:text-gray-600 focus:border-violet-500"
                  />

                  <p className="mt-1 text-right text-xs text-gray-600">
                    {documentQuestion.length}/2000
                  </p>

                </div>

                <button
                  type="submit"
                  disabled={!documentFile || documentLoading}
                  className="w-full rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {documentLoading
                    ? "Analyzing your document..."
                    : "✨ Analyze Document"}
                </button>

              </form>

              {documentError && (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
                  <p className="text-sm text-red-400">
                    {documentError}
                  </p>
                </div>
              )}

              {documentAnswer && (
                <div className="mt-5 rounded-xl border border-violet-500/20 bg-[#080b14] p-5">

                  <div className="mb-4 flex items-center justify-between">

                    <h4 className="font-semibold text-violet-300">
                      ✨ EONITHRA AI Analysis
                    </h4>

                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                      ✓ Completed
                    </span>

                  </div>

                  <div className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-7 text-gray-300">
                    {documentAnswer}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          .writeText(documentAnswer)
                          .then(() => setDocumentError(""))
                          .catch(() =>
                            setDocumentError("Unable to copy analysis.")
                          );
                      }}
                      className="rounded-lg border border-white/10 px-4 py-2 text-xs text-gray-300 hover:bg-white/10"
                    >
                      📋 Copy Analysis
                    </button>

                    <button
                      type="button"
                      onClick={resetDocumentPanel}
                      disabled={documentLoading}
                      className="rounded-lg border border-white/10 px-4 py-2 text-xs text-gray-300 hover:bg-white/10"
                    >
                      Analyze Another Document
                    </button>

                  </div>

                </div>
              )}

              <p className="mt-4 text-center text-xs text-gray-600">
                Uploaded documents are sent to Gemini for processing and are not permanently stored by this interface.
              </p>

            </div>

          </div>
        )}

        {/* CHAT MESSAGES */}

        <div className="flex flex-1 justify-center overflow-y-auto px-4 py-8">

          <div className="w-full max-w-3xl">

            {messages.map((message, index) => (
              <div
                key={index}
                className={`mb-7 flex gap-3 ${
                  message.role === "user"
                    ? "flex-row-reverse"
                    : "flex-row"
                }`}
              >

                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    message.role === "user"
                      ? "bg-blue-600"
                      : "bg-violet-600"
                  }`}
                >
                  {message.role === "user" ? "U" : "E"}
                </div>

                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-5 py-4 text-sm leading-7 ${
                    message.role === "user"
                      ? "bg-blue-600/20 text-blue-100"
                      : "border border-white/10 bg-[#111827] text-gray-200"
                  }`}
                >
                  {message.content}
                </div>

              </div>
            ))}

            {loading && (
              <div className="mb-7 flex gap-3">

                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600">
                  E
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#111827] px-5 py-4 text-sm text-violet-300">
                  EONITHRA AI is thinking...
                </div>

              </div>
            )}

          </div>

        </div>

        {/* CHAT INPUT */}

        <div className="w-full px-4 pb-6">

          <div className="mx-auto max-w-3xl">

            <form
              onSubmit={sendMessage}
              className="flex items-end gap-3 rounded-2xl border border-white/10 bg-[#111827] p-3 shadow-2xl"
            >

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask EONITHRA AI anything..."
                rows={2}
                disabled={loading}
                className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-gray-500"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="mb-1 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500 disabled:opacity-40"
              >
                {loading ? "..." : "Send ↑"}
              </button>

            </form>

            {statusMessage && (
              <p className="mt-2 text-center text-xs text-gray-400">
                {statusMessage}
              </p>
            )}

            <p className="mt-3 text-center text-xs text-gray-600">
              EONITHRA AI · Intelligent AI Platform
            </p>

          </div>

        </div>

      </section>
    </main>
  );
}