#!/bin/bash

set -e

echo ""
echo "╔═══════════════════════════════════════╗"
echo "║       ResQAI - Setup Script           ║"
echo "╚═══════════════════════════════════════╝"
echo ""

# Check node
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Please install Node.js 16+ first."
  exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
  echo "❌ Node.js 16+ required. Current: $(node --version)"
  exit 1
fi

echo "✅ Node.js $(node --version) found"
echo ""

# Backend setup
echo "📦 Installing backend dependencies..."
cd backend
npm install
echo "✅ Backend dependencies installed"

if [ ! -f .env ]; then
  cp .env.example .env
  echo ""
  echo "⚠️  Created backend/.env from template."
  echo "    Please fill in your credentials before running:"
  echo "    - FIREBASE_PROJECT_ID"
  echo "    - FIREBASE_PRIVATE_KEY"
  echo "    - FIREBASE_CLIENT_EMAIL"
  echo "    - GEMINI_API_KEY"
  echo "    - JWT_SECRET"
fi

# Frontend setup
echo ""
echo "📦 Installing frontend dependencies..."
cd ../frontend
npm install
echo "✅ Frontend dependencies installed"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created frontend/.env from template"
fi

echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║  Setup complete! Next steps:                          ║"
echo "║                                                       ║"
echo "║  1. Edit backend/.env with your Firebase + Gemini     ║"
echo "║     credentials                                       ║"
echo "║                                                       ║"
echo "║  2. Start backend:                                    ║"
echo "║     cd backend && npm start                           ║"
echo "║                                                       ║"
echo "║  3. Start frontend (new terminal):                    ║"
echo "║     cd frontend && npm start                          ║"
echo "║                                                       ║"
echo "║  4. Open http://localhost:3000                        ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""
