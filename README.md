# AI Agent - Müşteri Hizmetleri Destek Sistemi

Bu proje, Gemini AI kullanarak müşteri hizmetleri sorgularını yanıtlayan bir sistem içerir.

## 📁 Proje Yapısı

```
ai_agent/
├── backend/          # Flask API sunucusu
│   ├── main.py       # Ana Flask uygulaması
│   ├── agent.py      # AI agent mantığı
│   ├── config.py     # Konfigürasyon
│   ├── session.py    # Oturum yönetimi
│   ├── tools.py      # AI fonksiyonları
│   ├── data.json     # Müşteri test verileri
│   └── requirements.txt
├── ui/               # Next.js frontend
│   ├── app/          # Next.js app router
│   ├── components/   # React bileşenleri
│   └── package.json
├── .env.example      # Örnek env dosyası
└── README.md
```

## Kurulum

### Backend Kurulumu

1. **Backend dizinine geçin:**
```bash
cd backend
```

2. **Bağımlılıkları yükleyin:**
```bash
pip install -r requirements.txt
```

3. **Environment dosyası ayarlayın:**
```bash
cp ../.env.example ../.env
```

4. **API Key'inizi ekleyin:**
   - [Google AI Studio](https://aistudio.google.com/app/apikey) adresinden API key alın
   - `.env` dosyasındaki `GEMINI_API_KEY` değerini güncelleyin

5. **Backend sunucusunu başlatın:**
```bash
python main.py
```

### Frontend Kurulumu

1. **UI dizinine geçin:**
```bash
cd ui
```

2. **Node.js bağımlılıklarını yükleyin:**
```bash
npm install
```

3. **Frontend sunucusunu başlatın:**
```bash
npm run dev
```

4. **Tarayıcıda açın:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:9000

## API Endpoints

- `POST /request/stream` - Stream modda yanıt (önerilen)
- `POST /request` - Tek seferlik yanıt
- `GET /health` - Sistem sağlık kontrolü
- `POST /session/new` - Yeni sohbet oturumu
- `GET /session/list` - Sohbet oturumları listesi

