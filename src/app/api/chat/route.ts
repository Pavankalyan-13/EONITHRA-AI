import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import mongoose from "mongoose";
import { verifyToken } from "@/lib/auth";

// ==================== CONFIGURATION ====================

const MODEL_NAME = "gemini-3.8-flash";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 10000;
const MAX_TOTAL_LENGTH = 30000;

const RATE_LIMIT = 10;
const RATE_WINDOW = 60 * 1000;

// ==================== SYSTEM INSTRUCTION ====================

const SYSTEM_INSTRUCTION = `
You are EONITHRA AI, an intelligent AI assistant.

You are the official assistant of the EONITHRA AI platform,
powered by Google's Gemini technology.

Always maintain your EONITHRA AI identity.

Help users with programming, research, writing, learning,
problem-solving and creative tasks.

Remember the conversation context provided in the messages.

Give accurate, friendly and useful responses.
If you are uncertain about something, explain your uncertainty.
`;

// ==================== RATE LIMITING ====================

// Best-effort in-memory rate limiting.
// For multi-instance production deployment, use a shared rate limiter.

const requestBuckets = new Map<
  string,
  {
    count: number;
    resetAt: number;
  }
>();

function checkRateLimit(userId: string) {
  const now = Date.now();

  let bucket = requestBuckets.get(userId);

  if (!bucket || now >= bucket.resetAt) {
    bucket = {
      count: 0,
      resetAt: now + RATE_WINDOW,
    };

    requestBuckets.set(userId, bucket);
  }

  if (bucket.count >= RATE_LIMIT) {
    return {
      allowed: false,
      retryAfter: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }

  bucket.count++;

  // Clean expired entries when the map grows.
  if (requestBuckets.size > 1000) {
    for (const [key, value] of requestBuckets.entries()) {
      if (now >= value.resetAt) {
        requestBuckets.delete(key);
      }
    }
  }

  return {
    allowed: true,
    retryAfter: 0,
  };
}

// ==================== AUTHENTICATION ====================

async function getUserId(
  request: NextRequest
): Promise<string | null> {
  try {
    const token = request.cookies.get("eonithra_token")?.value;

    if (!token) {
      return null;
    }

    const payload = await verifyToken(token);

    if (!payload) {
      return null;
    }

    const userId =
      payload.userId ??
      payload.sub ??
      payload.id;

    if (
      typeof userId !== "string" ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return null;
    }

    return userId;
  } catch (error) {
    console.error("Authentication error:", error);
    return null;
  }
}

// ==================== POST: GEMINI CHAT ====================

export async function POST(request: NextRequest) {
  try {
    // 1. Check request origin
    const origin = request.headers.get("origin");

    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request origin.",
        },
        { status: 403 }
      );
    }

    // 2. Check content type
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          message: "Content-Type must be application/json.",
        },
        { status: 415 }
      );
    }

    // 3. Limit request size
    const contentLength = Number(
      request.headers.get("content-length") || 0
    );

    if (contentLength > 256000) {
      return NextResponse.json(
        {
          success: false,
          message: "Request is too large.",
        },
        { status: 413 }
      );
    }

    // 4. Verify authentication
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please log in to use EONITHRA AI.",
        },
        { status: 401 }
      );
    }

    // 5. Apply user-based rate limit
    const rateLimit = checkRateLimit(userId);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many requests. Please try again shortly.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfter),
          },
        }
      );
    }

    // 6. Check Gemini API key
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing.");

      return NextResponse.json(
        {
          success: false,
          message: "Gemini API configuration is unavailable.",
        },
        { status: 503 }
      );
    }

    // 7. Read request body
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request.",
        },
        { status: 400 }
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("messages" in body) ||
      !Array.isArray(body.messages)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid conversation format.",
        },
        { status: 400 }
      );
    }

    const rawMessages = body.messages;

    if (
      rawMessages.length === 0 ||
      rawMessages.length > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid conversation length.",
        },
        { status: 400 }
      );
    }

    // 8. Keep only the latest messages
    const conversation = rawMessages.slice(-MAX_MESSAGES);

    let totalLength = 0;

    const validatedMessages = [];

    for (const item of conversation) {
      if (
        typeof item !== "object" ||
        item === null ||
        !("role" in item) ||
        !("content" in item)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid conversation message.",
          },
          { status: 400 }
        );
      }

      const message = item as {
        role: unknown;
        content: unknown;
      };

      // Only user and assistant messages are accepted.
      if (
        message.role !== "user" &&
        message.role !== "assistant"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid message role.",
          },
          { status: 400 }
        );
      }

      if (
        typeof message.content !== "string" ||
        !message.content.trim()
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Message content cannot be empty.",
          },
          { status: 400 }
        );
      }

      if (message.content.length > MAX_MESSAGE_LENGTH) {
        return NextResponse.json(
          {
            success: false,
            message: "A message exceeds the allowed length.",
          },
          { status: 400 }
        );
      }

      totalLength += message.content.length;

      if (totalLength > MAX_TOTAL_LENGTH) {
        return NextResponse.json(
          {
            success: false,
            message: "Conversation is too large.",
          },
          { status: 400 }
        );
      }

      validatedMessages.push({
        role: message.role,
        content: message.content.trim(),
      });
    }

    // The endpoint should only respond to a new user message.
    if (
      validatedMessages[validatedMessages.length - 1].role !== "user"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "The latest message must be from the user.",
        },
        { status: 400 }
      );
    }

    // 9. Convert messages for Gemini
    const contents = validatedMessages.map((item) => ({
      role: item.role === "assistant" ? "model" as const : "user" as const,
      parts: [{ text: item.content }],
    }));

    // 10. Generate AI response
    const ai = new GoogleGenAI({
      apiKey,
    });

    const result = await ai.models.generateContent({
      model: MODEL_NAME,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const reply = result.text;

    if (!reply || !reply.trim()) {
      throw new Error("Gemini returned an empty response.");
    }

    // 11. Return successful response
    return NextResponse.json(
      {
        success: true,
        reply: reply.trim(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("EONITHRA AI Error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "AI response failed. Please try again.",
      },
      { status: 502 }
    );
  }
}