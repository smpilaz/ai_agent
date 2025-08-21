import os
import json
import argparse
import requests

BASE_URL = os.getenv("CUSTOMER_API_BASE_URL", "http://localhost:8000")
TIMEOUT  = float(os.getenv("HTTP_TIMEOUT", "5"))

def fetch_customer(customer_id: str) -> dict:
    url = f"{BASE_URL}/customers/{customer_id.strip()}"
    resp = requests.get(url, timeout=TIMEOUT)

    if resp.status_code == 404:
        err = resp.json()
        raise SystemExit(f"[404] {err.get('message', 'Customer not found')}")

    resp.raise_for_status()
    data = resp.json()
    return data.get("customer", {})

def main():
    parser = argparse.ArgumentParser(description="Customer API client (no agent).")
    parser.add_argument("id", help="Müşteri ID (örn. C1001)")
    parser.add_argument("complaint", nargs="?", default="", help="Müşteri şikayeti (şimdilik kullanılmayacak)")
    args = parser.parse_args()

    customer = fetch_customer(args.id)
    print(json.dumps(customer, ensure_ascii=False, indent=2))

    if args.complaint:
        print(args.complaint)

if __name__ == "__main__":
    main()
