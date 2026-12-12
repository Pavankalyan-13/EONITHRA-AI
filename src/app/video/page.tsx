"use client";

import { useEffect, useRef, useState } from "react";

type Scene = {
  id: string;
  title: string;
  caption: string;
  imageUrl: string | null;
  duration: number;
};

const initialScene: Scene = {
  id: "scene-1",
  title: "Welcome to EONITHRA AI",
  caption: "Turn your imagination into a video.",
  imageUrl: null,
  duration: 4,
};

export default function VideoStudio() {
  const [videoTitle, setVideoTitle] = useState("My EONITHRA Video");
  const [scenes, setScenes] = useState<Scene[]>([initialScene]);
  const [videoUrl, setVideoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Clean up generated video URL
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Update a scene
  function updateScene(
    id: string,
    updates: Partial<Scene>
  ) {
    setScenes((previous) =>
      previous.map((scene) =>
        scene.id === id ? { ...scene, ...updates } : scene
      )
    );
  }

  // Add a blank scene
  function addScene() {
    setScenes((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        title: "New Scene",
        caption: "Add your description here.",
        imageUrl: null,
        duration: 4,
      },
    ]);

    setVideoUrl("");
  }

  // Upload images as scenes
  function uploadImages(files: FileList | null) {
    if (!files) return;

    const validFiles = Array.from(files).filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    );

    if (validFiles.length === 0) {
      setError("Please select JPG, PNG or WEBP images.");
      return;
    }

    if (validFiles.length > 20) {
      setError("You can upload a maximum of 20 images at once.");
      return;
    }

    const newScenes: Scene[] = validFiles.map((file) => ({
      id: crypto.randomUUID(),
      title: file.name.replace(/\.[^/.]+$/, ""),
      caption: "Created with EONITHRA AI Video Studio.",
      imageUrl: URL.createObjectURL(file),
      duration: 4,
    }));

    setScenes((previous) => [...previous, ...newScenes]);
    setVideoUrl("");
    setError("");
  }

  // Remove a scene
  function removeScene(id: string) {
    setScenes((previous) => {
      const selected = previous.find((scene) => scene.id === id);

      if (selected?.imageUrl) {
        URL.revokeObjectURL(selected.imageUrl);
      }

      return previous.filter((scene) => scene.id !== id);
    });

    setVideoUrl("");
  }

  // Load uploaded images
  async function loadImages(): Promise<(HTMLImageElement | null)[]> {
    return Promise.all(
      scenes.map(
        (scene) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            if (!scene.imageUrl) {
              resolve(null);
              return;
            }

            const img = new Image();

            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = scene.imageUrl;
          })
      )
    );
  }

  // Draw image using cover sizing
  function drawCover(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    zoom: number
  ) {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    const scale = Math.max(
      width / img.width,
      height / img.height
    ) * zoom;

    const drawWidth = img.width * scale;
    const drawHeight = img.height * scale;

    ctx.drawImage(
      img,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );
  }

  // Draw each video frame
  function drawFrame(
    ctx: CanvasRenderingContext2D,
    scene: Scene,
    img: HTMLImageElement | null,
    progress: number
  ) {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    // Background
    const gradient = ctx.createLinearGradient(
      0,
      0,
      width,
      height
    );

    gradient.addColorStop(0, "#111827");
    gradient.addColorStop(0.5, "#312e81");
    gradient.addColorStop(1, "#581c87");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Optional image
    if (img) {
      ctx.save();

      drawCover(ctx, img, 1 + progress * 0.05);

      ctx.restore();
    }

    // Dark overlay for readable text
    const overlay = ctx.createLinearGradient(
      0,
      0,
      0,
      height
    );

    overlay.addColorStop(0, "rgba(0,0,0,0.15)");
    overlay.addColorStop(0.45, "rgba(0,0,0,0.35)");
    overlay.addColorStop(1, "rgba(0,0,0,0.85)");

    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);

    // Brand
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = "bold 30px Arial";
    ctx.fillStyle = "#c4b5fd";

    ctx.fillText("EONITHRA AI", width / 2, height * 0.27);

    // Title
    ctx.font = "bold 64px Arial";
    ctx.fillStyle = "#ffffff";

    ctx.shadowColor = "#000000";
    ctx.shadowBlur = 12;

    ctx.fillText(
      scene.title.slice(0, 55),
      width / 2,
      height * 0.48,
      width * 0.85
    );

    // Caption
    ctx.font = "28px Arial";
    ctx.fillStyle = "#e5e7eb";
    ctx.shadowBlur = 6;

    ctx.fillText(
      scene.caption.slice(0, 100),
      width / 2,
      height * 0.61,
      width * 0.82
    );

    // Progress bar
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(100, height - 45, width - 200, 6);

    ctx.fillStyle = "#a78bfa";
    ctx.fillRect(
      100,
      height - 45,
      (width - 200) * progress,
      6
    );
  }

  // Generate video using browser Canvas and MediaRecorder
  async function generateVideo() {
    if (loading) return;

    if (scenes.length === 0) {
      setError("Please add at least one scene.");
      return;
    }

    const canvas = canvasRef.current;

    if (!canvas) {
      setError("Video canvas is unavailable.");
      return;
    }

    if (
      !canvas.captureStream ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Video recording is not supported in this browser. Try Chrome."
      );
      return;
    }

    setLoading(true);
    setError("");
    setStatus("Preparing your video...");
    setVideoUrl("");

    let animationId = 0;
    let stream: MediaStream | null = null;

    try {
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Unable to initialize video canvas.");
      }

      const images = await loadImages();

      canvas.width = 1280;
      canvas.height = 720;

      const mimeType = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));

      stream = canvas.captureStream(30);

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      const durations = scenes.map((scene) =>
        Math.max(2, Math.min(10, scene.duration)) * 1000
      );

      const totalDuration = durations.reduce(
        (total, duration) => total + duration,
        0
      );

      let startTime = 0;

      const render = (now: number) => {
        if (!startTime) startTime = now;

        const elapsed = Math.min(
          now - startTime,
          totalDuration
        );

        let accumulated = 0;
        let currentIndex = 0;

        for (let i = 0; i < durations.length; i++) {
          if (elapsed < accumulated + durations[i]) {
            currentIndex = i;
            break;
          }

          accumulated += durations[i];
        }

        const scene = scenes[currentIndex];

        const sceneProgress = Math.min(
          1,
          (elapsed - accumulated) / durations[currentIndex]
        );

        drawFrame(
          ctx,
          scene,
          images[currentIndex],
          sceneProgress
        );

        const percent = Math.min(
          100,
          Math.floor((elapsed / totalDuration) * 100)
        );

        setStatus(`Creating video... ${percent}%`);

        if (elapsed < totalDuration) {
          animationId = requestAnimationFrame(render);
        } else {
          recorder.stop();
        }
      };

      // Draw first frame before recording
      drawFrame(ctx, scenes[0], images[0], 0);

      await new Promise<void>((resolve, reject) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, {
            type: recorder.mimeType || "video/webm",
          });

          if (blob.size === 0) {
            reject(new Error("Video creation failed."));
            return;
          }

          const url = URL.createObjectURL(blob);

          setVideoUrl(url);
          setStatus("Your video is ready!");
          resolve();
        };

        recorder.onerror = () => {
          reject(new Error("Video recording failed."));
        };

        recorder.start();

        animationId = requestAnimationFrame(render);
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create video."
      );

      setStatus("");
    } finally {
      cancelAnimationFrame(animationId);

      stream?.getTracks().forEach((track) => track.stop());

      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080b14] px-5 py-8 text-white">

      {/* Header */}
      <header className="mx-auto mb-10 flex max-w-6xl items-center justify-between">

        <div>
          <h1 className="text-3xl font-bold text-violet-400">
            EONITHRA AI
          </h1>

          <p className="mt-2 text-sm text-gray-400">
            Video Studio
          </p>
        </div>

        <a
          href="/"
          className="rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/10"
        >
          ← Back to Chat
        </a>

      </header>

      <div className="mx-auto max-w-6xl">

        {/* Title */}
        <div className="mb-10 text-center">

          <div className="mb-4 text-6xl">
            🎬
          </div>

          <h2 className="text-3xl font-bold">
            EONITHRA Video Studio
          </h2>

          <p className="mt-3 text-sm text-gray-400">
            Create animated videos from images, titles and captions.
          </p>

        </div>

        {/* Project title */}
        <section className="mb-8 rounded-3xl border border-white/10 bg-[#111827] p-6">

          <label className="mb-2 block text-sm font-semibold text-gray-300">
            Video Project Name
          </label>

          <input
            type="text"
            value={videoTitle}
            maxLength={80}
            onChange={(e) => setVideoTitle(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#080b14] p-4 text-white outline-none focus:border-violet-500"
          />

        </section>

        {/* Upload */}
        <section className="mb-8 rounded-3xl border border-white/10 bg-[#111827] p-6">

          <h3 className="mb-4 text-lg font-semibold">
            📁 Add Images to Your Video
          </h3>

          <p className="mb-5 text-sm text-gray-400">
            Upload JPG, PNG or WEBP images. Each image becomes a separate video scene.
          </p>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={loading}
            onChange={(e) => uploadImages(e.target.files)}
            className="block w-full text-sm text-gray-400 file:mr-4 file:rounded-lg file:border-0 file:bg-violet-600 file:px-4 file:py-3 file:text-white"
          />

          <button
            onClick={addScene}
            disabled={loading}
            className="mt-5 rounded-xl border border-violet-500/40 px-5 py-3 text-sm text-violet-300 hover:bg-violet-500/10 disabled:opacity-50"
          >
            + Add Text Scene
          </button>

        </section>

        {/* Scenes */}
        <section className="mb-8 rounded-3xl border border-white/10 bg-[#111827] p-6">

          <div className="mb-6 flex items-center justify-between">

            <h3 className="text-lg font-semibold">
              🎞️ Video Scenes
            </h3>

            <span className="text-xs text-violet-300">
              {scenes.length} Scenes
            </span>

          </div>

          <div className="space-y-5">

            {scenes.map((scene, index) => (
              <div
                key={scene.id}
                className="rounded-2xl border border-white/10 bg-[#080b14] p-5"
              >

                <div className="mb-4 flex items-center justify-between">

                  <h4 className="font-semibold text-violet-300">
                    Scene {index + 1}
                  </h4>

                  <button
                    onClick={() => removeScene(scene.id)}
                    disabled={loading || scenes.length === 1}
                    className="text-xs text-red-400 hover:text-red-300 disabled:opacity-30"
                  >
                    Delete Scene
                  </button>

                </div>

                {scene.imageUrl && (
                  <img
                    src={scene.imageUrl}
                    alt={`Scene ${index + 1}`}
                    className="mb-5 max-h-64 w-full rounded-xl object-cover"
                  />
                )}

                <label className="mb-2 block text-xs text-gray-400">
                  Scene Title
                </label>

                <input
                  value={scene.title}
                  maxLength={100}
                  disabled={loading}
                  onChange={(e) =>
                    updateScene(scene.id, {
                      title: e.target.value,
                    })
                  }
                  className="mb-4 w-full rounded-xl border border-white/10 bg-[#111827] p-3 text-sm outline-none focus:border-violet-500"
                />

                <label className="mb-2 block text-xs text-gray-400">
                  Scene Caption
                </label>

                <textarea
                  value={scene.caption}
                  maxLength={200}
                  rows={2}
                  disabled={loading}
                  onChange={(e) =>
                    updateScene(scene.id, {
                      caption: e.target.value,
                    })
                  }
                  className="mb-4 w-full rounded-xl border border-white/10 bg-[#111827] p-3 text-sm outline-none focus:border-violet-500"
                />

                <label className="mb-2 block text-xs text-gray-400">
                  Scene Duration (seconds)
                </label>

                <input
                  type="number"
                  min={2}
                  max={10}
                  value={scene.duration}
                  disabled={loading}
                  onChange={(e) =>
                    updateScene(scene.id, {
                      duration: Math.max(
                        2,
                        Math.min(10, Number(e.target.value))
                      ),
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#111827] p-3 text-sm outline-none focus:border-violet-500"
                />

              </div>
            ))}

          </div>

        </section>

        {/* Generate */}
        <section className="rounded-3xl border border-white/10 bg-[#111827] p-6">

          <h3 className="mb-5 text-lg font-semibold">
            🚀 Create Your Video
          </h3>

          <button
            onClick={generateVideo}
            disabled={loading || scenes.length === 0}
            className="w-full rounded-xl bg-violet-600 py-4 font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Creating Your Video..." : "🎬 Generate Video"}
          </button>

          {status && (
            <p className="mt-4 text-center text-sm text-violet-300">
              {status}
            </p>
          )}

          {error && (
            <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
              {error}
            </div>
          )}

          {videoUrl && (
            <div className="mt-8">

              <h3 className="mb-4 text-xl font-semibold text-emerald-400">
                ✓ Your Video Is Ready
              </h3>

              <video
                src={videoUrl}
                controls
                className="w-full rounded-2xl border border-white/10 bg-black"
              />

              <a
                href={videoUrl}
                download={`${videoTitle.trim() || "eonithra-video"}.webm`}
                className="mt-5 block rounded-xl bg-emerald-600 py-4 text-center font-semibold hover:bg-emerald-500"
              >
                ⬇ Download Video
              </a>

            </div>
          )}

        </section>

        <p className="mt-8 text-center text-xs text-gray-600">
          EONITHRA AI · Video Studio · Created in your browser
        </p>

      </div>

      {/* Recording canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed -left-[2000px] top-0 h-1 w-1 opacity-0"
      />

    </main>
  );
}