"use client";

import { useState, FormEvent } from "react";

export default function ImageStudio() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generateImage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!prompt.trim() || loading) return;

    setLoading(true);
    setError("");
    setImage("");

    try {
      const response = await fetch("/api/images", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Image generation failed."
        );
      }

      setImage(data.image);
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

  return (
    <main className="min-h-screen bg-[#080b14] px-5 py-8 text-white">

      <div className="mx-auto max-w-5xl">

        <header className="mb-10 flex items-center justify-between">

          <div>
            <h1 className="text-3xl font-bold text-violet-400">
              EONITHRA AI
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              AI Image Studio
            </p>
          </div>

          <button
            onClick={() => {
              window.location.href = "/";
            }}
            className="rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/10"
          >
            ← Back to Chat
          </button>

        </header>

        <section className="rounded-3xl border border-white/10 bg-[#111827] p-6 shadow-2xl md:p-10">

          <div className="mb-8 text-center">

            <div className="mb-4 text-5xl">
              🎨
            </div>

            <h2 className="text-3xl font-bold">
              Create Amazing Images
            </h2>

            <p className="mt-3 text-sm text-gray-400">
              Describe your imagination. Let EONITHRA AI create it.
            </p>

          </div>

          <form onSubmit={generateImage} className="space-y-5">

            <div>

              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Describe your image
              </label>

              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Example: A futuristic neon city at night, flying cars, cinematic lighting, ultra-detailed digital art..."
                maxLength={2000}
                rows={5}
                disabled={loading}
                className="w-full resize-y rounded-2xl border border-white/10 bg-[#080b14] p-5 text-sm leading-7 text-white outline-none placeholder:text-gray-600 focus:border-violet-500"
              />

              <p className="mt-2 text-right text-xs text-gray-500">
                {prompt.length}/2000
              </p>

            </div>

            <div>

              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Image Aspect Ratio
              </label>

              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                disabled={loading}
                className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 text-sm text-white outline-none focus:border-violet-500"
              >
                <option value="1:1">Square (1:1)</option>
                <option value="16:9">Landscape (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
                <option value="3:2">Landscape (3:2)</option>
                <option value="2:3">Portrait (2:3)</option>
                <option value="4:3">Classic (4:3)</option>
                <option value="3:4">Portrait (3:4)</option>
              </select>

            </div>

            <button
              type="submit"
              disabled={!prompt.trim() || loading}
              className="w-full rounded-xl bg-violet-600 py-4 font-semibold transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading
                ? "Creating Your Image..."
                : "✨ Generate Image"}
            </button>

          </form>

          {loading && (
            <div className="mt-8 rounded-2xl border border-violet-500/20 bg-violet-500/5 p-8 text-center">

              <div className="mb-4 animate-pulse text-4xl">
                🎨
              </div>

              <p className="text-violet-300">
                EONITHRA AI is creating your image...
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Image generation may take some time.
              </p>

            </div>
          )}

          {error && (
            <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
              {error}
            </div>
          )}

          {image && (
            <div className="mt-10">

              <div className="mb-4 flex items-center justify-between">

                <h3 className="text-xl font-semibold text-violet-300">
                  Generated Image
                </h3>

                <span className="text-xs text-emerald-400">
                  ✓ Completed
                </span>

              </div>

              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080b14] p-3">

                <img
                  src={image}
                  alt="Generated by EONITHRA AI"
                  className="mx-auto h-auto max-h-[650px] w-full rounded-xl object-contain"
                />

              </div>

              <a
                href={image}
                download="eonithra-ai-generated.png"
                className="mt-5 block rounded-xl bg-emerald-600 py-4 text-center font-semibold hover:bg-emerald-500"
              >
                ⬇ Download Image
              </a>

              <button
                onClick={() => {
                  setImage("");
                  setError("");
                }}
                className="mt-3 w-full rounded-xl border border-white/10 py-3 text-sm text-gray-300 hover:bg-white/10"
              >
                Generate Another Image
              </button>

            </div>
          )}

        </section>

        <p className="mt-6 text-center text-xs text-gray-600">
          EONITHRA AI · Powered by Google Gemini
        </p>

      </div>

    </main>
  );
}