import threading
from uuid import uuid4
import time
from google import genai
from flask import abort

SESSIONS: dict[str, dict] = {}
SESSIONS_LOCK = threading.RLock()

def create_session(client, model: str, customer_id: str | None = None) -> str:
    with SESSIONS_LOCK:
        sid = str(uuid4())
        chat = client.chats.create(model=model)
        SESSIONS[sid] = {
            "chat": chat,
            "model": model,
            "messages": 0,
            "title": "Yeni Sohbet",
            "customer_id": customer_id,
            "history": []
        }
        return sid

def get_session(client, model: str, sid: str | None) -> dict:
    with SESSIONS_LOCK:
        if not sid:
            sid = "default"
            if sid not in SESSIONS:
                chat = client.chats.create(model=model)
                SESSIONS[sid] = {
                    "chat": chat,
                    "model": model,
                    "messages": 0,
                    "title": "Yeni Sohbet",
                    "history": []
                }
        elif sid not in SESSIONS:
            abort(404, description=f"Unknown session_id: {sid}")
        return {"session_id": sid, **SESSIONS[sid]}

def delete_session(sid: str):
    with SESSIONS_LOCK:
        if sid in SESSIONS:
            del SESSIONS[sid]
        else:
            abort(404, description=f"Unknown session_id: {sid}")

def update_session_title(sid: str, client, model: str, question: str):
    with SESSIONS_LOCK:
        meta = SESSIONS[sid]
        is_first = (meta["messages"] == 0)
        if is_first:
            try:
                g = client.models.generate_content(
                    model=meta["model"],
                    contents=f"Şu müşteri şikayetini 2-4 kelimelik kısa, doğal bir başlığa özetle (noktalama kullanma): {question}"
                )
                meta["title"] = (g.text or "").strip() or "Yeni Sohbet"
            except Exception:
                meta["title"] = "Yeni Sohbet"

def add_message_to_history(sid: str, role: str, content: str):
    with SESSIONS_LOCK:
        if sid in SESSIONS:
            SESSIONS[sid]["history"].append({
                "id": str(uuid4()),
                "content": content,
                "role": role,
                "timestamp": time.time()
            })
            if role == "assistant":
                SESSIONS[sid]["messages"] += 1

def get_session_history(sid: str):
    with SESSIONS_LOCK:
        if sid not in SESSIONS:
            abort(404, description=f"Unknown session_id: {sid}")
        hist = SESSIONS[sid].get("history", [])
    return hist

def get_all_sessions():
    with SESSIONS_LOCK:
        items = [
            {
                "session_id": sid,
                "model": meta["model"],
                "messages": meta["messages"],
                "title": meta.get("title") or "Yeni Sohbet",
                "customer_id": meta.get("customer_id"),
            }
            for sid, meta in SESSIONS.items()
        ]
    return items
