# agent_fc.py
import sys
import requests
from google import genai
from google.genai import types
from google.genai.errors import ClientError
import time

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

def run(user_text: str) -> str:
    client = genai.Client(api_key=API_KEY)
    system = (
        "Sen bir telekom destek ajanısın. Kullanıcı metninde C ile başlayan bir müşteri ID varsa "
        "get_customer_data(id) fonksiyonunu çağır. Dönen müşteri JSON'u ve şikayete göre "
        "muhtemel sebebi Türkçe açıkla."
    )

    config = types.GenerateContentConfig(
        system_instruction=system,
        tools=[get_customer_data],
        temperature=0,
    )

    resp = client.models.generate_content(
            model=MODEL,
            contents=user_text,
            config=config,
        )
    

    return (resp.text or "").strip()

if __name__ == "__main__":
    # Kullanım: python agent.py "C1001: Akşamları Wi-Fi yavaş"
    response = run(" ".join(sys.argv[1:]))
    print(response)
