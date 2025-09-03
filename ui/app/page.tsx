"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Plus, Send, MessageSquare, Trash2, Smile, User, Info, X, History, Clock, Settings } from "lucide-react"
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const API_BASE = "http://localhost:9000" 

interface Message {
  id: string
  content: string
  isUser: boolean
  timestamp: Date
}

interface Session {
  id: string
  name: string
  messages: Message[]
  lastActivity: Date
  customerId?: string
}

interface CustomerData {
  id: string
  ad_soyad: string
  konum: string
  iletisim: {
    gsm: string
  }
  hizmet: {
    tur: string
    paket: string
    down_mbps: number
    up_mbps: number
    durum: string
  }
  modem: {
    model: string
    uptime_saat: number
  }
  baglanti: {
    tercih: string
    cihaz_sayisi: number
    wifi_kalabalik: boolean
    rssi_dbm?: number
  }
  hiz_testi: {
    ortam: string
    download_mbps: number
    upload_mbps: number
    ping_ms: number | null
  }
  ag_durumu: {
    bolgesel_kesinti: boolean
    dsl_snr_db?: number
    dsl_atenuasyon_db?: number
    kopma_24s?: number
    cell_yogun?: boolean
    upload_profile_mismatch?: boolean
  }
  fatura?: {
    gecikme: boolean
  }
}

interface ToolHistoryItem {
  id: string
  tool: string
  params: any
  result: any
  timestamp: number
  time: string
}

export default function ChatbotInterface() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [customerIdInput, setCustomerIdInput] = useState("")
  const [showCustomerIdInput, setShowCustomerIdInput] = useState(true)
  const [showCustomerInfo, setShowCustomerInfo] = useState(false)
  const [customerData, setCustomerData] = useState<CustomerData | null>(null)
  const [loadingCustomerData, setLoadingCustomerData] = useState(false)
  const [showToolHistory, setShowToolHistory] = useState(false)
  const [toolHistory, setToolHistory] = useState<ToolHistoryItem[]>([])
  const [loadingToolHistory, setLoadingToolHistory] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const activeSession = sessions.find((s) => s.id === activeSessionId)

  const uuid = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    })
  }

  const msgCount = activeSession?.messages.length ?? 0
  useEffect(() => {
    scrollToBottom()
  }, [activeSessionId, msgCount])

  useEffect(() => {
    if (sessions.length > 0) {
      setShowCustomerIdInput(false)
    }
  }, [sessions.length])

  useEffect(() => {
  (async () => {
    try {
      const res = await fetch(`${API_BASE}/session/list`);
      if (!res.ok) return;
      const data = await res.json();
      const restored: Session[] = (data.sessions || []).map((s: any, i: number) => ({
        id: s?.session_id ? String(s.session_id) : uuid(),
        name: s?.title || "Yeni Sohbet",
        messages: [],
        lastActivity: new Date(),
        customerId: s?.customer_id || undefined,
      }));
      if (restored.length > 0) {
        setSessions(restored);
        setActiveSessionId(restored[0].id);
        setShowCustomerIdInput(false);
      }
    } catch {}
  })();
}, []);
  useEffect(() => {
    if (!activeSessionId) return;

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/session/${activeSessionId}/history`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        const msgs: Message[] = (data.history || []).map((h: any) => ({
          id: String(h.id || uuid()),
          content: String(h.content || ""),
          isUser: h.role === "user",
          timestamp: new Date((h.timestamp || Date.now()/1000) * 1000),
        }));

        setSessions(prev =>
          prev.map(s => s.id === activeSessionId ? { ...s, messages: msgs } : s)
        );
      } catch (e) {
      }
    })();

    return () => controller.abort();
  }, [activeSessionId]);

  useEffect(() => {
  const badSessions = sessions.filter(s => !s.id);
  const badMsgs = activeSession?.messages.filter(m => !m.id) || [];
  if (badSessions.length || badMsgs.length) {
    console.warn("Missing keys -> sessions:", badSessions, "messages:", badMsgs);
  }
}, [sessions, activeSessionId, activeSession?.messages]);

  const fetchCustomerData = async () => {
    if (!activeSession?.customerId) return

    setLoadingCustomerData(true)
    try {
      const response = await fetch(`${API_BASE}/customer/${activeSession.customerId}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const data = await response.json()
      if (data.customer && !data.customer.error) {
        setCustomerData(data.customer)
        setShowCustomerInfo(true)
      } else {
        console.error("Customer data error:", data.customer?.error)
      }
    } catch (error) {
      console.error("Failed to fetch customer data:", error)
    } finally {
      setLoadingCustomerData(false)
    }
  }


  const fetchSessionToolHistory = async (sessionId: string) => {
    setLoadingToolHistory(true);
    try {
      const response = await fetch(`${API_BASE}/session/${sessionId}/tool-history`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setToolHistory(data.history || []);
      setShowToolHistory(true);
    } catch (error) {
      console.error("Failed to fetch session tool history:", error);
    } finally {
      setLoadingToolHistory(false);
    }
  };

  const createNewSession = () => {
    setShowCustomerIdInput(true)
    setCustomerIdInput("")
  }

  const confirmNewSession = async () => {
  const raw = customerIdInput.trim().toUpperCase();
  if (!raw) return;

  // Müşteri ID "C" ile başlamalı; normalize edelim:
  const normalized = raw.startsWith("C") ? raw : `C${raw}`;

  try {
    const res = await fetch(`${API_BASE}/session/new`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // model göndermek istersen:
      body: JSON.stringify({ model: "gemini-2.5-flash", customer_id: normalized}),
    });

    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Session create failed: ${res.status} ${t}`);
    }

    const data = await res.json(); // { session_id, model }
    const backendSessionId = String(data.session_id);

    const newSession: Session = {
      id: backendSessionId,
      name: data.title,
      messages: [],
      lastActivity: new Date(),
      customerId: normalized,
    };

    setSessions(prev => [...prev, newSession]);
    setActiveSessionId(newSession.id);
    setShowCustomerIdInput(false);
    setCustomerIdInput("");
  } catch (err) {
    console.error("Session create error:", err);
    // UI’da küçük bir uyarı göstermek istersen burada set edebilirsin
  }
};


  const cancelCustomerIdInput = () => {
    if (sessions.length > 0) {
      setShowCustomerIdInput(false)
    }
    setCustomerIdInput("")
  }

  const deleteSession = async (sessionId: string) => {
    try {
      await fetch(`${API_BASE}/session/${sessionId}`, { method: "DELETE" });
    } catch (e) {
      console.warn("Session delete call failed (ignored):", e);
    }

    setSessions(prev => {
      const newSessions = prev.filter(s => s.id !== sessionId);
      if (newSessions.length === 0) {
        setShowCustomerIdInput(true);
        setActiveSessionId(null);
      }
      return newSessions;
    });

    if (activeSessionId === sessionId) {
      setActiveSessionId(prev => {
        const remaining = sessions.filter(s => s.id !== sessionId);
        return remaining.length > 0 ? remaining[0].id : null;
      });
    }
  };


  const sendMessage = async () => {
    if (!inputValue.trim() || !activeSession) return

    const userMessage: Message = {
      id: uuid(), // Use the existing uuid helper function
      content: inputValue,
      isUser: true,
      timestamp: new Date(),
    }

    setSessions((prev) =>
      prev.map((session) =>
        session.id === activeSessionId
          ? {
              ...session,
              messages: [...session.messages, userMessage],
              lastActivity: new Date(),
            }
          : session,
      ),
    )

    const currentQuestion = inputValue
    setInputValue("")
    setIsLoading(true)

    const botMessageId = uuid()

    try {
      console.log("[v0] Sending stream request to backend:", {
        question: currentQuestion,
        session_id: activeSessionId,
        customer_id: activeSession.customerId,
      })

      const response = await fetch(`${API_BASE}/request/stream`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Accept": "text/event-stream",
        },
        body: JSON.stringify({
          id: activeSession.customerId,
          question: currentQuestion,
          session_id: activeSession.id,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('Stream reader not available')
      }

      let accumulator = ""
      let botMessageAdded = false
      
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = new TextDecoder().decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              if (data.type === 'chunk') {
                accumulator += data.content
                
                // İlk chunk geldiğinde bot mesajını ekle
                if (!botMessageAdded) {
                  const botMessage: Message = {
                    id: botMessageId,
                    content: accumulator,
                    isUser: false,
                    timestamp: new Date(),
                  }

                  setSessions((prev) =>
                    prev.map((session) =>
                      session.id === activeSessionId
                        ? {
                            ...session,
                            messages: [...session.messages, botMessage],
                            lastActivity: new Date(),
                          }
                        : session,
                    ),
                  )
                  botMessageAdded = true
                } else {
                  // Sonraki chunk'lar için bot mesajını güncelle
                  setSessions((prev) =>
                    prev.map((session) =>
                      session.id === activeSessionId
                        ? {
                            ...session,
                            messages: session.messages.map((msg) =>
                              msg.id === botMessageId
                                ? { ...msg, content: accumulator }
                                : msg
                            ),
                            lastActivity: new Date(),
                          }
                        : session,
                    ),
                  )
                }
              } else if (data.type === 'complete') {
                // Title güncelleme
                if (data.title) {
                  setSessions((prev) =>
                    prev.map((session) =>
                      session.id === activeSessionId
                        ? {
                            ...session,
                            name: data.title,
                          }
                        : session,
                    ),
                  )
                }
              } else if (data.type === 'error') {
                accumulator = data.content
                
                if (!botMessageAdded) {
                  const botMessage: Message = {
                    id: botMessageId,
                    content: accumulator,
                    isUser: false,
                    timestamp: new Date(),
                  }

                  setSessions((prev) =>
                    prev.map((session) =>
                      session.id === activeSessionId
                        ? {
                            ...session,
                            messages: [...session.messages, botMessage],
                            lastActivity: new Date(),
                          }
                        : session,
                    ),
                  )
                } else {
                  setSessions((prev) =>
                    prev.map((session) =>
                      session.id === activeSessionId
                        ? {
                            ...session,
                            messages: session.messages.map((msg) =>
                              msg.id === botMessageId
                                ? { ...msg, content: accumulator }
                                : msg
                            ),
                          }
                        : session,
                    ),
                  )
                }
              }
            } catch (e) {
              console.error('Error parsing SSE data:', e)
            }
          }
        }
      }

    } catch (error) {
      console.error("[v0] API Error:", error)

      let errorMessage = "Bağlantı hatası. Lütfen tekrar deneyin."

      if (error instanceof Error) {
        if (error.message.includes("fetch")) {
          errorMessage = "Backend sunucusuna bağlanılamıyor. Flask sunucusunun port 9000'de çalıştığından emin olun."
        } else if (error.message.includes("HTTP error")) {
          errorMessage = `Sunucu hatası: ${error.message}`
        }
      }

      // Hata mesajını bot mesajı olarak ekle
      const errorMsg: Message = {
        id: botMessageId,
        content: errorMessage,
        isUser: false,
        timestamp: new Date(),
      }

      setSessions((prev) =>
        prev.map((session) =>
          session.id === activeSessionId
            ? {
                ...session,
                messages: [...session.messages, errorMsg],
                lastActivity: new Date(),
              }
            : session,
        ),
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const handleCustomerIdKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      confirmNewSession()
    } else if (e.key === "Escape") {
      cancelCustomerIdInput()
    }
  }

  return (
    <div className="flex h-screen bg-[#1e1f22] overflow-hidden">
      {/* Sol Sidebar - Sessions */}
      <div className="w-80 bg-[#2b2d31] flex flex-col min-h-0">
        {/* Header with Logo */}
        <div className="p-4 flex flex-col">
          <div className="flex items-center justify-center mb-4">
            <img
              src="/marka.png" 
              alt="CellDesk AI" 
              style={{ width: '160px', height: 'auto' }}
            />
          </div>
          <Button onClick={createNewSession} className="flex-1 bg-[#5865f2] text-white hover:bg-[#4752c4] rounded-md">
            <Plus className="w-4 h-4 mr-2" />
            Yeni Sohbet
          </Button>
        </div>

        {showCustomerIdInput && (
          <div className="mx-4 mb-4 p-4 bg-[#404249] rounded-lg border border-[#5865f2]">
            <div className="flex items-center mb-3">
              <User className="w-4 h-4 mr-2 text-[#5865f2]" />
              <span className="text-sm font-medium text-white">Müşteri ID</span>
            </div>
            <Input
              value={customerIdInput}
              onChange={(e) => setCustomerIdInput(e.target.value)}
              onKeyPress={handleCustomerIdKeyPress}
              placeholder="Müşteri ID girin..."
              className="mb-3 bg-[#383a40] border-[#4f545c] text-white placeholder:text-[#87898c] focus-visible:ring-1 focus-visible:ring-[#5865f2]"
              autoFocus
            />
            <div className="flex gap-2">
              <Button
                onClick={confirmNewSession}
                disabled={!customerIdInput.trim()}
                className="flex-1 bg-[#5865f2] text-white hover:bg-[#4752c4] text-xs"
              >
                Başlat
              </Button>
              {sessions.length > 0 && (
                <Button
                  onClick={cancelCustomerIdInput}
                  variant="outline"
                  className="flex-1 border-[#4f545c] text-[#b5bac1] hover:bg-[#404249] text-xs bg-transparent"
                >
                  İptal
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Sessions List */}
        <ScrollArea className="flex-1 px-2 min-h-0">
          <div className="space-y-1">
            {sessions.length > 0 && (
              <div className="px-3 py-2 text-xs font-semibold text-[#b5bac1] uppercase tracking-wide">Sohbetler</div>
            )}
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`group flex items-center justify-between px-3 py-2 rounded-md cursor-pointer transition-colors ${
                  activeSessionId === session.id
                    ? "bg-[#404249] text-white"
                    : "hover:bg-[#35373c] text-[#b5bac1] hover:text-white"
                }`}
                onClick={() => setActiveSessionId(session.id)}
              >
                <div className="flex items-center min-w-0 flex-1">
                  <MessageSquare className="w-4 h-4 mr-3 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="truncate text-sm font-medium block">{session.name}</span>
                    {session.customerId && (
                      <span className="text-xs text-[#87898c] truncate block">ID: {session.customerId}</span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0 text-[#b5bac1] hover:text-white hover:bg-[#ed4245]"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteSession(session.id)
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Ana Chat Alanı */}
      <div className="flex-1 flex flex-col bg-[#313338] min-h-0">
        {!activeSession ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <img 
                  src="/marka.png" 
                  alt="CellDesk AI" 
                  style={{ width: '280px', height: 'auto' }} 
                />
              </div>
              <h2 className="text-2xl font-semibold text-white mb-3">CellDesk AI'ya Hoş Geldiniz</h2>
              <p className="text-[#87898c]">Müşteri destek asistanınız. Sohbete başlamak için müşteri ID'si girin</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="px-6 py-3 border-b border-[#1e1f22] bg-[#313338] shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <MessageSquare 
                    className="text-[#ffffff] w-6 h-6 mr-3"
                  />
                  <div>
                    <h1 className="text-lg font-semibold text-white">{activeSession?.name || "Sohbet"}</h1>
                    {activeSession?.customerId && (
                      <p className="text-sm text-[#87898c]">Müşteri ID: {activeSession.customerId}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeSession?.customerId && (
                    <Button
                      onClick={fetchCustomerData}
                      disabled={loadingCustomerData}
                      variant="ghost"
                      size="sm"
                      className="text-[#b5bac1] hover:text-white hover:bg-[#404249]"
                    >
                      {loadingCustomerData ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#5865f2] mr-2"></div>
                      ) : (
                        <Info className="w-4 h-4 mr-2" />
                      )}
                      Müşteri Bilgileri
                    </Button>
                  )}
                  <Button 
                    onClick={() => fetchSessionToolHistory(activeSessionId!)} 
                    className="bg-[#4f545c] text-white hover:bg-[#393c43] rounded-md"
                    disabled={loadingToolHistory || !activeSessionId}
                    size="sm"
                  >
                    {loadingToolHistory ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#5865f2]"></div>
                    ) : (
                      <History className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4 min-h-0">
              <div className="space-y-4">
                {activeSession?.messages.map((message) => (
                  <div 
                    key={message.id}
                    className={`flex ${message.isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[70%] px-4 py-3 rounded-2xl ${
                        message.isUser
                          ? "bg-[#5865f2] text-white rounded-br-md"
                          : "bg-[#2b2d31] text-[#dbdee1] rounded-bl-md"
                      }`}
                    >
                      {message.isUser ? (
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
                      ) : (
                        <div className="text-sm leading-relaxed prose prose-invert prose-sm max-w-none">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                              ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                              ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                              li: ({ children }) => <li className="ml-2">{children}</li>,
                              strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                              em: ({ children }) => <em className="italic">{children}</em>,
                              h1: ({ children }) => <h1 className="text-lg font-bold mb-2 text-white">{children}</h1>,
                              h2: ({ children }) => <h2 className="text-base font-semibold mb-2 text-white">{children}</h2>,
                              h3: ({ children }) => <h3 className="text-sm font-semibold mb-1 text-white">{children}</h3>,
                              code: ({ children }) => <code className="bg-[#1e1f22] px-1 py-0.5 rounded text-xs">{children}</code>,
                              blockquote: ({ children }) => <blockquote className="border-l-2 border-[#5865f2] pl-3 ml-2 italic">{children}</blockquote>,
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      )}
                      <p className={`text-xs mt-1 ${message.isUser ? "text-blue-100" : "text-[#949ba4]"}`}>
                        {message.timestamp.toLocaleTimeString("tr-TR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-[#2b2d31] text-[#dbdee1] px-4 py-3 rounded-2xl rounded-bl-md">
                      <div className="flex items-center space-x-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#5865f2]"></div>
                        <p className="text-sm">Yazıyor...</p>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input Area */}
            <div className="p-4 bg-[#313338] shrink-0">
              <div className="bg-[#383a40] rounded-lg flex items-center px-4 py-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-[#b5bac1] hover:text-white hover:bg-transparent mr-3"
                >
                  <Smile className="w-5 h-5" />
                </Button>
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Mesaj yazın..."
                  className="flex-1 bg-transparent border-none text-white placeholder:text-[#87898c] focus-visible:ring-0 focus-visible:ring-offset-0 px-0"
                  disabled={isLoading}
                />
                <Button
                  onClick={sendMessage}
                  disabled={!inputValue.trim() || isLoading}
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-[#b5bac1] hover:text-white hover:bg-[#5865f2] ml-3 rounded-full"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Müşteri Bilgileri Modal */}
      {showCustomerInfo && customerData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#2b2d31] rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-[#1e1f22] flex-shrink-0">
              <div className="flex items-center gap-4">
                <img 
                  src="/logo.png" 
                  alt="CellDesk AI" 
                  style={{ width: '32px', height: 'auto' }}
                  className="mr-2"
                />
                <h2 className="text-xl font-semibold text-white">Müşteri Bilgileri</h2>
                <Button
                  onClick={() => fetchSessionToolHistory(activeSessionId!)}
                  className="bg-[#4f545c] text-white hover:bg-[#393c43] rounded-md"
                  disabled={loadingToolHistory || !activeSessionId}
                  size="sm"
                >
                  {loadingToolHistory ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#5865f2]"></div>
                  ) : (
                    <History className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <Button
                onClick={() => setShowCustomerInfo(false)}
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-[#b5bac1] hover:text-white hover:bg-[#404249]"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6" style={{
              scrollbarWidth: 'thin',
              scrollbarColor: '#4f545c #2b2d31'
            }}>
              <div className="space-y-6">
                  {/* Temel Bilgiler */}
                  <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Temel Bilgiler</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Müşteri ID</p>
                      <p className="text-white font-medium">{customerData.id}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Ad Soyad</p>
                      <p className="text-white font-medium">{customerData.ad_soyad}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Konum</p>
                      <p className="text-white font-medium">{customerData.konum}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">GSM</p>
                      <p className="text-white font-medium">{customerData.iletisim.gsm}</p>
                    </div>
                  </div>
                </div>

                {/* Hizmet Bilgileri */}
                <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Hizmet Bilgileri</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Hizmet Türü</p>
                      <p className="text-white font-medium">{customerData.hizmet.tur}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Paket</p>
                      <p className="text-white font-medium">{customerData.hizmet.paket}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">İndirme Hızı</p>
                      <p className="text-white font-medium">{customerData.hizmet.down_mbps} Mbps</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Yükleme Hızı</p>
                      <p className="text-white font-medium">{customerData.hizmet.up_mbps} Mbps</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Durum</p>
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                        customerData.hizmet.durum === 'Aktif' 
                          ? 'bg-green-500/20 text-green-400' 
                          : 'bg-red-500/20 text-red-400'
                      }`}>
                        {customerData.hizmet.durum}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Modem Bilgileri */}
                <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Modem Bilgileri</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Model</p>
                      <p className="text-white font-medium">{customerData.modem.model}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Çalışma Süresi</p>
                      <p className="text-white font-medium">{customerData.modem.uptime_saat} saat</p>
                    </div>
                  </div>
                </div>

                {/* Bağlantı Bilgileri */}
                <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Bağlantı Bilgileri</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Tercih Edilen Bağlantı</p>
                      <p className="text-white font-medium">{customerData.baglanti.tercih}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Cihaz Sayısı</p>
                      <p className="text-white font-medium">{customerData.baglanti.cihaz_sayisi}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">WiFi Kalabalık</p>
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                        customerData.baglanti.wifi_kalabalik 
                          ? 'bg-yellow-500/20 text-yellow-400' 
                          : 'bg-green-500/20 text-green-400'
                      }`}>
                        {customerData.baglanti.wifi_kalabalik ? 'Evet' : 'Hayır'}
                      </span>
                    </div>
                    {customerData.baglanti.rssi_dbm && (
                      <div>
                        <p className="text-sm text-[#87898c]">Sinyal Gücü</p>
                        <p className="text-white font-medium">{customerData.baglanti.rssi_dbm} dBm</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hız Testi */}
                <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Son Hız Testi</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Test Ortamı</p>
                      <p className="text-white font-medium">{customerData.hiz_testi.ortam}</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">İndirme Hızı</p>
                      <p className="text-white font-medium">{customerData.hiz_testi.download_mbps} Mbps</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Yükleme Hızı</p>
                      <p className="text-white font-medium">{customerData.hiz_testi.upload_mbps} Mbps</p>
                    </div>
                    <div>
                      <p className="text-sm text-[#87898c]">Ping</p>
                      <p className="text-white font-medium">
                        {customerData.hiz_testi.ping_ms ? `${customerData.hiz_testi.ping_ms} ms` : 'Ölçülemedi'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ağ Durumu */}
                <div className="bg-[#313338] rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Ağ Durumu</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-[#87898c]">Bölgesel Kesinti</p>
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                        customerData.ag_durumu.bolgesel_kesinti 
                          ? 'bg-red-500/20 text-red-400' 
                          : 'bg-green-500/20 text-green-400'
                      }`}>
                        {customerData.ag_durumu.bolgesel_kesinti ? 'Var' : 'Yok'}
                      </span>
                    </div>
                    {customerData.ag_durumu.dsl_snr_db && (
                      <div>
                        <p className="text-sm text-[#87898c]">DSL SNR</p>
                        <p className="text-white font-medium">{customerData.ag_durumu.dsl_snr_db} dB</p>
                      </div>
                    )}
                    {customerData.ag_durumu.kopma_24s && (
                      <div>
                        <p className="text-sm text-[#87898c]">24s Kopma</p>
                        <p className="text-white font-medium">{customerData.ag_durumu.kopma_24s}</p>
                      </div>
                    )}
                    {customerData.ag_durumu.cell_yogun && (
                      <div>
                        <p className="text-sm text-[#87898c]">Hücre Yoğunluğu</p>
                        <span className="bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded text-xs font-medium">
                          Yoğun
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Fatura Bilgisi */}
                {customerData.fatura && (
                  <div className="bg-[#313338] rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-white mb-3">Fatura Durumu</h3>
                    <div>
                      <p className="text-sm text-[#87898c]">Ödeme Durumu</p>
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                        customerData.fatura.gecikme 
                          ? 'bg-red-500/20 text-red-400' 
                          : 'bg-green-500/20 text-green-400'
                      }`}>
                        {customerData.fatura.gecikme ? 'Gecikmiş Ödeme' : 'Güncel'}
                      </span>
                    </div>
                  </div>
                )}
                </div>
            </div>
          </div>
        </div>
      )}

      {/* Tool Geçmişi Modal */}
      {showToolHistory && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#2b2d31] rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-[#1e1f22] flex-shrink-0">
              <div className="flex items-center gap-3">
                <img 
                  src="/logo.png" 
                  alt="CellDesk AI" 
                  style={{ width: '32px', height: 'auto' }}
                />
                <h2 className="text-xl font-semibold text-white">Tool Geçmişi</h2>
              </div>
              <Button
                onClick={() => setShowToolHistory(false)}
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-[#b5bac1] hover:text-white hover:bg-[#404249]"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6" style={{
              scrollbarWidth: 'thin',
              scrollbarColor: '#4f545c #2b2d31'
            }}>
              {loadingToolHistory ? (
                <div className="flex justify-center items-center h-40">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5865f2]"></div>
                </div>
              ) : (
                <div className="space-y-4">
                  {toolHistory.length === 0 ? (
                    <div className="text-center py-8">
                      <Settings className="w-12 h-12 mx-auto mb-4 text-[#5865f2]" />
                      <p className="text-[#87898c]">Henüz kaydedilmiş tool çağrısı yok.</p>
                    </div>
                  ) : (
                    toolHistory.map((item) => (
                      <div key={item.id} className="bg-[#313338] rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-2">
                            <Settings className="w-5 h-5 text-[#5865f2]" />
                            <h3 className="text-lg font-semibold text-white">{item.tool}</h3>
                          </div>
                          <div className="flex items-center text-[#87898c] text-sm">
                            <Clock className="w-3.5 h-3.5 mr-1" />
                            {item.time}
                          </div>
                        </div>
                        
                        <div className="mb-3">
                          <p className="text-sm text-[#87898c] mb-1">Parametreler:</p>
                          <pre className="bg-[#2b2d31] p-2 rounded text-xs text-[#dbdee1] overflow-x-auto">
                            {JSON.stringify(item.params, null, 2)}
                          </pre>
                        </div>
                        
                        <div>
                          <p className="text-sm text-[#87898c] mb-1">Sonuç:</p>
                          <pre className="bg-[#2b2d31] p-2 rounded text-xs text-[#dbdee1] overflow-x-auto">
                            {JSON.stringify(item.result, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
