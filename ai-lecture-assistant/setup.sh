#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  AI Lecture Assistant — First-time Setup Script
#  Usage:  chmod +x setup.sh && ./setup.sh
# ─────────────────────────────────────────────────────────────
set -e

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}"
echo "  ╔═══════════════════════════════════════╗"
echo "  ║   🎓  AI Lecture Assistant Setup      ║"
echo "  ╚═══════════════════════════════════════╝"
echo -e "${NC}"

# ── Check prerequisites ───────────────────────────────────────
echo -e "${YELLOW}Checking prerequisites...${NC}"

check() {
  if command -v "$1" &>/dev/null; then
    echo -e "  ${GREEN}✅ $1 found${NC}"
  else
    echo -e "  ${RED}❌ $1 not found — please install it first${NC}"
    exit 1
  fi
}

check python3
check pip3
check node
check npm
check mongod 2>/dev/null || echo -e "  ${YELLOW}⚠️  mongod not in PATH — ensure MongoDB is running${NC}"

# ── Backend setup ─────────────────────────────────────────────
echo ""
echo -e "${YELLOW}Setting up backend...${NC}"
cd backend

if [ ! -d "venv" ]; then
  python3 -m venv venv
  echo -e "  ${GREEN}✅ Virtual environment created${NC}"
fi

source venv/bin/activate
pip install -q -r requirements.txt
echo -e "  ${GREEN}✅ Python dependencies installed${NC}"

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo -e "  ${YELLOW}⚠️  Created .env from template — please add your GROQ_API_KEY!${NC}"
else
  echo -e "  ${GREEN}✅ .env already exists${NC}"
fi

mkdir -p uploads/{videos,audio,documents,temp,vector_stores}
echo -e "  ${GREEN}✅ Upload directories ready${NC}"

cd ..

# ── Frontend setup ────────────────────────────────────────────
echo ""
echo -e "${YELLOW}Setting up frontend...${NC}"
cd frontend

npm install --silent
echo -e "  ${GREEN}✅ Node dependencies installed${NC}"

if [ ! -f ".env.local" ]; then
  cp .env.local.example .env.local
  echo -e "  ${GREEN}✅ .env.local created${NC}"
fi

cd ..

# ── Done ──────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════╗"
echo -e "║  ✅  Setup complete!                      ║"
echo -e "╚═══════════════════════════════════════════╝${NC}"
echo ""
echo -e "Next steps:"
echo -e "  1. Add your Groq API key to ${CYAN}backend/.env${NC}"
echo -e "  2. Start MongoDB:  ${CYAN}mongod${NC}"
echo -e "  3. Start backend:  ${CYAN}cd backend && source venv/bin/activate && uvicorn app.main:app --reload${NC}"
echo -e "  4. Start frontend: ${CYAN}cd frontend && npm run dev${NC}"
echo -e "  5. Open:           ${CYAN}http://localhost:3000${NC}"
echo ""
