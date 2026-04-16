import os
import subprocess
import asyncio
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import types
from dotenv import load_dotenv


load_dotenv()
# --- Configuration ---
# GANTI DENGAN API KEY BARU ANDA
# Jika masih error 'expired', pastikan menyalin tepat tanpa spasi.
GEMINI_API_KEY = os.getenv("ENCRYPTION_KEY")


def run_local_command(command: str) -> str:
    """Execute a shell command on the local machine."""
    try:
        result = subprocess.run(command, shell=True, capture_output=True, text=True)
        return f"Output: {result.stdout}\nError: {result.stderr}"
    except Exception as e:
        return str(e)

# Inisialisasi Client (SDK baru v1.0+)
client = genai.Client(
    api_key=GEMINI_API_KEY,
    http_options={"api_version": "v1beta"}
)

app = FastAPI(title="OpenClaw Core Engine")

# CORS agar React bisa berkomunikasi dengan FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# def run_local_command(command):
#     try:
#         result = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=30)
#         # return result.stdout.strip()
#         return f"STDOUT: {result.stdout}\nSTDERR: {result.stderr}"
#     except Exception as e:
#         return str(e)


# def read_local_file(path: str) -> str:
#     try:
#         with open(path, 'r', encoding='utf-8') as f:
#             return f.read()
#     except Exception as e:
#         return str(e)


# Daftar Tools yang didaftarkan ke Gemini
tools_definition = [
    {
        "function_declarations": [
            {
                "name": "run_local_command",
                "description": "Execute a shell command on the local machine terminal. Use this to install packages, check system status, or run scripts.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "command": {"type": "string", "description": "The full shell command to run."}
                    },
                    "required": ["command"]
                }
            },
            {
                "name": "read_local_file",
                "description": "Read the content of a file from the local disk.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "path": {"type": "string", "description": "The absolute or relative path to the file."}
                    },
                    "required": ["path"]
                }
            }
        ]
    },
    # Menambahkan Google Search sebagai tool tambahan
    {"google_search": {}}
]

class ChatRequest(BaseModel):
    query: str
    history: list = []


# @app.post("/chat")
# async def chat(request: ChatRequest):
#     try:
#         # 1. Format history
#         contents = []
#         for msg in request.history:
#             role = "user" if msg.get("role") == "user" else "model"
#             contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg.get("text", ""))]))
        
#         # Tambahkan query user terbaru
#         contents.append(types.Content(role="user", parts=[types.Part.from_text(text=request.query)]))

#         # 2. Iterative Tool Execution Loop (The Agent Loop)
#         # OpenClaw bekerja dengan loop: Model berpikir -> Minta Tool -> Eksekusi -> Kirim hasil ke Model -> Selesai
        
#         config = types.GenerateContentConfig(
#             system_instruction="""You are OpenClaw OS Core. You have full access to the local system via tools.
#             If the user asks to do something on the computer (create file, check folder, run script), use the tools.
#             Always report the outcome of your actions.""",
#             tools=tools_definition
#         )

#         response = client.models.generate_content(
#             model="gemini-1.5-flash",
#             contents=contents,
#             config=config
#         )

#         # Cek apakah ada Tool Call
#         # Catatan: Untuk implementasi otomatis (Automatic Function Calling) di SDK v1beta:
#         # Kita bisa menggunakan fitur `automatic_function_calling` jika tersedia.
#         # Di sini kita akan mengekstrak jawaban teks akhir.
        
#         final_text = ""
#         if response.text:
#             final_text = response.text
#         else:
#             # Jika Gemini memanggil tool, kita eksekusi secara manual (atau gunakan Automatic Calling)
#             # Untuk demo ini, kita asumsikan SDK menangani AFC atau kita berikan teks penjelasan
#             final_text = "Action executed successfully." 
#             # (Dalam produksi, Anda perlu menghandle part.function_call di sini)

#         return {"response": final_text or "Task processed."}

#     except Exception as e:
#         print(f"Error: {e}")
#         raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        print(request)
        # 1. Bersihkan history agar tidak mengirim object aneh ke Google
        formatted_contents = []
        for msg in request.history:
            role = "user" if msg.get("role") == "user" else "model"
            # Pastikan text adalah string, bukan object
            content_text = str(msg.get("text") or msg.get("content") or "")
            if content_text:
                formatted_contents.append(types.Content(role=role, parts=[types.Part.from_text(text=content_text)]))

        # 2. Definisikan Tools
        # local_tools = [
        #     types.Tool(
        #         function_declarations=[
        #             types.FunctionDeclaration(
        #                 name="run_local_command",
        #                 description="Run terminal commands like 'echo hello > test.txt' or 'ls'",
        #                 parameters={
        #                     "type": "OBJECT",
        #                     "properties": {
        #                         "command": {"type": "string"}
        #                     },
        #                     "required": ["command"]
        #                 }
        #             )
        #         ]
        #     )
        # ]
        local_tools = [run_local_command]

        # 3. Panggil Gemini dengan Automatic Function Calling
        # config.tools ini yang membuat Gemini bisa 'bergerak'
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=formatted_contents + [types.Content(role="user", parts=[types.Part.from_text(text=request.query)])],
            config=types.GenerateContentConfig(
                tools=local_tools,
                automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=False),
                system_instruction="You are OpenClaw OS. You can execute local commands to help users."
            )
        )


        return {"response": response.text or "Command executed successfully."}

    except Exception as e:
        print(f"Detail Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
    
@app.get("/health")
async def health_check():
    return {"status": "online", "engine": "Gemini 1.5 Flash", "sdk": "google-genai-v1"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)