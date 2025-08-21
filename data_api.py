import json
import os
from flask import Flask, jsonify, request, abort
#from flask_cors import CORS

DATA_PATH = os.getenv("DATA_PATH", "data.json")

app = Flask(__name__)
#CORS(app)  # frontend veya agent başka origin'den çekecekse işine yarar

def load_data():
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Data file not found: {DATA_PATH}")
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        blob = json.load(f)
    customers = blob.get("musteriler", [])
    index = {c.get("id"): c for c in customers if c.get("id")}
    return customers, index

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


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)
