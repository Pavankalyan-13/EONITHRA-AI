import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import Chat from "@/models/Chat";

// Message type
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

// Get logged-in user ID
async function getUserId(request: NextRequest): Promise<string | null> {
  try {
    const token = request.cookies.get("eonithra_token")?.value;

    if (!token) return null;

    const payload = await verifyToken(token);

    if (!payload) return null;

    const userId = payload.userId ?? payload.sub ?? payload.id;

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

// GET — Load all chats belonging to the logged-in user
export async function GET(request: NextRequest) {
  try {
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 }
      );
    }

    await connectDB();

    const chats = await Chat.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const formattedChats = chats.map((chat) => ({
      id: chat._id.toString(),
      clientId: chat.clientId,
      title: chat.title,
      messages: chat.messages,
      updatedAt: chat.updatedAt,
    }));

    return NextResponse.json({
      success: true,
      chats: formattedChats,
    });
  } catch (error) {
    console.error("GET chats error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load chat history." },
      { status: 500 }
    );
  }
}

// POST — Create or save a conversation
export async function POST(request: NextRequest) {
  try {
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { clientId, messages } = body;

    if (
      typeof clientId !== "string" ||
      !clientId.trim() ||
      !Array.isArray(messages) ||
      messages.length > 200
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid chat information." },
        { status: 400 }
      );
    }

    const validMessages = messages.every((message: unknown) => {
      if (typeof message !== "object" || message === null) return false;

      const item = message as Record<string, unknown>;

      return (
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" &&
        item.content.length <= 20000
      );
    });

    if (!validMessages) {
      return NextResponse.json(
        { success: false, message: "Invalid message format." },
        { status: 400 }
      );
    }

    await connectDB();

    const firstUserMessage = (messages as ChatMessage[]).find(
      (message) => message.role === "user"
    );

    const title = firstUserMessage?.content.trim().slice(0, 60) || "New Chat";

    const chat = await Chat.findOneAndUpdate(
      { userId, clientId: clientId.trim() },
      {
        $set: {
          messages,
        },
        $setOnInsert: {
          title,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    ).lean();

    return NextResponse.json({
      success: true,
      message: "Chat saved successfully.",
      chat: {
        id: chat._id.toString(),
        clientId: chat.clientId,
        title: chat.title,
        messages: chat.messages,
        updatedAt: chat.updatedAt,
      },
    });
  } catch (error) {
    console.error("POST chat error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to save chat." },
      { status: 500 }
    );
  }
}

// PATCH — Rename a conversation
export async function PATCH(request: NextRequest) {
  try {
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { clientId, title } = body;

    if (
      typeof clientId !== "string" ||
      !clientId.trim() ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      return NextResponse.json(
        { success: false, message: "A valid chat ID and title are required." },
        { status: 400 }
      );
    }

    await connectDB();

    const chat = await Chat.findOneAndUpdate(
      {
        userId,
        clientId: clientId.trim(),
      },
      {
        $set: {
          title: title.trim().slice(0, 100),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!chat) {
      return NextResponse.json(
        { success: false, message: "Chat not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Chat renamed successfully.",
      chat: {
        id: chat._id.toString(),
        clientId: chat.clientId,
        title: chat.title,
        messages: chat.messages,
        updatedAt: chat.updatedAt,
      },
    });
  } catch (error) {
    console.error("PATCH chat error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to rename chat." },
      { status: 500 }
    );
  }
}

// DELETE — Delete a conversation
export async function DELETE(request: NextRequest) {
  try {
    const userId = await getUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { clientId } = body;

    if (typeof clientId !== "string" || !clientId.trim()) {
      return NextResponse.json(
        { success: false, message: "A valid chat ID is required." },
        { status: 400 }
      );
    }

    await connectDB();

    const chat = await Chat.findOneAndDelete({
      userId,
      clientId: clientId.trim(),
    });

    if (!chat) {
      return NextResponse.json(
        { success: false, message: "Chat not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Chat deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE chat error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to delete chat." },
      { status: 500 }
    );
  }
}