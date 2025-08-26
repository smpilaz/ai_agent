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

from google import genai
import json

client = genai.Client(api_key="AIzaSyCG4GBSxajSyWSZfA_WgqZbya4FD5pgL8I")
id = input("Müşteri ID'si: ")
question = input("Müşteri şikayeti nedir: ")

with open("data.json", "r", encoding="utf-8") as f:
    data = json.load(f)

customers = data.get("musteriler", [])
customer = None
for m in customers:
    if m.get("id") == id:
        customer = m
        break
customer_data = json.dumps(customer, ensure_ascii=False, indent=2)


response = client.models.generate_content(
    model="gemini-2.5-flash", contents=f"{customer_data}\n\n Bu dataya sahip bir müşterinin altta verilen sorununun sebebini tahmin et özet bir şekilde bana açıkla \n\n{question}"
)
print(response.text)
