import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { verifyToken } from "@/lib/auth";

// ================= CONFIGURATION =================

const MODEL_NAME = "@cf/black-forest-labs/flux-1-schnell";

const MAX_PROMPT_LENGTH = 2048;
const MAX_REQUEST_SIZE = 12000;

const MAX_REQUESTS_PER_MINUTE = 2;
const MAX_REQUESTS_PER_DAY = 10;

// ================= RATE LIMITING =================

type RateLimitEntry = {
  minuteCount: number;
  minuteResetAt: number;
  dailyCount: number;
  dayKey: string;
};

const imageRequests = new Map<string, RateLimitEntry>();

function checkRateLimit(userId: string) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);

  let entry = imageRequests.get(userId);

  if (!entry) {
    entry = {
      minuteCount: 0,
      minuteResetAt: now + 60_000,
      dailyCount: 0,
      dayKey: today,
    };

    imageRequests.set(userId, entry);
  }

  if (entry.dayKey !== today) {
    entry.dailyCount = 0;
    entry.dayKey = today;
  }

  if (now >= entry.minuteResetAt) {
    entry.minuteCount = 0;
    entry.minuteResetAt = now + 60_000;
  }

  if (entry.dailyCount >= MAX_REQUESTS_PER_DAY) {
    return {
      allowed: false,
      message: "Your daily image-generation limit is reached.",
      retryAfter: 0,
    };
  }

  if (entry.minuteCount >= MAX_REQUESTS_PER_MINUTE) {
    return {
      allowed: false,
      message: "Please wait before generating another image.",
      retryAfter: Math.ceil(
        (entry.minuteResetAt - now) / 1000
      ),
    };
  }

  entry.minuteCount++;
  entry.dailyCount++;

  if (imageRequests.size > 1000) {
    for (const [key, value] of imageRequests.entries()) {
      if (
        now >= value.minuteResetAt &&
        value.dayKey !== today
      ) {
        imageRequests.delete(key);
      }
    }
  }

  return {
    allowed: true,
    message: "",
    retryAfter: 0,
  };
}

// ================= AUTHENTICATION =================

async function getUserId(
  request: NextRequest
): Promise<string | null> {
  try {
    const token = request.cookies.get("eonithra_token")?.value;

    if (!token) return null;

    const payload = await verifyToken(token);

    if (!payload) return null;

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
  } catch {
    return null;
  }
}

// ================= IMAGE GENERATION =================

export async function POST(request: NextRequest) {
  try {
    // 1. Validate origin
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

    // 2. Validate content type
    const contentType =
      request.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid content type.",
        },
        { status: 415 }
      );
    }

    // 3. Check request size
    const contentLength = Number(
      request.headers.get("content-length") || 0
    );

    if (contentLength > MAX_REQUEST_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Request is too large.",
        },
        { status: 413 }
      );
    }

    const rawBody = await request.text();

    if (
      new TextEncoder().encode(rawBody).length >
      MAX_REQUEST_SIZE
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Request is too large.",
        },
        { status: 413 }
      );
    }

    // 4. Authenticate user
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please log in first.",
        },
        { status: 401 }
      );
    }

    // 5. Check usage limits
    const limit = checkRateLimit(userId);

    if (!limit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: limit.message,
        },
        {
          status: 429,
          headers: limit.retryAfter
            ? { "Retry-After": String(limit.retryAfter) }
            : {},
        }
      );
    }

    // 6. Check Cloudflare credentials
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return NextResponse.json(
        {
          success: false,
          message: "Cloudflare configuration is missing.",
        },
        { status: 503 }
      );
    }

    // 7. Parse request
    let body: Record<string, unknown>;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request.",
        },
        { status: 400 }
      );
    }

    // 8. Validate prompt
    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

    if (
      !prompt ||
      prompt.length > MAX_PROMPT_LENGTH
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a prompt between 1 and 2048 characters.",
        },
        { status: 400 }
      );
    }

    // 9. Validate aspect ratio
    const allowedRatios = [
      "1:1",
      "16:9",
      "9:16",
      "3:2",
      "2:3",
      "4:3",
      "3:4",
    ];

    const aspectRatio =
      typeof body.aspectRatio === "string"
        ? body.aspectRatio
        : "1:1";

    if (!allowedRatios.includes(aspectRatio)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid image aspect ratio.",
        },
        { status: 400 }
      );
    }

    // 10. Call Cloudflare FLUX
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL_NAME}`,
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          prompt:
            `${prompt}\n\nComposition: ${aspectRatio}. ` +
            "Create a polished, visually detailed image.",

          steps: 4,
        }),

        signal: AbortSignal.timeout(120000),
      }
    );

    // 11. Read Cloudflare response
    const responseData = await response.json();

    if (
      !response.ok ||
      responseData.success !== true
    ) {
      const errorMessage =
        responseData.errors
          ?.map((item: { message?: string }) => item.message)
          .filter(Boolean)
          .join(", ") ||
        "Cloudflare image generation failed.";

      console.error("Cloudflare API error:", errorMessage);

      return NextResponse.json(
        {
          success: false,
          message: errorMessage,
        },
        { status: 502 }
      );
    }

    // 12. Extract generated image
    const imageData = responseData.result?.image;

    if (
      typeof imageData !== "string" ||
      !imageData
    ) {
      throw new Error(
        "Cloudflare did not return image data."
      );
    }

    // 13. Return generated image
    return NextResponse.json(
      {
        success: true,
        image: `data:image/jpeg;base64,${imageData}`,
        prompt,
        aspectRatio,
        message: "Image generated successfully.",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("EONITHRA Image API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Image generation failed.",
      },
      { status: 500 }
    );
  }
}