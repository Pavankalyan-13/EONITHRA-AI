# EONITHRA AI 🚀

### Your AI-powered assistant for conversations, creativity, documents, and productivity.

**EONITHRA AI** is a full-stack AI-powered web application that brings intelligent chat, document assistance, image generation, voice interaction, and video creation together in one platform.

🌐 **Live Website:** https://eonithra-ai-web.vercel.app

📂 **GitHub Repository:** https://github.com/Pavankalyan-13/EONITHRA-AI

---

## ✨ Features

### 🤖 AI Chat
- AI-powered conversations using Google Gemini.
- Interactive chat interface.
- Persistent conversation history using MongoDB.

### 🔐 Authentication
- User registration and login.
- Password hashing.
- JWT-based authentication.
- HTTP-only authentication cookies.

### 📄 Document Assistant
- Upload and process documents.
- Supports PDF, TXT, JPEG, PNG, and WebP.
- Generate document summaries.
- Ask questions about uploaded documents.

### 🎨 AI Image Studio
- Generate images from text prompts.
- Cloudflare Workers AI integration.
- View generated images.

### 🎙️ Voice Assistant
- Speech-to-text input.
- Text-to-speech responses.
- Browser-based voice interaction.

### 🎬 Video Studio
- Create videos using scenes, text, and images.
- Preview video projects.
- Export videos in WebM format.

### 📱 Responsive Design
- Responsive interface for desktop, tablet, and mobile devices.
- Dedicated pages for different AI tools.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, Next.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | MongoDB |
| AI Chat | Google Gemini API |
| Image Generation | Cloudflare Workers AI |
| Authentication | JWT, bcrypt |
| Voice | Web Speech APIs |
| Video Export | Browser-based WebM generation |
| Deployment | Vercel |
| Version Control | Git, GitHub |

---

## 🏗️ Project Structure

```text
EONITHRA-AI/
│
├── public/
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   ├── chat/
│   │   │   ├── chats/
│   │   │   ├── documents/
│   │   │   ├── health/
│   │   │   └── images/
│   │   │
│   │   ├── auth/
│   │   ├── images/
│   │   ├── video/
│   │   ├── voice/
│   │   └── page.tsx
│   │
│   ├── lib/
│   └── models/
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Pavankalyan-13/EONITHRA-AI.git
```

### 2. Navigate into the project

```bash
cd EONITHRA-AI
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the project root.

Add the following variables:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
GEMINI_API_KEY=your_gemini_api_key
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_API_TOKEN=your_cloudflare_api_token
```

Replace the example values with your own credentials.

**Important:** Never upload `.env.local` or expose API keys, passwords, or database credentials on GitHub.

### 5. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

---

## 🚀 Deployment

EONITHRA AI is deployed using Vercel.

Deployment URL:

https://eonithra-ai-web.vercel.app

The project is connected to GitHub for version control and deployment updates.

Required production environment variables must be configured in the Vercel project settings.

---

## 🔒 Security

The project includes:

- Password hashing.
- JWT-based authentication.
- HTTP-only authentication cookies.
- Environment-based secret management.
- Git-based exclusion of sensitive environment files.
- Dependency vulnerability checks.

---

## 📚 Learning Outcomes

This project provided practical experience with:

- Full-stack web development.
- React and Next.js application development.
- TypeScript.
- REST API development.
- MongoDB database integration.
- User authentication and authorization.
- AI API integration.
- File uploads and document processing.
- Browser-based speech technologies.
- Video creation and export.
- Git and GitHub version control.
- Cloud deployment using Vercel.

---

## 🔮 Future Improvements

- Advanced AI agent capabilities.
- Improved conversational memory.
- More document formats and advanced processing.
- Enhanced image generation features.
- Advanced generative video capabilities.
- Additional AI productivity tools.
- Improved security, scalability, and performance.

---

## 👨‍💻 Project Information

**Project Name:** EONITHRA AI

**Category:** Full-Stack AI Web Application

**Developer:** Pavan Kalyan Reddy

**GitHub:** https://github.com/Pavankalyan-13

**Live Demo:** https://eonithra-ai-web.vercel.app

---

## 📸 Project Screenshots

### AI Assistant
![Homepage](public/screenshots/home.png)

### Document AI
![Document AI](public/screenshots/documents.png)

### Image Studio
![Image Studio](public/screenshots/images.png)

### Voice Assistant
![Voice Assistant](public/screenshots/voice.png)

### Video Studio
![Video Studio](public/screenshots/video.png)

⭐ If you find this project interesting, consider starring the repository!