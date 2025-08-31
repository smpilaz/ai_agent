#C1001: Akşamları Wi-Fi yavaş
#C1002: İnternet sık sık kopuyor
#C1003: Fatura sonrası internet hiç yok
#C1004: Online oyunlarda ping çok yüksek
#C1005: Akşam saatlerinde hız çok düşüyor
#C1006: Hız 20’yi geçmiyor
#C1007: Modem ısınıp reset atıyor, internet kopuyor
#C1008: Upload hızı çok düşük
#C1009: Wi-Fi çekim gücü zayıf, odalarda hız düşüyor
#C1010: Modemi kapatıp açınca düzeliyor (bir süre sonra yine yavaşlıyor)
#C1011: İnternet tamamen kesik
#C1012: Modemde 5 GHz yok, hız 30’u geçmiyor

import sys
import threading
from uuid import uuid4
import requests
from google import genai
from google.genai import types
from google.genai.errors import ClientError
import time
from flask import Flask, request, jsonify, abort
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

API_KEY = "AIzaSyCG4GBSxajSyWSZfA_WgqZbya4FD5pgL8I"
BASE_URL = "http://127.0.0.1:8000"
TIMEOUT  = 8.0
MODEL    = "gemini-2.5-flash"

TOOL_HISTORY = []
TOOL_HISTORY_LOCK = threading.RLock()

def log_tool_call(tool_name, params, result):
    with TOOL_HISTORY_LOCK:
        TOOL_HISTORY.append({
            "tool": tool_name,
            "params": params,
            "result": result,
            "timestamp": time.time(),
            "id": str(uuid4())
        })
        if len(TOOL_HISTORY) > 1000:
            TOOL_HISTORY.pop(0)


def get_customer_data(id: str) -> dict:
    try:
        r = requests.get(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}", timeout=TIMEOUT)
    except requests.RequestException as e:
        return {"error": f"API_REQUEST_ERROR: {e}"}

    if r.status_code != 200:
        try:
            msg = r.json().get("message", r.text)
        except Exception:
            msg = r.text
        return {"error": f"HTTP_{r.status_code}: {msg}"}

    try:
        print(f"[TOOL] get_customer_data called with id={id}")
        return r.json().get("customer", {})
    except Exception as e:
        return {"error": f"JSON_PARSE_ERROR: {e}"}
    
def wifi_reset(id: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/wifi/reset", timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "wifi_reset", "customer_id": id}
    except requests.RequestException as e:
        out = {"ok": False, "action": "wifi_reset", "customer_id": id, "error": str(e)}
    
    log_tool_call("wifi_reset", {"id": id}, out)
    return out

def wifi_set_band(id: str, band: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/wifi/band",
                          json={"band": band}, timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "wifi_set_band", "customer_id": id, "band": band}
    except requests.RequestException as e:
        out = {"ok": False, "action": "wifi_set_band", "customer_id": id, "band": band, "error": str(e)}
    
    log_tool_call("wifi_set_band", {"id": id, "band": band}, out)
    return out

def resume_service(id: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/service/resume", timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "resume_service", "customer_id": id}
    except requests.RequestException as e:
        out = {"ok": False, "action": "resume_service", "customer_id": id, "error": str(e)}
    
    log_tool_call("resume_service", {"id": id}, out)
    return out

def pay_invoice(id: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/invoice", timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "pay_invoice", "customer_id": id}
    except requests.RequestException as e:
        out = {"ok": False, "action": "pay_invoice", "customer_id": id, "error": str(e)}
    
    log_tool_call("pay_invoice", {"id": id}, out)
    return out

def change_subscription(id: str, package: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/subscription/change", 
                         json={"package": package}, timeout=TIMEOUT)
        r.raise_for_status()
        response_data = r.json()
        out = {
            "ok": True, 
            "action": "change_subscription", 
            "customer_id": id, 
            "package": package,
            "old_package": response_data.get("old_package", ""),
            "new_package": response_data.get("new_package", "")
        }
    except requests.RequestException as e:
        out = {"ok": False, "action": "change_subscription", "customer_id": id, "package": package, "error": str(e)}
    
    log_tool_call("change_subscription", {"id": id, "package": package}, out)
    return out


client = genai.Client(api_key=API_KEY)
SESSIONS: dict[str, dict] = {}
SESSIONS_LOCK = threading.RLock()

def create_session(model: str = MODEL, customer_id: str | None = None ) -> str:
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

def get_session(sid: str | None) -> dict:
    """session_id verilmişse onu döndür, yoksa 'default'ı oluştur/kullan."""
    with SESSIONS_LOCK:
        if not sid:
            sid = "default"
            if sid not in SESSIONS:
                chat = client.chats.create(model=MODEL)
                SESSIONS[sid] = {
                    "chat": chat,
                    "model": MODEL,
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

def run_agent(user_text: str, session_id: str | None) -> str:
    sess = get_session(session_id)
    chat = sess["chat"]

    system = (
        "Sen bir müşteri hizmetleri destek ajanısın. Müşteri hizmetleri temsilcilerinden gelen soruları yanıtlar, müşteri verilerini analiz eder ve öneriler sunarsın. "
        "Eğer müşteri ID'si verilmişse, get_customer_data(id) fonksiyonunu çağırarak müşteri bilgilerini al. "
        "Temsilciye, müşteri şikayetinin olası nedenlerini ve çözüm önerilerini açıkla. Eğer wifi resetleme, band değiştirme veya abonelik/paket değişikliği gibi işlemler gerekiyorsa, temsilciden onay iste. "
        "Abonelik değiştirme için change_subscription(id, package) fonksiyonunu kullanabilirsin. Kullanılabilir paketler: 'Fiber 50', 'Fiber 100', 'Fiber 200', 'VDSL 24', 'VDSL 50'."
    )

    config = types.GenerateContentConfig(
        system_instruction=system,
        tools=[get_customer_data, wifi_reset, wifi_set_band, pay_invoice, resume_service, change_subscription],
        temperature=0,
    )

    try:
        resp = chat.send_message(message=user_text, config=config)
    except ClientError as e:
        return f"GenAI API hatası: {e}"
    except Exception as e:
        return f"Beklenmeyen hata: {e}"

    return (resp.text or "").strip()


@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200

@app.post("/session/new")
def api_new_session():
    payload = request.get_json(silent=True) or {}
    model = (payload.get("model") or MODEL).strip()
    customer_id = (payload.get("customer_id") or "").strip() or None
    
    sid = create_session(model=model, customer_id=customer_id)
    return jsonify({"session_id": sid, "model": model, "customer_id": customer_id, "title": SESSIONS[sid]["title"]}), 201

@app.get("/session/list")
def api_list_sessions():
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

    sess = get_session(session_id)
    sid  = sess["session_id"]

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
            meta["customer_id"] = cid

        meta["history"].append({
          "id": str(uuid4()),
          "content": question,
          "role": "user",
          "timestamp": time.time()
      })

    text = ""
    if cid and question:
        text = f"{cid}: {question}"

    if not text:
        abort(400, description="Empty request")

    answer = run_agent(text, session_id=session_id)

    with SESSIONS_LOCK:
        SESSIONS[sid]["messages"] += 1
        current_title = SESSIONS[sid].get("title") or "Yeni Sohbet"
        SESSIONS[sid]["history"].append({
            "id": str(uuid4()),
            "content": answer,
            "role": "assistant",
            "timestamp": time.time()
        })

    return jsonify({"answer": answer, "title": current_title}), 200

@app.get("/session/<sid>/history")
def api_get_history(sid):
    with SESSIONS_LOCK:
        if sid not in SESSIONS:
            abort(404, description=f"Unknown session_id: {sid}")
        hist = SESSIONS[sid].get("history", [])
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
    app.run(host="0.0.0.0", port=9000, debug=False)