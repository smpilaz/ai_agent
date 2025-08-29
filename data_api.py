import json
import os
from flask import Flask, jsonify, request, abort

DATA_PATH = os.getenv("DATA_PATH", "data.json")

app = Flask(__name__)

def load_data():
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Data file not found: {DATA_PATH}")
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        blob = json.load(f)
    customers = blob.get("musteriler", [])
    index = {c.get("id"): c for c in customers if c.get("id")}
    return customers, index
def save_data():
    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump({"musteriler": CUSTOMERS}, f, ensure_ascii=False, indent=2)

CUSTOMERS, INDEX = load_data()

@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200

@app.get("/customers/<customer_id>")
def get_customer(customer_id):
    cid = (customer_id or "").strip()
    c = INDEX.get(cid)
    if not c:
        return jsonify({"error": "CUSTOMER_NOT_FOUND", "message": f"{cid} not found"}), 404
    return jsonify({"customer": c}), 200

@app.post("/customers/<customer_id>/wifi/reset")
def wifi_reset(customer_id):
    cid = (customer_id or "").strip()
    c = INDEX.get(cid)
    if not c:
        return jsonify({"error": "CUSTOMER_NOT_FOUND", "message": f"{cid} not found"}), 404
    modem = c.get("modem") or {}
    modem["uptime_saat"] = 0
    c["modem"] = modem
    save_data()
    return jsonify({"customer": c}), 200

@app.post("/customers/<customer_id>/wifi/band")
def wifi_set_band(customer_id):
    cid = (customer_id or "").strip()
    c = INDEX.get(cid)
    if not c:
        return jsonify({"error": "CUSTOMER_NOT_FOUND", "message": f"{cid} not found"}), 404

    payload = request.get_json(silent=True) or {}
    band = (payload.get("band") or "").strip()

    tercih = "WiFi-5G" if band == "5G" else "WiFi-2.4G"

    baglanti = c.get("baglanti") or {}
    baglanti["tercih"] = tercih
    c["baglanti"] = baglanti

    hiz_testi = c.get("hiz_testi") or {}
    hiz_testi["ortam"] = tercih
    c["hiz_testi"] = hiz_testi

    save_data()
    return jsonify({"customer": c}), 200

@app.post("/customers/<customer_id>/invoice")
def pay_invoice(customer_id):
    cid = (customer_id or "").strip()
    c = INDEX.get(cid)
    if not c:
        return jsonify({"error": "CUSTOMER_NOT_FOUND", "message": f"{cid} not found"}), 404
    fatura = c.get("fatura") or {}
    fatura["gecikme"] = False
    c["fatura"] = fatura
    save_data()
    return jsonify({"customer": c}), 200

@app.post("/customers/<customer_id>/service/resume")
def resume_service(customer_id):
    cid = (customer_id or "").strip()
    c = INDEX.get(cid)
    if not c:
        return jsonify({"error": "CUSTOMER_NOT_FOUND", "message": f"{cid} not found"}), 404
    hizmet = c.get("hizmet") or {}
    hizmet["durum"] = "Aktif"
    c["hizmet"] = hizmet
    save_data()
    return jsonify({"customer": c}), 200




if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)
