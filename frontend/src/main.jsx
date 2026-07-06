import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, ArrowLeft, Bot, Brain, FileText, Languages, Loader2, MessageCircle, Mic, Scale, Send, ShieldCheck, Sparkles, Square, UploadCloud, X } from "lucide-react";
import { analyzePdf, askQuestion, explainLike15 } from "./services/api";
import "./styles.css";

const STORAGE_KEY = "nyayaai-session";

const starterPrompts = [
  "What are my rights?",
  "What are the risks?",
  "Explain this in Bengali.",
  "Summarize this agreement.",
];

function loadStoredSession() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
}

function App() {
  const [route, setRoute] = useState(() => window.location.pathname);
  const [session, setSession] = useState(loadStoredSession);
  const [chatHistory, setChatHistory] = useState([]);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (session) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  }, [session]);

  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setRoute(path);
  };

  const appState = useMemo(
    () => ({ session, setSession, chatHistory, setChatHistory, navigate }),
    [session, chatHistory]
  );

  if (route === "/analysis") {
    return <AnalysisPage {...appState} />;
  }

  if (route === "/chat") {
    return <ChatPage {...appState} />;
  }

  return <UploadPage {...appState} />;
}

function Navbar({ navigate, hasDocument }) {
  return (
    <nav className="navbar">
      <button className="brand" onClick={() => navigate("/")}>
        <span className="brand-mark"><Scale size={22} /></span>
        <span>NyayaAI</span>
      </button>
      <div className="nav-actions">
        {hasDocument && (
          <button className="ghost-btn" onClick={() => navigate("/analysis")}>
            <FileText size={18} /> Analysis
          </button>
        )}
        <button className="primary-btn" onClick={() => navigate("/chat")}>
          <Bot size={18} /> AI Chatbot
        </button>
      </div>
    </nav>
  );
}

function UploadPage({ session, setSession, navigate }) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please upload a PDF legal document.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await analyzePdf(file);
      setSession(result);
      navigate("/analysis");
    } catch (err) {
      setError(err.message || "Could not analyze the document.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell">
      <Navbar navigate={navigate} hasDocument={Boolean(session)} />
      <section className="hero-grid">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={16} /> AI legal clarity for citizens</div>
          <h1>Understand Legal Documents in Your Own Language</h1>
          <p>Upload legal notices, agreements, FIRs and court documents and get simple AI-powered explanations.</p>
          <div className="trust-row">
            <span><ShieldCheck size={16} /> Plain-language summaries</span>
            <span><Languages size={16} /> English, हिन्दी, বাংলা</span>
            <span><MessageCircle size={16} /> Chat with your document</span>
          </div>
        </div>

        <div
          className={`upload-panel ${dragging ? "is-dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFile(event.dataTransfer.files?.[0]);
          }}
        >
          <div className="upload-orbit">
            {loading ? <Loader2 className="spin" size={42} /> : <UploadCloud size={42} />}
          </div>
          <h2>{loading ? "Analyzing your document" : "Drag and drop PDF upload"}</h2>
          <p>{loading ? "NyayaAI is extracting clauses, risks, rights, dates, and translations." : "Drop a text-based PDF here or choose one from your computer."}</p>
          <label className="file-btn">
            Select PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={loading}
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
          </label>
          {error && <div className="error-banner">{error}</div>}
        </div>
      </section>
    </main>
  );
}

function AnalysisPage({ session, navigate }) {
  const [activeLanguage, setActiveLanguage] = useState("english");
  const [teenExplanation, setTeenExplanation] = useState("");
  const [loadingTeen, setLoadingTeen] = useState(false);
  const [error, setError] = useState("");

  if (!session?.analysis) {
    return <EmptyState navigate={navigate} message="Upload a PDF first to see the analysis." />;
  }

  const { analysis } = session;
  const translations = analysis.translations || {};

  const loadTeenExplanation = async () => {
    setError("");
    setLoadingTeen(true);
    try {
      const result = await explainLike15(session.document_id);
      setTeenExplanation(result.explanation);
    } catch (err) {
      setError(err.message || "Could not generate a simpler explanation.");
    } finally {
      setLoadingTeen(false);
    }
  };

  return (
    <main className="app-shell">
      <Navbar navigate={navigate} hasDocument />
      <section className="page-header">
        <div>
          <button className="back-link" onClick={() => navigate("/")}>
            <ArrowLeft size={16} /> Upload another
          </button>
          <h1>Document Analysis</h1>
          <p>{session.filename} · {session.character_count?.toLocaleString()} extracted characters</p>
        </div>
        <button className="primary-btn" onClick={() => navigate("/chat")}>
          <MessageCircle size={18} /> Chat with document
        </button>
      </section>

      <section className="analysis-grid">
        <SummaryPanel title="Document Summary" icon={<Brain size={20} />}>
          <p>{analysis.executive_summary}</p>
        </SummaryPanel>

        <SummaryPanel title="Language Translation" icon={<Languages size={20} />}>
          <div className="tabs">
            <button className={activeLanguage === "english" ? "active" : ""} onClick={() => setActiveLanguage("english")}>English</button>
            <button className={activeLanguage === "hindi" ? "active" : ""} onClick={() => setActiveLanguage("hindi")}>हिन्दी</button>
            <button className={activeLanguage === "bengali" ? "active" : ""} onClick={() => setActiveLanguage("bengali")}>বাংলা</button>
          </div>
          <p className="translated-text">{translations[activeLanguage] || analysis.simplified_explanation}</p>
        </SummaryPanel>
      </section>

      <section className="content-section">
        <SectionTitle title="Important Clauses" />
        <CardGrid items={analysis.important_clauses} empty="No important clauses were found." />
      </section>

      <section className="content-section">
        <SectionTitle title="Risky Clauses" warning />
        <CardGrid items={analysis.risky_clauses} variant="risk" empty="No risky clauses were highlighted." />
      </section>

      <section className="split-sections">
        <ListPanel title="Citizen Rights" items={analysis.citizen_rights} />
        <ListPanel title="Responsibilities" items={analysis.responsibilities} />
        <ListPanel title="Important Dates" items={(analysis.important_dates || []).map((item) => typeof item === "string" ? item : `${item.date}: ${item.meaning}`)} />
      </section>

      <section className="teen-panel">
        <div>
          <h2>Explain Like I'm 15</h2>
          <p>Turn the document into very simple everyday language.</p>
        </div>
        <button className="primary-btn" onClick={loadTeenExplanation} disabled={loadingTeen}>
          {loadingTeen ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
          Explain Like I'm 15
        </button>
        {teenExplanation && <p className="teen-output">{teenExplanation}</p>}
        {error && <div className="error-banner">{error}</div>}
      </section>

      <p className="disclaimer">{analysis.disclaimer}</p>
    </main>
  );
}

function ChatPage({ session, chatHistory, setChatHistory, navigate }) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [voiceState, setVoiceState] = useState("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [cancelArmed, setCancelArmed] = useState(false);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const pointerRef = useRef({ x: 0, startedAt: 0 });
  const cancelledRef = useRef(false);

  const sendMessage = async (content = message) => {
    const text = content.trim();
    if (!text) return;

    const nextHistory = [...chatHistory, { role: "user", content: text }];
    setChatHistory(nextHistory);
    setMessage("");
    setLoading(true);
    setError("");

    try {
      const result = await askQuestion(session.document_id, text, chatHistory);
      setChatHistory([...nextHistory, { role: "assistant", content: result.answer }]);
    } catch (err) {
      setError(err.message || "NyayaAI could not answer right now.");
      setChatHistory(nextHistory);
    } finally {
      setLoading(false);
    }
  };

  const clearRecordingTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const resetVoiceRecorder = () => {
    clearRecordingTimer();
    recognitionRef.current = null;
    setVoiceState("idle");
    setRecordingSeconds(0);
    setCancelArmed(false);
  };

  const voiceErrorMessage = (code) => {
    if (code === "not-allowed" || code === "service-not-allowed") {
      return "Microphone access was blocked. Allow microphone access in your browser and try again.";
    }
    if (code === "no-speech") {
      return "I couldn't hear any speech. Please try recording again.";
    }
    if (code === "audio-capture") {
      return "No microphone was found. Check your microphone and try again.";
    }
    if (code === "network") {
      return "The browser could not reach its speech service. Check your internet connection and try Chrome or Edge.";
    }
    if (code === "language-not-supported") {
      return "Your browser does not support speech recognition for its current language. Try Chrome or Edge with English (India).";
    }
    return "Voice recognition failed. Please try again or type your question.";
  };

  const microphoneAccessError = (errorName) => {
    if (errorName === "NotAllowedError" || errorName === "SecurityError") {
      return "Microphone access was blocked. Click the site permissions icon, allow microphone access, then try again.";
    }
    if (errorName === "NotFoundError") {
      return "No microphone was found. Connect or enable a microphone and try again.";
    }
    if (errorName === "NotReadableError" || errorName === "AbortError") {
      return "Your microphone is busy or unavailable. Close other apps using it and try again.";
    }
    return "The microphone could not start. Check your browser and Windows microphone permissions.";
  };

  const startVoiceRecording = async () => {
    if (loading || voiceState !== "idle") return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice messages are not supported in this browser. Try the latest Chrome or Edge.");
      return;
    }

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Microphone access requires HTTPS or localhost. Open NyayaAI in Chrome or Edge using localhost.");
      return;
    }

    setError("");
    setVoiceState("starting");
    cancelledRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      setVoiceState("idle");
      setError(microphoneAccessError(error?.name));
      return;
    }

    let transcript = "";
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = ["en-IN", "hi-IN", "bn-IN"].includes(navigator.language)
      ? navigator.language
      : "en-IN";

    recognition.onstart = () => {
      setVoiceState("recording");
      setRecordingSeconds(0);
      const startedAt = Date.now();
      clearRecordingTimer();
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 250);
    };

    recognition.onresult = (event) => {
      transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();
    };

    recognition.onerror = (event) => {
      if (cancelledRef.current || event.error === "aborted") return;
      setError(voiceErrorMessage(event.error));
      cancelledRef.current = true;
      resetVoiceRecorder();
    };

    recognition.onend = () => {
      clearRecordingTimer();
      recognitionRef.current = null;

      if (cancelledRef.current) {
        resetVoiceRecorder();
        return;
      }

      const spokenText = transcript.trim();
      if (!spokenText) {
        setError("I couldn't hear any speech. Please try recording again.");
        resetVoiceRecorder();
        return;
      }

      setVoiceState("transcribing");
      setRecordingSeconds(0);
      window.setTimeout(() => {
        setVoiceState("idle");
        sendMessage(spokenText);
      }, 350);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      resetVoiceRecorder();
      setError("The microphone could not start. Please try again.");
    }
  };

  const stopVoiceRecording = () => {
    if (!recognitionRef.current) return;
    clearRecordingTimer();
    setVoiceState("transcribing");
    recognitionRef.current.stop();
  };

  const cancelVoiceRecording = () => {
    cancelledRef.current = true;
    clearRecordingTimer();
    recognitionRef.current?.abort();
    resetVoiceRecorder();
  };

  const handleMicPointerDown = (event) => {
    event.preventDefault();
    pointerRef.current = { x: event.clientX, startedAt: Date.now() };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startVoiceRecording();
  };

  const handleMicPointerMove = (event) => {
    if (!recognitionRef.current) return;
    setCancelArmed(event.clientX - pointerRef.current.x < -90);
  };

  const handleMicPointerUp = (event) => {
    if (!recognitionRef.current) return;
    const heldFor = Date.now() - pointerRef.current.startedAt;
    const slidLeft = event.clientX - pointerRef.current.x < -90;

    if (slidLeft) {
      cancelVoiceRecording();
    } else if (heldFor >= 500) {
      stopVoiceRecording();
    }
    setCancelArmed(false);
  };

  useEffect(() => () => {
    cancelledRef.current = true;
    recognitionRef.current?.abort();
    clearRecordingTimer();
  }, []);

  const formatRecordingTime = (seconds) => {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
    const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${remainingSeconds}`;
  };

  if (!session?.document_id) {
    return <EmptyState navigate={navigate} message="Upload a legal PDF before starting a document chat." />;
  }

  return (
    <main className="app-shell">
      <Navbar navigate={navigate} hasDocument />
      <section className="chat-layout">
        <aside className="chat-side">
          <button className="back-link" onClick={() => navigate("/analysis")}>
            <ArrowLeft size={16} /> Back to analysis
          </button>
          <h1>AI Chat</h1>
          <p>Ask about the uploaded document or general legal awareness.</p>
          <div className="prompt-list">
            {starterPrompts.map((prompt) => (
              <button key={prompt} onClick={() => sendMessage(prompt)} disabled={loading}>
                {prompt}
              </button>
            ))}
          </div>
        </aside>

        <section className="chat-panel">
          <div className="messages">
            {chatHistory.length === 0 && (
              <div className="assistant-empty">
                <Bot size={28} />
                <p>Ask what a clause means, what risks matter, or what rights the document mentions.</p>
              </div>
            )}
            {chatHistory.map((item, index) => (
              <div className={`message ${item.role}`} key={`${item.role}-${index}`}>
                <p>{item.content}</p>
              </div>
            ))}
            {loading && <div className="message assistant"><p>Thinking...</p></div>}
          </div>
          {error && <div className="error-banner">{error}</div>}
          <form
            className={`chat-input ${voiceState === "recording" ? "is-recording" : ""}`}
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            {voiceState === "recording" ? (
              <div className={`voice-recording ${cancelArmed ? "cancel-armed" : ""}`}>
                <span className="recording-dot" />
                <strong>{formatRecordingTime(recordingSeconds)}</strong>
                <span className="voice-wave" aria-hidden="true">
                  {Array.from({ length: 12 }).map((_, index) => <i key={index} />)}
                </span>
                <span className="slide-hint">{cancelArmed ? "Release to cancel" : "Slide left to cancel"}</span>
                <button type="button" className="cancel-recording" onClick={cancelVoiceRecording} aria-label="Cancel voice recording">
                  <X size={18} /> Cancel
                </button>
              </div>
            ) : (
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={voiceState === "starting" ? "Requesting microphone access..." : voiceState === "transcribing" ? "Converting speech to text..." : "Ask NyayaAI about this document..."}
                disabled={loading || voiceState === "starting" || voiceState === "transcribing"}
              />
            )}

            {message.trim() && voiceState === "idle" ? (
              <button className="primary-btn icon-btn input-action" disabled={loading} type="submit" aria-label="Send message" title="Send message">
                <Send size={18} />
              </button>
            ) : voiceState === "starting" || voiceState === "transcribing" ? (
              <button className="primary-btn icon-btn input-action" disabled type="button" aria-label={voiceState === "starting" ? "Requesting microphone access" : "Converting speech to text"}>
                <Loader2 className="spin" size={19} />
              </button>
            ) : (
              <button
                className={`primary-btn icon-btn input-action ${voiceState === "recording" ? "recording-button" : "microphone-button"}`}
                disabled={loading}
                type="button"
                onPointerDown={voiceState === "recording" ? stopVoiceRecording : handleMicPointerDown}
                onPointerMove={handleMicPointerMove}
                onPointerUp={handleMicPointerUp}
                onPointerCancel={cancelVoiceRecording}
                aria-label={voiceState === "recording" ? "Stop recording" : "Record voice message"}
                title={voiceState === "recording" ? "Stop recording" : "Tap to record, tap again to send, or hold and release"}
              >
                {voiceState === "recording" ? <Square size={17} fill="currentColor" /> : <Mic size={20} />}
              </button>
            )}
          </form>
        </section>
      </section>
    </main>
  );
}

function SummaryPanel({ title, icon, children }) {
  return (
    <article className="summary-panel">
      <div className="panel-title">{icon}<h2>{title}</h2></div>
      {children}
    </article>
  );
}

function SectionTitle({ title, warning }) {
  return (
    <div className="section-title">
      {warning ? <AlertTriangle size={20} /> : <FileText size={20} />}
      <h2>{title}</h2>
    </div>
  );
}

function CardGrid({ items = [], variant = "default", empty }) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <div className="card-grid">
      {items.map((item, index) => (
        <article className={`info-card ${variant}`} key={index}>
          <h3>{item.title || item.date || `Item ${index + 1}`}</h3>
          {item.risk_level && <span className="risk-pill">{item.risk_level}</span>}
          <p>{item.explanation || item.meaning || item.source_hint || item}</p>
          {item.source_hint && <small>{item.source_hint}</small>}
        </article>
      ))}
    </div>
  );
}

function ListPanel({ title, items = [] }) {
  return (
    <article className="list-panel">
      <h2>{title}</h2>
      {items.length ? (
        <ul>
          {items.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
      ) : (
        <p className="muted">Nothing specific was found.</p>
      )}
    </article>
  );
}

function EmptyState({ navigate, message }) {
  return (
    <main className="app-shell">
      <Navbar navigate={navigate} hasDocument={false} />
      <section className="empty-state">
        <FileText size={42} />
        <h1>No document loaded</h1>
        <p>{message}</p>
        <button className="primary-btn" onClick={() => navigate("/")}>Upload PDF</button>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
