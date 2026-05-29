import './App.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// ─── Interview question bank (grouped by difficulty) ───────────────────────────
const QUESTIONS_BY_DIFFICULTY = {
  easy: [
    {
      id: 'e1',
      category: 'Technical',
      question: 'What is the purpose of semantic HTML in web development?',
      keywords: ['semantic', 'accessibility', 'structure', 'meaning'],
    },
    {
      id: 'e2',
      category: 'Behavioral',
      question: 'Tell me about a time you collaborated successfully on a team project.',
      keywords: ['team', 'communication', 'collaboration', 'goal'],
    },
    {
      id: 'e3',
      category: 'Technical',
      question: 'What problem does responsive design solve?',
      keywords: ['screen', 'mobile', 'layout', 'device'],
    },
  ],
  medium: [
    {
      id: 'm1',
      category: 'Technical',
      question: 'Explain state management in React and when local state is enough.',
      keywords: ['state', 'react', 'component', 'update'],
    },
    {
      id: 'm2',
      category: 'Technical',
      question: 'How does useEffect help with side effects in React applications?',
      keywords: ['useeffect', 'side effect', 'dependency', 'lifecycle'],
    },
    {
      id: 'm3',
      category: 'Problem Solving',
      question: 'How would you debug a production bug that only happens for some users?',
      keywords: ['logs', 'reproduce', 'monitor', 'isolate'],
    },
  ],
  hard: [
    {
      id: 'h1',
      category: 'Technical',
      question: 'How would you optimize a React app that re-renders too often?',
      keywords: ['memo', 'performance', 'rerender', 'profiling'],
    },
    {
      id: 'h2',
      category: 'System Design',
      question: 'Describe trade-offs between server-side rendering and client-side rendering.',
      keywords: ['ssr', 'csr', 'seo', 'performance'],
    },
    {
      id: 'h3',
      category: 'Problem Solving',
      question: 'How would you design a resilient frontend for flaky APIs?',
      keywords: ['fallback', 'cache', 'retry', 'graceful'],
    },
  ],
};

const ORDERED_LEVELS = ['easy', 'medium', 'hard'];
const TOTAL_QUESTIONS = 8;
const TIME_PER_QUESTION = 45;
const BASE_POINTS = { easy: 10, medium: 15, hard: 20 };
const BONUS_POINTS = { good: 8, okay: 3, weak: 0 };
const PENALTY_POINTS = { weak: 5, timeout: 10 };
const LOADING_DURATION_MS = 2800;

const LANDING_FEATURES = [
  { icon: '🧠', title: 'Adaptive AI Interviews', desc: 'Difficulty adjusts in real time based on your answer quality.' },
  { icon: '🎙️', title: 'Voice Answers', desc: 'Speak naturally with live transcription powered by your browser.' },
  { icon: '📄', title: 'Resume Intelligence', desc: 'Upload your resume and personalize your interview journey.' },
  { icon: '📊', title: 'Hiring Analytics', desc: 'Get skill breakdowns, readiness scores, and AI recommendations.' },
];

const HERO_PHRASES = [
  'Hire smarter with AI-powered interviews.',
  'Practice like a real FAANG hiring loop.',
  'Turn mock interviews into job offers.',
];

// ─── Utility helpers ───────────────────────────────────────────────────────────
function normalizeAnswer(text) {
  return text.toLowerCase().trim();
}

function evaluateAnswer(answer, questionConfig) {
  const normalized = normalizeAnswer(answer);
  const wordCount = normalized.length === 0 ? 0 : normalized.split(/\s+/).length;
  const keywordMatches = questionConfig.keywords.reduce((count, keyword) => {
    return normalized.includes(keyword) ? count + 1 : count;
  }, 0);

  if (wordCount >= 18 && keywordMatches >= 2) return 'good';
  if (wordCount >= 10 && keywordMatches >= 1) return 'okay';
  return 'weak';
}

function getNextDifficulty(currentDifficulty, quality) {
  const currentIndex = ORDERED_LEVELS.indexOf(currentDifficulty);
  if (quality === 'good') return ORDERED_LEVELS[Math.min(currentIndex + 1, ORDERED_LEVELS.length - 1)];
  if (quality === 'weak') return ORDERED_LEVELS[Math.max(currentIndex - 1, 0)];
  return currentDifficulty;
}

function getQuestionForDifficulty(difficulty, usedIds) {
  const pool = QUESTIONS_BY_DIFFICULTY[difficulty];
  const available = pool.filter((item) => !usedIds.includes(item.id));
  if (available.length > 0) return available[Math.floor(Math.random() * available.length)];
  return pool[Math.floor(Math.random() * pool.length)];
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Simulated AI feedback after each answer (no backend). */
function generateAIFeedback(answer, quality, isTimeout) {
  const words = normalizeAnswer(answer).split(/\s+/).filter(Boolean).length;
  const base = isTimeout ? 35 : quality === 'good' ? 88 : quality === 'okay' ? 68 : 48;

  return {
    communication: clampScore(base + (words > 15 ? 8 : words > 8 ? 0 : -12)),
    technicalConfidence: clampScore(base + (quality === 'good' ? 10 : quality === 'okay' ? 2 : -15)),
    clarity: clampScore(base + (words > 12 ? 6 : -8)),
    problemSolving: clampScore(base + (quality === 'good' ? 12 : quality === 'okay' ? 4 : -10)),
    suggestions:
      isTimeout
        ? 'Structure answers with STAR format and keep an eye on the timer.'
        : quality === 'good'
        ? 'Excellent depth. Add metrics or business impact to stand out further.'
        : quality === 'okay'
        ? 'Include one concrete example and name the tools or patterns you used.'
        : 'Start with a clear definition, then explain steps and trade-offs briefly.',
    summary: isTimeout
      ? 'Response timed out. Focus on concise opening statements.'
      : quality === 'good'
      ? 'Strong signal. Your answer shows confidence and structure.'
      : quality === 'okay'
      ? 'Good foundation. Add more specifics to reach the next level.'
      : 'Needs improvement. Clarify concepts and use structured storytelling.',
  };
}

function aggregateSkills(history) {
  if (history.length === 0) {
    return { communication: 0, technicalConfidence: 0, clarity: 0, problemSolving: 0 };
  }
  const totals = history.reduce(
    (acc, entry) => ({
      communication: acc.communication + entry.feedback.communication,
      technicalConfidence: acc.technicalConfidence + entry.feedback.technicalConfidence,
      clarity: acc.clarity + entry.feedback.clarity,
      problemSolving: acc.problemSolving + entry.feedback.problemSolving,
    }),
    { communication: 0, technicalConfidence: 0, clarity: 0, problemSolving: 0 }
  );
  const count = history.length;
  return {
    communication: clampScore(totals.communication / count),
    technicalConfidence: clampScore(totals.technicalConfidence / count),
    clarity: clampScore(totals.clarity / count),
    problemSolving: clampScore(totals.problemSolving / count),
  };
}

function getHiringRecommendation(readinessScore, skills) {
  const avgSkill = (skills.communication + skills.technicalConfidence + skills.clarity + skills.problemSolving) / 4;
  if (readinessScore >= 85 && avgSkill >= 80) {
    return {
      verdict: 'Highly Recommended',
      tone: 'hire',
      text: 'Candidate demonstrates strong communication, technical depth, and interview readiness. Proceed to final round.',
    };
  }
  if (readinessScore >= 65) {
    return {
      verdict: 'Recommended with Coaching',
      tone: 'maybe',
      text: 'Solid potential. Schedule a follow-up focused on system design or behavioral depth.',
    };
  }
  if (readinessScore >= 45) {
    return {
      verdict: 'Hold — Needs Development',
      tone: 'hold',
      text: 'Foundational skills present. Recommend 2–4 weeks of structured mock interview practice.',
    };
  }
  return {
    verdict: 'Not Ready',
    tone: 'reject',
    text: 'Significant gaps in clarity and technical articulation. Suggest foundational upskilling first.',
  };
}

function getPerformanceBand(score) {
  if (score >= 85) return { label: 'Strong Candidate', note: 'Excellent structure, confidence, and interview readiness.' };
  if (score >= 65) return { label: 'Interview Ready', note: 'Good fundamentals. Tighten examples for maximum impact.' };
  if (score >= 45) return { label: 'Developing', note: 'Solid start. Improve depth and clarity in responses.' };
  return { label: 'Needs Practice', note: 'Focus on fundamentals and answer structure before real interviews.' };
}

function extractNameFromResume(text) {
  const firstLine = text.split('\n').find((line) => line.trim().length > 2);
  if (!firstLine) return 'Candidate';
  const cleaned = firstLine.trim().slice(0, 40);
  return cleaned.length > 3 ? cleaned : 'Candidate';
}

function playTone(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const freqs = { start: 520, submit: 680, success: 840, tick: 440 };
    osc.frequency.value = freqs[type] || 500;
    gain.gain.value = 0.04;
    osc.start();
    osc.stop(ctx.currentTime + (type === 'success' ? 0.25 : 0.12));
  } catch {
    // Audio optional — fail silently
  }
}

// ─── Typing animation hook ─────────────────────────────────────────────────────
function useTypingAnimation(phrases, active) {
  const [displayText, setDisplayText] = useState('');
  const phraseIndex = useRef(0);
  const charIndex = useRef(0);
  const deleting = useRef(false);

  useEffect(() => {
    if (!active) return undefined;
    const tick = () => {
      const current = phrases[phraseIndex.current];
      if (!deleting.current) {
        charIndex.current += 1;
        setDisplayText(current.slice(0, charIndex.current));
        if (charIndex.current === current.length) {
          deleting.current = true;
          return 1800;
        }
        return 45;
      }
      charIndex.current -= 1;
      setDisplayText(current.slice(0, charIndex.current));
      if (charIndex.current === 0) {
        deleting.current = false;
        phraseIndex.current = (phraseIndex.current + 1) % phrases.length;
        return 400;
      }
      return 28;
    };
    let timeoutId;
    const run = (delay) => {
      timeoutId = setTimeout(() => {
        const nextDelay = tick();
        run(nextDelay);
      }, delay);
    };
    run(500);
    return () => clearTimeout(timeoutId);
  }, [active, phrases]);

  return displayText;
}

// ─── Circular score ring (SVG) ─────────────────────────────────────────────────
function CircularScore({ score, size = 160 }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="circular-score" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="ring-bg" cx={size / 2} cy={size / 2} r={radius} />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
        />
      </svg>
      <div className="circular-score-label">
        <strong>{score}</strong>
        <span>Readiness</span>
      </div>
    </div>
  );
}

// ─── AI Assistant avatar ───────────────────────────────────────────────────────
function AiAssistant({ message, status = 'idle' }) {
  return (
    <div className="ai-assistant">
      <div className={`ai-avatar ${status}`}>
        <span>AI</span>
        <div className="ai-pulse" />
      </div>
      <div className="ai-bubble">
        <p>{message}</p>
      </div>
    </div>
  );
}

// ─── Landing page ──────────────────────────────────────────────────────────────
function LandingPage({ onStart, resumeText, resumeFileName, onResumeUpload, dragActive, setDragActive }) {
  const typedHero = useTypingAnimation(HERO_PHRASES, true);

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files[0];
    if (file) onResumeUpload(file);
  };

  return (
    <div className="landing fade-in">
      <header className="landing-nav glass">
        <div className="brand">
          <span className="brand-icon">◆</span>
          <span>HireMind AI</span>
        </div>
        <span className="nav-tag">Hackathon Edition</span>
      </header>

      <section className="hero">
        <span className="badge">Next-Gen AI Hiring Platform</span>
        <h1>
          The Future of <span className="gradient-text">Technical Interviews</span>
        </h1>
        <p className="hero-typed">
          <span className="cursor-blink">{typedHero}</span>
        </p>
        <div className="hero-actions">
          <button type="button" className="primary-btn glow-btn" onClick={onStart}>
            Launch Interview
          </button>
          <span className="hero-meta">No backend · Voice · Analytics · Certificate</span>
        </div>
      </section>

      <section className="feature-grid">
        {LANDING_FEATURES.map((feature) => (
          <article key={feature.title} className="feature-card glass hover-lift">
            <span className="feature-icon">{feature.icon}</span>
            <h3>{feature.title}</h3>
            <p>{feature.desc}</p>
          </article>
        ))}
      </section>

      <section className="resume-section glass">
        <h2>Resume Upload</h2>
        <p>Drag and drop your resume to personalize feedback and your completion certificate.</p>
        <div
          className={`drop-zone ${dragActive ? 'drop-zone-active' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <input
            type="file"
            id="resume-input"
            accept=".txt,.md,.pdf"
            hidden
            onChange={(e) => e.target.files[0] && onResumeUpload(e.target.files[0])}
          />
          <label htmlFor="resume-input" className="drop-label">
            <span className="upload-icon">↑</span>
            <strong>Drop resume here or click to browse</strong>
            <small>Supports .txt, .md, .pdf</small>
          </label>
        </div>
        {resumeFileName && (
          <div className="resume-preview glass">
            <div className="resume-meta">
              <span className="file-chip">{resumeFileName}</span>
              <span>{resumeText ? `${resumeText.length} characters extracted` : 'Preview ready'}</span>
            </div>
            <pre className="resume-text">{resumeText.slice(0, 600) || 'Resume uploaded successfully.'}{resumeText.length > 600 ? '…' : ''}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Loading screen ──────────────────────────────────────────────────────────────
function LoadingScreen({ progress }) {
  return (
    <div className="loading-screen fade-in">
      <div className="loader-orbit">
        <div className="orbit-ring" />
        <div className="orbit-core">AI</div>
      </div>
      <h2>Preparing Your Interview Room</h2>
      <p>Calibrating adaptive difficulty · Analyzing profile · Generating questions</p>
      <div className="loading-bar">
        <div className="loading-bar-fill" style={{ width: `${progress}%` }} />
      </div>
      <span className="loading-pct">{progress}%</span>
    </div>
  );
}

// ─── Per-answer AI feedback panel ──────────────────────────────────────────────
function FeedbackPanel({ feedback, onContinue }) {
  const metrics = [
    { key: 'communication', label: 'Communication', value: feedback.communication },
    { key: 'technicalConfidence', label: 'Technical Confidence', value: feedback.technicalConfidence },
    { key: 'clarity', label: 'Clarity', value: feedback.clarity },
    { key: 'problemSolving', label: 'Problem Solving', value: feedback.problemSolving },
  ];

  return (
    <section className="feedback-panel glass fade-in">
      <h3>AI Feedback Analysis</h3>
      <p className="feedback-summary">{feedback.summary}</p>
      <div className="skill-bars">
        {metrics.map((m) => (
          <div key={m.key} className="skill-row">
            <div className="skill-label">
              <span>{m.label}</span>
              <strong>{m.value}%</strong>
            </div>
            <div className="skill-track">
              <div className="skill-fill" style={{ width: `${m.value}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="suggestion-box">
        <span>Improvement Tip</span>
        <p>{feedback.suggestions}</p>
      </div>
      <button type="button" className="primary-btn" onClick={onContinue}>
        Continue Interview →
      </button>
    </section>
  );
}

// ─── Final analytics dashboard ───────────────────────────────────────────────────
function FinalDashboard({
  readinessScore,
  performance,
  score,
  history,
  skills,
  recommendation,
  candidateName,
  onCertificate,
  onRestart,
}) {
  const timeStats = useMemo(() => {
    const times = history.map((h) => h.timeUsed).filter(Boolean);
    if (times.length === 0) return { avg: 0, total: 0, best: 0 };
    const total = times.reduce((a, b) => a + b, 0);
    return {
      avg: Math.round(total / times.length),
      total,
      best: Math.min(...times),
    };
  }, [history]);

  const qualityCounts = useMemo(() => ({
    good: history.filter((h) => h.quality === 'good').length,
    okay: history.filter((h) => h.quality === 'okay').length,
    weak: history.filter((h) => h.quality === 'weak' || h.quality === 'timeout').length,
  }), [history]);

  const skillEntries = [
    { label: 'Communication', value: skills.communication },
    { label: 'Technical Confidence', value: skills.technicalConfidence },
    { label: 'Clarity', value: skills.clarity },
    { label: 'Problem Solving', value: skills.problemSolving },
  ];

  return (
    <div className="dashboard fade-in">
      <header className="dashboard-header">
        <div>
          <span className="badge">Interview Complete</span>
          <h2>Performance Dashboard</h2>
          <p>Candidate: <strong>{candidateName}</strong></p>
        </div>
        <CircularScore score={readinessScore} size={140} />
      </header>

      <div className="dashboard-grid">
        <div className="dash-card glass">
          <h4>Performance Summary</h4>
          <p className="result-label">{performance.label}</p>
          <p>{performance.note}</p>
          <div className="stat-row">
            <div><span>Total Score</span><strong>{score}</strong></div>
            <div><span>Questions</span><strong>{history.length}</strong></div>
            <div><span>Strong</span><strong>{qualityCounts.good}</strong></div>
            <div><span>Weak/Timeout</span><strong>{qualityCounts.weak}</strong></div>
          </div>
        </div>

        <div className="dash-card glass">
          <h4>Skill Breakdown</h4>
          {skillEntries.map((s) => (
            <div key={s.label} className="skill-row">
              <div className="skill-label">
                <span>{s.label}</span>
                <strong>{s.value}%</strong>
              </div>
              <div className="skill-track">
                <div className="skill-fill" style={{ width: `${s.value}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="dash-card glass">
          <h4>Time Analysis</h4>
          <div className="time-bars">
            <div className="time-stat">
              <span>Avg. Response Time</span>
              <div className="mini-bar"><div style={{ width: `${Math.min(timeStats.avg / TIME_PER_QUESTION * 100, 100)}%` }} /></div>
              <strong>{timeStats.avg}s</strong>
            </div>
            <div className="time-stat">
              <span>Total Interview Time</span>
              <div className="mini-bar"><div style={{ width: `${Math.min(timeStats.total / (TIME_PER_QUESTION * TOTAL_QUESTIONS) * 100, 100)}%` }} /></div>
              <strong>{timeStats.total}s</strong>
            </div>
            <div className="time-stat">
              <span>Fastest Answer</span>
              <div className="mini-bar"><div className="mini-bar-fast" style={{ width: `${timeStats.best ? (1 - timeStats.best / TIME_PER_QUESTION) * 100 : 0}%` }} /></div>
              <strong>{timeStats.best || '—'}s</strong>
            </div>
          </div>
        </div>

        <div className={`dash-card glass recommendation-card rec-${recommendation.tone}`}>
          <h4>AI Hiring Recommendation</h4>
          <p className="rec-verdict">{recommendation.verdict}</p>
          <p>{recommendation.text}</p>
        </div>
      </div>

      <div className="dashboard-actions">
        <button type="button" className="primary-btn glow-btn" onClick={onCertificate}>
          View Certificate
        </button>
        <button type="button" className="ghost-btn" onClick={onRestart}>
          Restart Interview
        </button>
      </div>
    </div>
  );
}

// ─── Completion certificate ──────────────────────────────────────────────────────
function CertificateScreen({ candidateName, readinessScore, performance, onHome }) {
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <section className="certificate glass fade-in">
      <div className="cert-seal">✦</div>
      <span className="badge">Official Completion</span>
      <h2>Interview Excellence Certificate</h2>
      <p className="cert-sub">This certifies that</p>
      <h3 className="cert-name">{candidateName}</h3>
      <p>has successfully completed the HireMind AI adaptive technical interview simulation.</p>
      <div className="cert-stats">
        <div><span>Readiness Score</span><strong>{readinessScore}/100</strong></div>
        <div><span>Performance Level</span><strong>{performance.label}</strong></div>
        <div><span>Date</span><strong>{dateStr}</strong></div>
      </div>
      <p className="cert-id">Certificate ID: HM-{Date.now().toString(36).toUpperCase()}</p>
      <button type="button" className="primary-btn" onClick={onHome}>
        Back to Home
      </button>
    </section>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────────
function App() {
  const [phase, setPhase] = useState('landing');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [currentDifficulty, setCurrentDifficulty] = useState('medium');
  const [questionNumber, setQuestionNumber] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [answer, setAnswer] = useState('');
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION);
  const [questionStartedAt, setQuestionStartedAt] = useState(null);
  const [score, setScore] = useState(0);
  const [maxPossibleScore, setMaxPossibleScore] = useState(0);
  const [pendingFeedback, setPendingFeedback] = useState(null);
  const [usedQuestionIds, setUsedQuestionIds] = useState([]);
  const [history, setHistory] = useState([]);
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [candidateName, setCandidateName] = useState('Candidate');
  const [dragActive, setDragActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef(null);

  const progressPercent = useMemo(
    () => (questionNumber / TOTAL_QUESTIONS) * 100,
    [questionNumber]
  );

  const readinessScore =
    maxPossibleScore === 0 ? 0 : Math.min(Math.round((score / maxPossibleScore) * 100), 100);
  const performance = getPerformanceBand(readinessScore);
  const skills = useMemo(() => aggregateSkills(history), [history]);
  const recommendation = useMemo(() => getHiringRecommendation(readinessScore, skills), [readinessScore, skills]);
  const timeoutAlert = timeLeft <= 10;

  // Detect browser speech recognition support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setVoiceSupported(Boolean(SpeechRecognition));
  }, []);

  // Loading screen progress animation
  useEffect(() => {
    if (phase !== 'loading') return undefined;
    setLoadingProgress(0);
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(Math.round((elapsed / LOADING_DURATION_MS) * 100), 100);
      setLoadingProgress(pct);
      if (elapsed >= LOADING_DURATION_MS) {
        clearInterval(interval);
        const firstQuestion = getQuestionForDifficulty('medium', []);
        setPhase('interview');
        setCurrentDifficulty('medium');
        setQuestionNumber(1);
        setCurrentQuestion(firstQuestion);
        setUsedQuestionIds([firstQuestion.id]);
        setAnswer('');
        setTimeLeft(TIME_PER_QUESTION);
        setQuestionStartedAt(Date.now());
        setScore(0);
        setMaxPossibleScore(BASE_POINTS.hard + BONUS_POINTS.good);
        setHistory([]);
        playTone('start');
      }
    }, 50);
    return () => clearInterval(interval);
  }, [phase]);

  const stopVoice = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startVoice = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    stopVoice();
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      // Build full transcript from all result segments to avoid duplicate text
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setAnswer(transcript.trim());
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [stopVoice]);

  useEffect(() => () => stopVoice(), [stopVoice]);

  const handleResumeUpload = useCallback((file) => {
    setResumeFileName(file.name);
    const reader = new FileReader();

    if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      reader.onload = () => {
        const buffer = reader.result;
        const bytes = new Uint8Array(buffer);
        let extracted = '';
        for (let i = 0; i < bytes.length; i += 1) {
          const char = bytes[i];
          if (char >= 32 && char <= 126) extracted += String.fromCharCode(char);
        }
        const cleaned = extracted.replace(/\s{3,}/g, ' ').slice(0, 4000);
        setResumeText(cleaned || `PDF uploaded: ${file.name}. Text preview limited in browser-only mode.`);
        setCandidateName(extractNameFromResume(cleaned));
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    reader.onload = () => {
      const text = String(reader.result || '');
      setResumeText(text);
      setCandidateName(extractNameFromResume(text));
    };
    reader.readAsText(file);
  }, []);

  const beginInterviewFlow = () => {
    playTone('start');
    setPhase('loading');
  };

  const loadNextQuestion = (nextDifficulty, nextQuestionNumber, nextUsedIds) => {
    const nextQuestion = getQuestionForDifficulty(nextDifficulty, nextUsedIds);
    setCurrentQuestion(nextQuestion);
    setCurrentDifficulty(nextDifficulty);
    setQuestionNumber(nextQuestionNumber);
    setUsedQuestionIds([...nextUsedIds, nextQuestion.id]);
    setAnswer('');
    setTimeLeft(TIME_PER_QUESTION);
    setQuestionStartedAt(Date.now());
  };

  const finishInterview = () => {
    stopVoice();
    setPhase('dashboard');
    setCurrentQuestion(null);
    setAnswer('');
    playTone('success');
  };

  const proceedAfterFeedback = () => {
    setPendingFeedback(null);
    if (!pendingFeedback?.nextDifficulty) {
      finishInterview();
      return;
    }
    const { nextDifficulty, nextNumber, usedIds } = pendingFeedback;
    if (nextNumber > TOTAL_QUESTIONS) {
      finishInterview();
      return;
    }
    loadNextQuestion(nextDifficulty, nextNumber, usedIds);
    setPhase('interview');
  };

  const handleSubmit = useCallback(
    (isTimeout = false) => {
      if (phase !== 'interview' || !currentQuestion) return;

      stopVoice();
      const timeUsed = questionStartedAt
        ? TIME_PER_QUESTION - timeLeft
        : TIME_PER_QUESTION;
      const quality = isTimeout ? 'weak' : evaluateAnswer(answer, currentQuestion);
      const base = BASE_POINTS[currentDifficulty];
      const qualityBonus = BONUS_POINTS[quality];
      const timeoutPenalty = isTimeout ? PENALTY_POINTS.timeout : 0;
      const weakPenalty = quality === 'weak' ? PENALTY_POINTS.weak : 0;
      const earned = Math.max(base + qualityBonus - timeoutPenalty - weakPenalty, 0);
      const feedback = generateAIFeedback(answer, quality, isTimeout);

      setScore((prev) => prev + earned);
      setMaxPossibleScore((prev) => prev + BASE_POINTS.hard + BONUS_POINTS.good);
      playTone(isTimeout ? 'tick' : 'submit');

      const entry = {
        question: currentQuestion.question,
        category: currentQuestion.category,
        difficulty: currentDifficulty,
        quality: isTimeout ? 'timeout' : quality,
        earned,
        timeUsed,
        feedback,
      };

      setHistory((prev) => [...prev, entry]);

      if (questionNumber >= TOTAL_QUESTIONS) {
        setPendingFeedback({ feedback, nextDifficulty: null });
        setPhase('feedback');
        return;
      }

      const adaptiveQuality = isTimeout ? 'weak' : quality;
      const nextDifficulty = getNextDifficulty(currentDifficulty, adaptiveQuality);
      const nextNumber = questionNumber + 1;
      setPendingFeedback({
        feedback,
        nextDifficulty,
        nextNumber,
        usedIds: usedQuestionIds,
      });
      setPhase('feedback');
    },
    [
      answer,
      currentDifficulty,
      currentQuestion,
      phase,
      questionNumber,
      questionStartedAt,
      stopVoice,
      timeLeft,
      usedQuestionIds,
    ]
  );

  useEffect(() => {
    if (phase !== 'interview') return undefined;
    if (timeLeft <= 0) {
      handleSubmit(true);
      return undefined;
    }
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [handleSubmit, phase, timeLeft]);

  const resetApp = () => {
    stopVoice();
    setPhase('landing');
    setLoadingProgress(0);
    setCurrentDifficulty('medium');
    setQuestionNumber(0);
    setCurrentQuestion(null);
    setAnswer('');
    setTimeLeft(TIME_PER_QUESTION);
    setScore(0);
    setMaxPossibleScore(0);
    setPendingFeedback(null);
    setUsedQuestionIds([]);
    setHistory([]);
  };

  const assistantMessage =
    phase === 'landing'
      ? 'Upload your resume and launch your adaptive AI interview.'
      : phase === 'loading'
      ? 'Setting up your personalized interview environment…'
      : phase === 'interview'
      ? isListening
        ? 'Listening… speak clearly and I will transcribe your answer.'
        : `Question ${questionNumber} of ${TOTAL_QUESTIONS}. Take your time, but watch the timer.`
      : phase === 'feedback'
      ? 'Here is your AI feedback for the last response.'
      : phase === 'dashboard'
      ? 'Your hiring analytics are ready. Review your readiness score.'
      : 'Congratulations! Your certificate is ready to share.';

  return (
    <div className="app">
      <div className="bg-grid" />
      <div className="ambient-glow glow-a" />
      <div className="ambient-glow glow-b" />

      <main className="shell">
        {(phase === 'landing' || phase === 'loading') && (
          <AiAssistant
            message={assistantMessage}
            status={phase === 'loading' ? 'thinking' : 'idle'}
          />
        )}

        {phase === 'landing' && (
          <LandingPage
            onStart={beginInterviewFlow}
            resumeText={resumeText}
            resumeFileName={resumeFileName}
            onResumeUpload={handleResumeUpload}
            dragActive={dragActive}
            setDragActive={setDragActive}
          />
        )}

        {phase === 'loading' && <LoadingScreen progress={loadingProgress} />}

        {phase === 'interview' && currentQuestion && (
          <section className="interview-room glass fade-in">
            <AiAssistant
              message={assistantMessage}
              status={isListening ? 'listening' : timeoutAlert ? 'alert' : 'idle'}
            />

            <div className="info-row">
              <span>Q{questionNumber}/{TOTAL_QUESTIONS}</span>
              <span className="chip">{currentQuestion.category}</span>
              <span className="chip">Level: {currentDifficulty}</span>
              <span className={timeoutAlert ? 'timer timer-alert' : 'timer'}>
                {timeLeft}s
              </span>
            </div>

            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>

            <h3 className="question-text">{currentQuestion.question}</h3>

            <textarea
              className="answer-box"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type or use voice to answer…"
            />

            <div className="voice-row">
              {voiceSupported ? (
                <button
                  type="button"
                  className={isListening ? 'voice-btn active' : 'voice-btn'}
                  onClick={isListening ? stopVoice : startVoice}
                >
                  {isListening ? '⏹ Stop Voice' : '🎙️ Start Voice'}
                </button>
              ) : (
                <span className="voice-hint">Voice unavailable in this browser</span>
              )}
              {isListening && <span className="live-badge">Live transcription</span>}
            </div>

            <div className="action-row">
              <button type="button" className="primary-btn glow-btn" onClick={() => handleSubmit(false)}>
                Submit Answer
              </button>
              <div className="score-panel">
                <span>Live Score</span>
                <strong>{score}</strong>
              </div>
            </div>
          </section>
        )}

        {phase === 'feedback' && pendingFeedback && (
          <FeedbackPanel feedback={pendingFeedback.feedback} onContinue={proceedAfterFeedback} />
        )}

        {phase === 'dashboard' && (
          <FinalDashboard
            readinessScore={readinessScore}
            performance={performance}
            score={score}
            history={history}
            skills={skills}
            recommendation={recommendation}
            candidateName={candidateName}
            onCertificate={() => setPhase('certificate')}
            onRestart={resetApp}
          />
        )}

        {phase === 'certificate' && (
          <CertificateScreen
            candidateName={candidateName}
            readinessScore={readinessScore}
            performance={performance}
            onHome={resetApp}
          />
        )}
      </main>
    </div>
  );
}

export default App;
