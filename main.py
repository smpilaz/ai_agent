import sys
import time
import threading
from uuid import uuid4
from flask import Flask, request, jsonify, abort, Response, stream_with_context
from flask_cors import CORS
from google import genai
import json

from config import API_KEY, MODEL, HOST, PORT, DEBUG
from tools import get_customer_data, TOOL_HISTORY, TOOL_HISTORY_LOCK, get_tool_history_by_session
from session import (
    create_session, 
    get_session, 
    delete_session, 
    update_session_title, 
    add_message_to_history,
    get_session_history,
    get_all_sessions
)
from agent import run_agent, run_agent_stream, client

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

@app.post("/request/stream")
def handle_request_stream():
    """
    Body:
      - {"id": "C1001", "question": "Akşamları Wi-Fi yavaş", "session_id": "default"}
    Response:
      - Server-Sent Events (SSE) stream
    """
    payload = request.get_json(silent=True) or {}
    cid = (payload.get("id") or "").strip()
    question = (payload.get("question") or "").strip()
    session_id = (payload.get("session_id") or "").strip() or None

    sess = get_session(client, MODEL, session_id)
    sid = sess["session_id"]

    add_message_to_history(sid, "user", question)
    update_session_title(sid, client, MODEL, question)
    
    text = ""
    if cid and question:
        text = f"{cid}: {question}"

    if not text:
        abort(400, description="Empty request")

    def generate():
        full_answer = ""
        try:
            for chunk in run_agent_stream(text, session_id=sid):
                full_answer += chunk
                data = {
                    "type": "chunk",
                    "content": chunk
                }
                yield f"data: {json.dumps(data)}\n\n"
            
            # Stream tamamlandığında full cevabı session'a kaydet
            add_message_to_history(sid, "assistant", full_answer)
            
            updated_sess = get_session(client, MODEL, sid)
            current_title = updated_sess.get("title") or "Yeni Sohbet"
            
            # Stream bittiğini ve title'ı gönder
            final_data = {
                "type": "complete",
                "title": current_title
            }
            yield f"data: {json.dumps(final_data)}\n\n"
            
        except Exception as e:
            error_data = {
                "type": "error",
                "content": f"Hata: {str(e)}"
            }
            yield f"data: {json.dumps(error_data)}\n\n"

    return Response(
        stream_with_context(generate()),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
        }
    )

@app.post("/request")
def handle_request():
    """
    Body:
      - {"id": "C1001", "question": "Akşamları Wi-Fi yavaş", "session_id": "default"}
    Response:
      - {"answer": "...", "title": "..."}
    """
    payload = request.get_json(silent=True) or {}
    cid = (payload.get("id") or "").strip()
    question = (payload.get("question") or "").strip()
    session_id = (payload.get("session_id") or "").strip() or None

    sess = get_session(client, MODEL, session_id)
    sid = sess["session_id"]

    add_message_to_history(sid, "user", question)
    update_session_title(sid, client, MODEL, question)
    
    text = ""
    if cid and question:
        text = f"{cid}: {question}"

    if not text:
        abort(400, description="Empty request")

    answer = run_agent(text, session_id=sid)
    
    add_message_to_history(sid, "assistant", answer)
    
    updated_sess = get_session(client, MODEL, sid)
    current_title = updated_sess.get("title") or "Yeni Sohbet"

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

@app.get("/session/<sid>/tool-history")
def api_get_tool_history_by_session(sid):
    with TOOL_HISTORY_LOCK:
        history = get_tool_history_by_session(sid)
        formatted_history = []
        for item in history:
            formatted_item = item.copy()
            formatted_item["time"] = time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(item["timestamp"]))
            formatted_history.append(formatted_item)
    
    return jsonify({"history": formatted_history}), 200

if __name__ == "__main__":
    app.run(host=HOST, port=PORT, debug=DEBUG)
