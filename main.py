import sys
import time
import threading
from uuid import uuid4
from flask import Flask, request, jsonify, abort
from flask_cors import CORS
from google import genai

from config import API_KEY, MODEL, HOST, PORT, DEBUG
from tools import get_customer_data, TOOL_HISTORY, TOOL_HISTORY_LOCK
from session import (
    create_session, 
    get_session, 
    delete_session, 
    update_session_title, 
    add_message_to_history,
    get_session_history,
    get_all_sessions
)
from agent import run_agent, client

app = Flask(__name__)
CORS(app)

@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200

@app.post("/session/new")
def api_new_session():
    payload = request.get_json(silent=True) or {}
    model = (payload.get("model") or MODEL).strip()
    customer_id = (payload.get("customer_id") or "").strip() or None
    
    sid = create_session(client, model=model, customer_id=customer_id)
    return jsonify({
        "session_id": sid, 
        "model": model, 
        "customer_id": customer_id, 
        "title": "Yeni Sohbet"
    }), 201

@app.get("/session/list")
def api_list_sessions():
    items = get_all_sessions()
    return jsonify({"sessions": items}), 200

@app.delete("/session/<sid>")
def api_delete_session(sid):
    delete_session(sid)
    return jsonify({"deleted": sid}), 200

@app.post("/request")
def handle_request():
    """
    Body:
      - {"id": "C1001", "question": "Akşamları Wi-Fi yavaş", "session_id": "default"}
    Response:
      - {"answer": "..."}  (sadece answer alanı)
    """
    payload = request.get_json(silent=True) or {}
    cid = (payload.get("id") or "").strip()
    question = (payload.get("question") or "").strip()
    session_id = (payload.get("session_id") or "").strip() or None

    sess = get_session(client, MODEL, session_id)
    sid = sess["session_id"]
    
    # Oturum başlığını güncelle ve ilk mesajı ekle
    update_session_title(sid, client, MODEL, question)
    add_message_to_history(sid, "user", question)
    
    text = ""
    if cid and question:
        text = f"{cid}: {question}"

    if not text:
        abort(400, description="Empty request")

    # Ajanı çalıştır
    answer = run_agent(text, session_id=sid)
    
    # Asistan yanıtını geçmişe ekle
    add_message_to_history(sid, "assistant", answer)
    current_title = sess.get("title") or "Yeni Sohbet"

    return jsonify({"answer": answer, "title": current_title}), 200

@app.get("/session/<sid>/history")
def api_get_history(sid):
    hist = get_session_history(sid)
    return jsonify({"history": hist}), 200

@app.get("/customer/<cid>")
def api_get_customer(cid):
    data = get_customer_data(cid)
    # get_customer_data hata halinde {"error": "..."} döndürüyordu
    status = 200 if isinstance(data, dict) and "error" not in data else 502
    return jsonify({"customer": data}), status

@app.get("/tool-history")
def api_get_tool_history():
    """Tool çağrılarının geçmişini döndürür"""
    with TOOL_HISTORY_LOCK:
        sorted_history = sorted(TOOL_HISTORY, key=lambda x: x["timestamp"], reverse=True)
        formatted_history = []
        for item in sorted_history:
            formatted_item = item.copy()
            formatted_item["time"] = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(item["timestamp"]))
            formatted_history.append(formatted_item)
    
    return jsonify({"history": formatted_history}), 200

if __name__ == "__main__":
    app.run(host=HOST, port=PORT, debug=DEBUG)
