import os
from dotenv import load_dotenv
from pathlib import Path


env_path = Path(__file__).parent.parent / '.env'
load_dotenv(env_path)

#C1001: Akşamları Wi-Fi yavaş
#C1002: İnternet sık sık kopuyor
#C1003: Fatura sonrası internet hiç yok
#C1004: Online oyunlarda ping çok yüksek
#C1005: Akşam saatlerinde hız çok düşüyor
#C1006: Hız 20'yi geçmiyor
#C1007: Modem ısınıp reset atıyor, internet kopuyor
#C1008: Upload hızı çok düşük
#C1009: Wi-Fi çekim gücü zayıf, odalarda hız düşüyor
#C1010: Modemi kapatıp açınca düzeliyor (bir süre sonra yine yavaşlıyor)
#C1011: İnternet tamamen kesik
#C1012: Modemde 5 GHz yok, hız 30'u geçmiyor

# Environment variables'dan API key'i oku
API_KEY = os.getenv("GEMINI_API_KEY")
if not API_KEY:
    raise ValueError("GEMINI_API_KEY environment variable is required. Please set it in .env file.")

MODEL = os.getenv("MODEL", "gemini-2.5-flash")

BASE_URL = os.getenv("BASE_URL", "http://127.0.0.1:8000")
TIMEOUT = float(os.getenv("TIMEOUT", "8.0"))

HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "9000"))
DEBUG = os.getenv("DEBUG", "False").lower() == "true"

PACKAGES = ['Fiber 50', 'Fiber 100', 'Fiber 200', 'VDSL 24', 'VDSL 50']
