import { Schema, model, models } from "mongoose";

const ChatSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      default: "New Chat",
    },
    messages: [
      {
        role: {
          type: String,
          enum: ["user", "assistant"],
          required: true,
        },
        content: {
          type: String,
          required: true,
        },
      },
    ],
  },
  { timestamps: true }
);

ChatSchema.index({ userId: 1, clientId: 1 }, { unique: true });

const Chat = models.Chat || model("Chat", ChatSchema);

export default Chat;
