from google import genai
from google.genai import types
from google.genai.errors import ClientError
from typing import Generator, Iterator

from tools import (
    get_customer_data,
    wifi_reset,
    wifi_set_band,
    pay_invoice,
    resume_service,
    change_subscription
)
from session import get_session
from config import API_KEY, MODEL

client = genai.Client(api_key=API_KEY)

def run_agent_stream(user_text: str, session_id: str | None) -> Generator[str, None, str]:
    sess = get_session(client, MODEL, session_id)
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

    full_response = ""
    
    try:
        response_stream = chat.send_message_stream(message=user_text, config=config)
        
        for chunk in response_stream:
            if chunk.text:
                full_response += chunk.text
                yield chunk.text
    except ClientError as e:
        error_msg = f"GenAI API hatası: {e}"
        yield error_msg
        return error_msg
    except Exception as e:
        error_msg = f"Beklenmeyen hata: {e}"
        yield error_msg
        return error_msg

    return full_response

def run_agent(user_text: str, session_id: str | None) -> str:
    sess = get_session(client, MODEL, session_id)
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
