import sys
import requests
from google import genai
from google.genai import types
from google.genai.errors import ClientError
import time
from flask import Flask, request, jsonify, abort

API_KEY = "AIzaSyCG4GBSxajSyWSZfA_WgqZbya4FD5pgL8I"
BASE_URL = "http://localhost:8000"
TIMEOUT  = 8.0
MODEL    = "gemini-2.5-flash"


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
        print(f"[TOOL] wifi_reset called with id={id}")
        return {"ok": True, "action": "wifi_reset", "customer_id": id}
    except requests.RequestException as e:
        return {"ok": False, "action": "wifi_reset", "customer_id": id, "error": str(e)}

def wifi_set_band(id: str, band: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/wifi/band",
                          json={"band": band}, timeout=TIMEOUT)
        r.raise_for_status()
        print(f"[TOOL] wifi_set_band called with id={id} and band={band}")
        return {"ok": True, "action": "wifi_set_band", "customer_id": id, "band": band}
    except requests.RequestException as e:
        return {"ok": False, "action": "wifi_set_band", "customer_id": id, "band": band, "error": str(e)}


client = genai.Client(api_key=API_KEY
    )
chat = client.chats.create(model=MODEL)

def run_agent(user_text: str) -> str:
    system = (
        "Sen bir telekom destek ajanısın. Kullanıcı metninde C ile başlayan bir müşteri ID varsa "
        "get_customer_data(id) fonksiyonunu çağır. Dönen müşteri JSON'u ve şikayete göre "
        "muhtemel sebebi Türkçe açıkla. Çözüm önerilerinde eğer wifi'ı resetlemek veya bandı değiştirmek varsa müşteriden onay iste"
        "eğer onay verirse wifi_reset(id) fonksiyonunu çağır."
        "Tool fonksiyonlarından biri çağırılırsa hangi işlemin yaptığını answer alanında belirt"
    )

    config = types.GenerateContentConfig(
        system_instruction=system,
        tools=[get_customer_data, wifi_reset, wifi_set_band],
        temperature=0,
    )

    resp = chat.send_message(message=user_text, config=config)

    return (resp.text or "").strip()

app = Flask(__name__)

@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200

@app.post("/request")
def handle_request():
    """
    Body:
      - {"id": "C1001", "question": "Akşamları Wi-Fi yavaş"}
    Response:
      - {"answer": "..."}  (sadece answer alanı)
    """
    payload = request.get_json(silent=True) or {}
    cid = (payload.get("id") or "").strip()
    question = (payload.get("question") or "").strip()
    text = ""
    if cid and question:
        text = f"{cid}: {question}"

    if not text:
        abort(400, description="Empty request")

    answer = run_agent(text)
    return jsonify({"answer": answer}), 200

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=9000, debug=True)