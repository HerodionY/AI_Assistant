from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
from google import genai
from google.genai import types
import os
import asyncio
from dotenv import load_dotenv


load_dotenv()
# --- Configuration ---
# GANTI DENGAN API KEY BARU ANDA
# Jika masih error 'expired', pastikan menyalin tepat tanpa spasi.
GEMINI_API_KEY = os.getenv("ENCRYPTION_KEY")

# Inisialisasi Client (SDK baru v1.0+)
client = genai.Client(api_key=GEMINI_API_KEY)

app = FastAPI(title="OpenClaw AI Gateway")

# CORS agar React bisa berkomunikasi dengan FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    query: str
    history: list = []

async def call_gemini_with_retry(query, history, use_tools=True):
    print("GEMINI_API_KEY", GEMINI_API_KEY)
    """
    Menggunakan SDK baru dengan mekanisme retry untuk menangani Quota (429) 
    dan error 404 pada model/tools.
    """
    max_retries = 3
    # Menggunakan nama model lengkap untuk memastikan API v1beta menemukannya
    current_model = "gemini-2.5-flash"
    
    for attempt in range(max_retries):
        try:
            # Konfigurasi Generate
            config = types.GenerateContentConfig(
                system_instruction="You are an advanced AI Agent Orchestrator. Professional and technical.",
            )
            
            # Tambahkan Google Search jika diminta (Hanya tersedia di v1beta)
            if use_tools:
                config.tools = [types.Tool(google_search=types.GoogleSearch())]

            # Panggil model
            # Mengirimkan history dan pesan terbaru dalam satu list contents
            all_contents = history + [types.Content(role="user", parts=[types.Part.from_text(text=query)])]

            response = client.models.generate_content(
                model=current_model,
                contents=all_contents,
                config=config
            )
            return response

        except Exception as e:
            error_msg = str(e)
            print(f"Attempt {attempt + 1} Error: {error_msg}")

            # Tangani API Key Expired/Invalid secara spesifik
            if "API_KEY_INVALID" in error_msg or "expired" in error_msg.lower():
                print("CRITICAL: API Key is invalid or expired.")
                raise e

            # Tangani Quota Exceeded (429)
            if "429" in error_msg or "quota" in error_msg.lower():
                if attempt < max_retries - 1:
                    wait_time = 2 ** attempt
                    print(f"Rate limit hit. Retrying in {wait_time}s...")
                    await asyncio.sleep(wait_time)
                    continue
            
            # Tangani error 404 (Model not found) atau masalah Tools
            # Jika v1beta tools gagal, kita coba lagi tanpa tools yang mungkin memaksa API ke mode lebih stabil
            if use_tools and ("404" in error_msg or "not supported" in error_msg.lower() or "not found" in error_msg.lower()):
                print("Tools or Model version error, retrying without tools...")
                return await call_gemini_with_retry(query, history, use_tools=False)
                
            raise e

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        # 1. Format history untuk SDK baru
        formatted_history = []
        for msg in request.history:
            role = "user" if msg.get("role") == "user" else "model"
            text = msg.get("text", "").strip()
            if text:
                formatted_history.append(
                    types.Content(role=role, parts=[types.Part.from_text(text=text)])
                )

        # 2. Panggil fungsi dengan retry
        response = await call_gemini_with_retry(request.query, formatted_history)

        print(response)
        
        # 3. Ekstraksi teks yang lebih aman
        # Terkadang .text bisa error jika model memblokir jawaban karena safety settings
        # atau jika model hanya mengembalikan tool calls.
        ai_response_text = ""
        try:
            if hasattr(response, 'text') and response.text:
                ai_response_text = response.text
        except:
            pass

        # Jika .text gagal atau kosong, iterasi manual berdasarkan struktur candidates di log Anda
        if not ai_response_text and response.candidates:
            candidate = response.candidates[0]
            if candidate.content and candidate.content.parts:
                parts_text = []
                for part in candidate.content.parts:
                    if hasattr(part, 'text') and part.text:
                        parts_text.append(part.text)
                    # Fallback jika part adalah dict (tergantung versi pydantic/sdk)
                    elif isinstance(part, dict) and 'text' in part:
                        parts_text.append(part['text'])
                
                ai_response_text = "".join(parts_text)

        if not ai_response_text:
            ai_response_text = "Model mengembalikan respons kosong. Silakan coba lagi."

        
        print(ai_response_text)
        return {"response": ai_response_text}

    except Exception as e:
        error_str = str(e)
        print(f"Critical Error: {error_str}")
        
        if "429" in error_str:
            raise HTTPException(status_code=429, detail="Quota habis. Silakan coba lagi nanti.")
        if "API_KEY_INVALID" in error_str or "expired" in error_str.lower():
            raise HTTPException(status_code=400, detail="API Key kedaluwarsa atau tidak valid. Harap generate ulang di AI Studio.")
        if "404" in error_str:
            raise HTTPException(status_code=404, detail="Model tidak ditemukan pada endpoint v1beta.")
            
        raise HTTPException(status_code=500, detail=error_str)

@app.get("/health")
async def health_check():
    return {"status": "online", "engine": "Gemini 1.5 Flash", "sdk": "google-genai-v1"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)