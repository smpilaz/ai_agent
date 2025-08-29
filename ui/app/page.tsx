"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Plus, Send, MessageSquare, Trash2, Smile, User } from "lucide-react"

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

export default function ChatbotInterface() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [customerIdInput, setCustomerIdInput] = useState("")
  const [showCustomerIdInput, setShowCustomerIdInput] = useState(true)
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
          id: String(h.id),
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

    const safeId = (typeof crypto !== "undefined" && "randomUUID" in crypto)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`;

    const userMessage: Message = {
      id: safeId,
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

    setInputValue("")
    setIsLoading(true)

    try {
      console.log("[v0] Sending request to backend:", {
        question: inputValue,
        session_id: activeSessionId,
        customer_id: activeSession.customerId,
      })

      const response = await fetch(`${API_BASE}/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeSession.customerId,
          question: inputValue,
          session_id: activeSession.id,
        }),
      });

      console.log("[v0] Response status:", response.status)
      console.log("[v0] Response headers:", response.headers)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const contentType = response.headers.get("content-type")
      if (!contentType || !contentType.includes("application/json")) {
        const textResponse = await response.text()
        console.log("[v0] Non-JSON response received:", textResponse)
        throw new Error("Backend returned non-JSON response. Check if Flask server is running on port 5000.")
      }

      const data = await response.json()
      console.log("[v0] Backend response:", data)

      const botId = (typeof crypto !== "undefined" && "randomUUID" in crypto)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

      const botMessage: Message = {
        id: botId,
        content: data.answer || "Üzgünüm, bir hata oluştu.",
        isUser: false,
        timestamp: new Date(),
      }

      setSessions((prev) =>
        prev.map((session) =>
          session.id === activeSessionId
            ? {
                ...session,
                name: data.title,
                messages: [...session.messages, botMessage],
                lastActivity: new Date(),
              }
            : session,
        ),
      )
    } catch (error) {
      console.error("[v0] API Error:", error)

      let errorMessage = "Bağlantı hatası. Lütfen tekrar deneyin."

      if (error instanceof Error) {
        if (error.message.includes("fetch")) {
          errorMessage = "Backend sunucusuna bağlanılamıyor. Flask sunucusunun port 5000'de çalıştığından emin olun."
        } else if (error.message.includes("non-JSON")) {
          errorMessage = "Backend sunucusu yanlış yanıt döndürüyor. Flask sunucusunu kontrol edin."
        } else if (error.message.includes("HTTP error")) {
          errorMessage = `Sunucu hatası: ${error.message}`
        }
      }

      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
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
        {/* Header */}
        <div className="p-4">
          <Button onClick={createNewSession} className="w-full bg-[#5865f2] text-white hover:bg-[#4752c4] rounded-md">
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
            {sessions.map((session,i) => (
              <div
                key={session.id ?? `session-${i}`}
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
              <MessageSquare className="w-16 h-16 mx-auto mb-4 text-[#5865f2]" />
              <h2 className="text-xl font-semibold text-white mb-2">Hoş Geldiniz</h2>
              <p className="text-[#87898c]">Sohbete başlamak için müşteri ID'si girin</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="px-6 py-3 border-b border-[#1e1f22] bg-[#313338] shrink-0">
              <div className="flex items-center">
                <MessageSquare className="w-5 h-5 mr-3 text-[#b5bac1]" />
                <div>
                  <h1 className="text-lg font-semibold text-white">{activeSession?.name || "Sohbet"}</h1>
                  {activeSession?.customerId && (
                    <p className="text-sm text-[#87898c]">Müşteri ID: {activeSession.customerId}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4 min-h-0">
              <div className="space-y-4">
                {activeSession?.messages.map((message,i) => (
                  <div key={message.id ?? `msg-${i}`}  className={`flex ${message.isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[70%] px-4 py-3 rounded-2xl ${
                        message.isUser
                          ? "bg-[#5865f2] text-white rounded-br-md"
                          : "bg-[#2b2d31] text-[#dbdee1] rounded-bl-md"
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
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
    </div>
  )
}
