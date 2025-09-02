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

API_KEY = "AIzaSyCG4GBSxajSyWSZfA_WgqZbya4FD5pgL8I"
MODEL = "gemini-2.5-flash"

BASE_URL = "http://127.0.0.1:8000"
TIMEOUT = 8.0

HOST = "0.0.0.0"
PORT = 9000
DEBUG = False

PACKAGES = ['Fiber 50', 'Fiber 100', 'Fiber 200', 'VDSL 24', 'VDSL 50']
