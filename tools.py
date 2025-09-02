import time
import threading
from uuid import uuid4
import requests
from flask import abort

from config import BASE_URL, TIMEOUT

TOOL_HISTORY = []
TOOL_HISTORY_LOCK = threading.RLock()

def log_tool_call(tool_name, params, result, session_id=None):
    with TOOL_HISTORY_LOCK:
        TOOL_HISTORY.append({
            "tool": tool_name,
            "params": params,
            "result": result,
            "timestamp": time.time(),
            "id": str(uuid4()),
            "session_id": session_id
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
    
    from session import SESSIONS, SESSIONS_LOCK
    active_session_id = None
    with SESSIONS_LOCK:
        for sid, session in SESSIONS.items():
            if session.get("customer_id") == id:
                active_session_id = sid
                break
    
    log_tool_call("wifi_reset", {"id": id}, out, active_session_id)
    return out

def wifi_set_band(id: str, band: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/wifi/band",
                          json={"band": band}, timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "wifi_set_band", "customer_id": id, "band": band}
    except requests.RequestException as e:
        out = {"ok": False, "action": "wifi_set_band", "customer_id": id, "band": band, "error": str(e)}
    
    # Aktif session_id parametresini ekle
    from session import SESSIONS, SESSIONS_LOCK
    active_session_id = None
    with SESSIONS_LOCK:
        for sid, session in SESSIONS.items():
            if session.get("customer_id") == id:
                active_session_id = sid
                break
    
    log_tool_call("wifi_set_band", {"id": id, "band": band}, out, active_session_id)
    return out

def resume_service(id: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/service/resume", timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "resume_service", "customer_id": id}
    except requests.RequestException as e:
        out = {"ok": False, "action": "resume_service", "customer_id": id, "error": str(e)}
    
    # Aktif session_id parametresini ekle
    from session import SESSIONS, SESSIONS_LOCK
    active_session_id = None
    with SESSIONS_LOCK:
        for sid, session in SESSIONS.items():
            if session.get("customer_id") == id:
                active_session_id = sid
                break
    
    log_tool_call("resume_service", {"id": id}, out, active_session_id)
    return out

def pay_invoice(id: str) -> dict:
    try:
        r = requests.post(f"{BASE_URL.rstrip('/')}/customers/{id.strip()}/invoice", timeout=TIMEOUT)
        r.raise_for_status()
        out = {"ok": True, "action": "pay_invoice", "customer_id": id}
    except requests.RequestException as e:
        out = {"ok": False, "action": "pay_invoice", "customer_id": id, "error": str(e)}
    
    # Aktif session_id parametresini ekle
    from session import SESSIONS, SESSIONS_LOCK
    active_session_id = None
    with SESSIONS_LOCK:
        for sid, session in SESSIONS.items():
            if session.get("customer_id") == id:
                active_session_id = sid
                break
    
    log_tool_call("pay_invoice", {"id": id}, out, active_session_id)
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
    
    # Aktif session_id parametresini ekle
    from session import SESSIONS, SESSIONS_LOCK
    active_session_id = None
    with SESSIONS_LOCK:
        for sid, session in SESSIONS.items():
            if session.get("customer_id") == id:
                active_session_id = sid
                break
    
    log_tool_call("change_subscription", {"id": id, "package": package}, out, active_session_id)
    return out

def get_tool_history_by_session(session_id: str):
    with TOOL_HISTORY_LOCK:
        return [item for item in TOOL_HISTORY if item.get("session_id") == session_id]
