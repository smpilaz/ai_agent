# AI Agent - Müşteri Hizmetleri Destek Sistemi

Bu proje, Gemini AI kullanarak müşteri hizmetleri sorgularını yanıtlayan bir sistem içerir.

## Kurulum

### 1. Bağımlılıkları Yükleyin
```bash
pip install -r requirements.txt
```

### 2. Environment Dosyası Ayarlayın
1. `.env.example` dosyasını `.env` olarak kopyalayın
2. `.env` dosyasındaki `GEMINI_API_KEY` değerini kendi API anahtarınızla değiştirin

```bash
cp .env.example .env
```

### 3. API Key Alın
1. [Google AI Studio](https://aistudio.google.com/app/apikey) adresine gidin
2. Yeni bir API key oluşturun
3. Bu key'i `.env` dosyasına ekleyin

### 4. Uygulamayı Çalıştırın
```bash
python main.py
```

## API Endpoints

- `POST /request/stream` - Stream modda yanıt (önerilen)
- `POST /request` - Tek seferlik yanıt
- `GET /health` - Sistem sağlık kontrolü
- `POST /session/new` - Yeni sohbet oturumu
- `GET /session/list` - Sohbet oturumları listesi

## Stream Modu

Sistem gerçek zamanlı yanıt verme (streaming) desteği içerir. Frontend bu özelliği kullanarak kullanıcıya anlık yanıt görünümü sağlar.
