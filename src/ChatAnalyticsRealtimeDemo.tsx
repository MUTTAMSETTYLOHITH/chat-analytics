import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Database,
  MessageSquare,
  Search,
  Settings,
  TrendingUp,
  Filter,
  AlertTriangle,
  Gauge,
  Zap,
  Cpu,
  Server,
  ShieldCheck,
  Sparkles,
  PanelRightOpen,
  PanelsTopLeft,
  HelpCircle,
  Eye,
  X,
  Share2,
  Download,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
} from "recharts";

/**
 * Chat Analytics — Realtime demo with "Preview before export/share"
 * - Live stream (simulated) with search & filters
 * - KPIs, sentiment timeline, topics, anomaly radar, ops panels
 * - Conversation Explorer with row preview modal
 * - Report Preview modal (before export/share)
 * - Keyboard: (/) focus search, (P) pause/resume, (E) export JSON
 */

// =================== Utilities ===================
const formatTime = (ts: number) => new Date(ts).toLocaleTimeString([], { hour12: false });
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Demo seeds
const sampleUsers = ["Alex", "Jordan", "Sam", "Taylor", "Priya", "Diego", "Chen", "Sara", "Lee", "Noah"];
const sampleTexts = [
  "I can't log in to my account.",
  "Payment failed twice, need help.",
  "How do I change my plan?",
  "The app keeps crashing on Android.",
  "Where is my order now?",
  "Thanks, that solved it!",
  "Wait time is too long!",
  "Refund not received yet.",
  "This feature is awesome!",
  "The agent was very helpful.",
  "Search isn't returning results.",
  "Why was my ticket closed?",
  "Promo code not working.",
  "Account locked after password reset.",
  "Elasticsearch is super fast!",
  "Kafka stream lag seems high.",
];
const topics = ["Login", "Billing", "Shipping", "Returns", "Tech Support", "Onboarding", "Outage", "Refund", "Pricing", "Account"] as const;

type Topic = typeof topics[number];

type Msg = {
  id: number;
  ts: number;
  user: string;
  text: string;
  topic: Topic;
  sentimentScore: number; // -1..+1
  sentimentLabel: "positive" | "neutral" | "negative";
  toxicity: number; // 0..1
};

const sentimentLabel = (s: number): Msg["sentimentLabel"] => (s > 0.2 ? "positive" : s < -0.2 ? "negative" : "neutral");

const sentClass = (label: Msg["sentimentLabel"]) =>
  label === "positive"
    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30"
    : label === "negative"
    ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30"
    : "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/30";

const topicClass = (t: Topic) =>
  ({
    Login: "bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30",
    Billing: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
    Shipping: "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30",
    Returns: "bg-pink-500/15 text-pink-300 ring-1 ring-pink-500/30",
    "Tech Support": "bg-blue-500/15 text-blue-300 ring-1 ring-blue-500/30",
    Onboarding: "bg-teal-500/15 text-teal-300 ring-1 ring-teal-500/30",
    Outage: "bg-red-500/15 text-red-300 ring-1 ring-red-500/30",
    Refund: "bg-fuchsia-500/15 text-fuchsia-300 ring-1 ring-fuchsia-500/30",
    Pricing: "bg-lime-500/15 text-lime-300 ring-1 ring-lime-500/30",
    Account: "bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30",
  } as Record<Topic, string>)[t];

const Pill: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = "", children }) => (
  <span className={`px-2 py-1 rounded-full text-xs font-medium ${className}`}>{children}</span>
);

/**
 * PerspectiveCard — subtle 3D hover card
 */
const PerspectiveCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current!;
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
    };
    const onLeave = () => (el.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)");
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);
  return (
    <div ref={ref} className={`transition-transform duration-200 will-change-transform ${className}`}>
      {children}
    </div>
  );
};

const StatCard: React.FC<{ icon: any; label: string; value: React.ReactNode; sub?: string }> = ({ icon: Icon, label, value, sub }) => (
  <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 backdrop-blur p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_10px_40px_-10px_rgba(56,189,248,0.35)]">
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-xl bg-white/10">
        <Icon className="w-5 h-5 text-white/90" />
      </div>
      <div>
        <div className="text-slate-400 text-xs">{label}</div>
        <div className="text-3xl md:text-4xl font-semibold text-white leading-tight">{value}</div>
        {sub ? <div className="text-xs text-slate-400 mt-0.5">{sub}</div> : null}
      </div>
    </div>
  </PerspectiveCard>
);

const NeonLogo: React.FC = () => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="relative">
    <div className="text-2xl md:text-3xl font-extrabold tracking-tight">
      <span className="bg-clip-text text-transparent bg-[linear-gradient(92deg,#c084fc,45%,#22d3ee)] drop-shadow-[0_0_25px_rgba(34,211,238,0.35)]">
        Chat Analytics (Real-time)
      </span>
    </div>
    <div className="absolute inset-x-0 -bottom-1 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent blur-[1px]" />
  </motion.div>
);

// Simple sentiment gauge for low-data fallback
const SentimentGauge: React.FC<{ avg: number }> = ({ avg }) => {
  const pct = clamp(Math.round(((avg + 1) / 2) * 100), 0, 100);
  const color = avg > 0.2 ? "#22c55e" : avg < -0.2 ? "#f43f5e" : "#38bdf8";
  return (
    <div className="flex items-center justify-center py-6">
      <div className="relative w-40 h-40">
        <div className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(${color} ${pct}%, rgba(148,163,184,0.25) 0)` }} />
        <div className="absolute inset-2 rounded-full bg-[#0b1220] ring-1 ring-white/10 flex items-center justify-center">
          <div className="text-center">
            <div className="text-3xl font-bold text-white">{avg.toFixed(2)}</div>
            <div className="text-[11px] text-slate-400">Avg sentiment (−1…+1)</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =================== Main ===================
export default function ChatAnalyticsRealtimeDemo() {
  const [query, setQuery] = useState("");
  const [sentFilter, setSentFilter] = useState<"all" | Msg["sentimentLabel"]>("all");
  const [topicFilter, setTopicFilter] = useState<"all" | Topic>("all");
  const [windowSec, setWindowSec] = useState(120);
  const [running, setRunning] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "explorer" | "ops">("overview");
  const [chartMode, setChartMode] = useState<"counts" | "avg">("counts");

  // layout toggles
  const [leftOpen, setLeftOpen] = useState(true);   // KPIs
  const [rightOpen, setRightOpen] = useState(true); // Live stream

  const idRef = useRef(1);
  const [messages, setMessages] = useState<Msg[]>([]);

  // PREVIEW STATES
  const [previewRow, setPreviewRow] = useState<null | {
    time: string; user: string; topic: Topic; sentiment: Msg["sentimentLabel"]; tox: number; text: string;
  }>(null);
  const [reportOpen, setReportOpen] = useState(false);

  // Ops metrics (simulated smoothing)
  const [lagMs, setLagMs] = useState(120);
  const [pods, setPods] = useState(3);
  const [elasticQps, setElasticQps] = useState(120);

  // stream generator
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const ts = Date.now();
      const user = sampleUsers[Math.floor(Math.random() * sampleUsers.length)];
      const text = sampleTexts[Math.floor(Math.random() * sampleTexts.length)];
      const topic = topics[Math.floor(Math.random() * topics.length)] as Topic;

      const base = /fail|crash|refund|wait|closed|locked|outage|not working/i.test(text)
        ? -0.5 + Math.random() * 0.4
        : /awesome|helpful|solved|fast|thanks/i.test(text)
        ? 0.4 + Math.random() * 0.5
        : -0.15 + Math.random() * 0.3;
      const score = clamp(base, -1, 1);
      const label = sentimentLabel(score);
      const toxicity = clamp((label === "negative" ? 0.15 : 0.02) + Math.random() * 0.25, 0, 1);

      setMessages((prev) => [{ id: idRef.current++, ts, user, text, topic, sentimentScore: score, sentimentLabel: label, toxicity }, ...prev]);
    }, 750);
    return () => clearInterval(interval);
  }, [running]);

  // sliding window & ops smoothing
  useEffect(() => {
    const t = setInterval(() => {
      const cutoff = Date.now() - windowSec * 1000;
      setMessages((prev) => prev.filter((m) => m.ts >= cutoff).slice(0, 2200));

      // autoscale pods ~ throughput
      const perMin = prevPerMin();
      const targetPods = clamp(Math.round(lerp(2, 10, clamp(perMin / 160, 0, 1))), 2, 10);
      setPods((p) => Math.round(lerp(p, targetPods, 0.15)));

      // lag decreases when pods high, increases with negative sentiment spikes
      const negShare = shareNegative();
      const targetLag = clamp(300 - pods * 18 + negShare * 220, 40, 380);
      setLagMs((l) => Math.round(lerp(l, targetLag, 0.12)));

      // QPS loosely tied to throughput
      const targetQps = clamp(50 + perMin * 0.9 + Math.random() * 20, 60, 420);
      setElasticQps((q) => Math.round(lerp(q, targetQps, 0.18)));
    }, 1000);
    return () => clearInterval(t);
  }, [windowSec, pods]);

  // derived
  const filtered = useMemo(() => {
    return messages.filter((m) => {
      if (sentFilter !== "all" && m.sentimentLabel !== sentFilter) return false;
      if (topicFilter !== "all" && m.topic !== topicFilter) return false;
      if (query && !(`${m.user} ${m.text} ${m.topic}`.toLowerCase().includes(query.toLowerCase()))) return false;
      return true;
    });
  }, [messages, sentFilter, topicFilter, query]);

  const now = Date.now();
  const prevPerMin = () => {
    const oneMin = now - 60 * 1000;
    return messages.filter((m) => m.ts >= oneMin).length;
  };
  const perMin = prevPerMin();

  const avgSent = useMemo(() => (messages.length ? messages.reduce((a, b) => a + b.sentimentScore, 0) / messages.length : 0), [messages]);
  const avgColor = useMemo(() => (avgSent > 0.2 ? "#22c55e" : avgSent < -0.2 ? "#f43f5e" : "#38bdf8"), [avgSent]);
  const activeTopics = useMemo(() => new Set(messages.map((m) => m.topic)).size, [messages]);
  const toxicPct = useMemo(() => (messages.length ? (messages.filter((m) => m.toxicity >= 0.6).length / messages.length) * 100 : 0), [messages]);
  const shareNegative = () => (messages.length ? messages.filter((m) => m.sentimentLabel === "negative").length / messages.length : 0);

  // time buckets for sentiment counts (per second)
  const timelineCounts = useMemo(() => {
    const buckets = new Map<number, { t: number; pos: number; neu: number; neg: number }>();
    const start = now - windowSec * 1000;
    for (let t = Math.floor(start / 1000); t <= Math.floor(now / 1000); t++) buckets.set(t, { t, pos: 0, neu: 0, neg: 0 });
    messages.forEach((m) => {
      const key = Math.floor(m.ts / 1000);
      const b = buckets.get(key);
      if (!b) return;
      if (m.sentimentLabel === "positive") b.pos += 1;
      else if (m.sentimentLabel === "negative") b.neg += 1;
      else b.neu += 1;
    });
    return Array.from(buckets.values()).map((b) => ({ time: formatTime(b.t * 1000), Positive: b.pos, Neutral: b.neu, Negative: b.neg }));
  }, [messages, windowSec, now]);

  // per-second average sentiment (EMA-smoothed) for chartMode="avg"
  const timelineAvg = useMemo(() => {
    const start = now - windowSec * 1000;
    const seconds: number[] = [];
    for (let t = Math.floor(start / 1000); t <= Math.floor(now / 1000); t++) seconds.push(t);
    const map = new Map<number, { sum: number; n: number }>();
    messages.forEach((m) => {
      const s = Math.floor(m.ts / 1000);
      const cur = map.get(s) || { sum: 0, n: 0 };
      cur.sum += m.sentimentScore; cur.n += 1;
      map.set(s, cur);
    });
    let ema = 0; let hasInit = false;
    const alpha = 0.35;
    return seconds.map((s) => {
      const entry = map.get(s);
      const avg = entry && entry.n > 0 ? entry.sum / entry.n : (hasInit ? ema : 0);
      ema = hasInit ? (alpha * avg + (1 - alpha) * ema) : avg;
      hasInit = true;
      return { time: formatTime(s * 1000), Avg: Number(ema.toFixed(3)) };
    });
  }, [messages, windowSec, now]);

  // topic bars
  const topicBars = useMemo(() => {
    const counts: Record<string, number> = Object.fromEntries(topics.map((t) => [t, 0]));
    messages.forEach((m) => (counts[m.topic] = (counts[m.topic] || 0) + 1));
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [messages]);

  // explorer rows (for preview)
  const rows = filtered.slice(0, 180).map((m) => ({
    id: m.id,
    time: formatTime(m.ts),
    user: m.user,
    topic: m.topic,
    sentiment: m.sentimentLabel,
    text: m.text,
    tox: m.toxicity,
  }));

  // export
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-analytics-${new Date().toISOString().slice(0,19)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/") {
        (document.getElementById("qa-input") as HTMLInputElement | null)?.focus();
        e.preventDefault();
      } else if (e.key.toLowerCase() === "p") {
        setRunning((r) => !r);
      } else if (e.key.toLowerCase() === "e") {
        exportJSON();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // helper: dynamic main width based on side panels
  const mainCols = leftOpen && rightOpen ? "lg:col-span-6" : leftOpen || rightOpen ? "lg:col-span-9" : "lg:col-span-12";

  // =================== UI ===================
  return (
    <div className="min-h-[92vh] w-full bg-[#070b14] text-slate-100 relative overflow-hidden">
      {/* Grand animated backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-fuchsia-600/20 blur-3xl animate-pulse" />
        <div className="absolute -bottom-32 -right-28 h-[26rem] w-[26rem] rounded-full bg-cyan-500/20 blur-3xl animate-pulse" />
        <div className="absolute inset-x-0 top-1/3 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto p-6 relative">
        {/* Topbar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PanelsTopLeft className="w-6 h-6 text-cyan-300" />
            <NeonLogo />
          </div>
          <div className="flex items-center gap-2">
            {/* panel toggles for compact layout */}
            <button onClick={() => setLeftOpen((v) => !v)} title="Toggle KPIs" className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 ring-1 ring-white/10 text-sm hidden sm:flex items-center gap-2"><PanelRightOpen className="w-4 h-4 rotate-180" /> KPIs</button>
            <button onClick={() => setRightOpen((v) => !v)} title="Toggle Live Stream" className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 ring-1 ring-white/10 text-sm hidden sm:flex items-center gap-2"><PanelRightOpen className="w-4 h-4" /> Stream</button>
            <Pill className={`flex items-center gap-1 ${running ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30" : "bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30"}`}>
              <span className={`inline-block w-2 h-2 rounded-full ${running ? "bg-emerald-400 animate-pulse" : "bg-slate-400"}`} />
              {running ? "Running" : "Paused"}
            </Pill>
          </div>
        </div>

        {/* Hero intro (aligned + responsive) */}
        <section className="mt-3 md:mt-4">
          <div className="max-w-4xl">
            <div className="text-[13px] md:text-sm text-slate-300 tracking-wide">
              Python FastAPI • Kafka • ElasticSearch • React • GKE
            </div>
            <div className="mt-1 text-[13px] md:text-sm text-slate-400">
              Streaming sentiment and topic detection with search and visualization.
            </div>
          </div>
        </section>

        {/* Consolidated controls bar */}
        <section className="mt-2">
          <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 px-3 py-2 md:px-4 md:py-3 flex flex-wrap items-center gap-2">
            {/* Search (flex-grow) */}
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-300" />
              <input id="qa-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search (e.g., refund, login)" className="bg-transparent w-full outline-none text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-cyan-400 rounded-md px-2 py-1" />
            </div>
            {/* Filters (single line) */}
            <div className="flex items-center gap-2 shrink-0">
              <Filter className="w-4 h-4 text-slate-300" />
              <select value={sentFilter} onChange={(e) => setSentFilter(e.target.value as any)} className="bg-transparent outline-none text-sm">
                <option value="all">All sentiment</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <BarChart3 className="w-4 h-4 text-slate-300" />
              <select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value as any)} className="bg-transparent outline-none text-sm">
                <option value="all">All topics</option>
                {topics.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Zap className="w-4 h-4 text-slate-300" />
              <select value={windowSec} onChange={(e) => setWindowSec(Number(e.target.value))} className="bg-transparent outline-none text-sm">
                <option value={120}>Last 2m</option>
                <option value={600}>Last 10m</option>
                <option value={3600}>Last 60m</option>
              </select>
            </div>
            {/* Actions (right aligned) */}
            <div className="flex items-center gap-1 ml-auto shrink-0">
              <button onClick={() => setRunning((r) => !r)} title={running ? "Pause (P)" : "Resume (P)"} className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 ring-1 ring-white/15 text-sm"><Activity className="w-4 h-4" /></button>
              <button onClick={() => setMessages([])} title="Settings / Clear" className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 ring-1 ring-white/15 text-sm"><Settings className="w-4 h-4" /></button>
              <button onClick={() => setReportOpen(true)} title="Preview report" className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 ring-1 ring-white/15 text-sm flex items-center gap-1"><Eye className="w-4 h-4" /><span className="hidden sm:inline"> Preview</span></button>
              <button onClick={exportJSON} title="Export (E)" className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 ring-1 ring-white/15 text-sm flex items-center gap-1"><Download className="w-4 h-4" /><span className="hidden sm:inline"> Export</span></button>
            </div>
          </div>
        </section>

        {/* Desktop: 3-column shell. Mobile: main first; side panels can be toggled. */}
        <div className="mt-5 grid grid-cols-12 gap-5 items-start">
          {/* Left Sidebar: KPIs only */}
          <aside className={`${leftOpen ? "block" : "hidden"} lg:block col-span-12 lg:col-span-3 sticky lg:top-6 self-start`}>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <StatCard icon={TrendingUp} label="Messages / min" value={perMin} sub="Stream throughput" />
                <StatCard icon={MessageSquare} label="Avg Sentiment" value={avgSent.toFixed(2)} sub="-1 to +1" />
                <StatCard icon={Database} label="Active Topics" value={activeTopics} sub="Rolling window" />
                <StatCard icon={AlertTriangle} label="Toxic (%)" value={`${toxicPct.toFixed(1)}%`} sub=">= 0.6 score" />
                <StatCard icon={Gauge} label="Kafka Lag (ms)" value={lagMs} sub="Simulated" />
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className={`col-span-12 ${mainCols}`}>
            {/* Tabs */}
            <div className="flex items-center gap-2 mb-3">
              {[
                { k: "overview", label: "Overview" },
                { k: "explorer", label: "Conversation Explorer" },
                { k: "ops", label: "Ops" },
              ].map((t) => (
                <button
                  key={t.k}
                  onClick={() => setActiveTab(t.k as any)}
                  className={`px-3 py-2 rounded-xl text-sm ring-1 ${activeTab === t.k ? "bg-white/15 ring-white/30" : "bg-white/5 hover:bg-white/10 ring-white/10"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "overview" && (
              <div className="space-y-5">
                <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="text-sm text-slate-300">Sentiment over time</div>
                      <span title="Window = total range shown. Aggregation = 1s buckets."><HelpCircle className="w-4 h-4 text-slate-400"   aria-hidden="true" /></span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="bg-white/10 rounded-lg p-1 flex items-center">
                        <button onClick={() => setChartMode("counts")} className={`${chartMode === "counts" ? "bg-white/20 text-white" : "text-slate-300"} px-2.5 py-1 rounded-md text-xs`}>Counts</button>
                        <button onClick={() => setChartMode("avg")} className={`${chartMode === "avg" ? "bg-white/20 text-white" : "text-slate-300"} px-2.5 py-1 rounded-md text-xs`}>Average</button>
                      </div>
                      <Pill className="bg-white/10 ring-1 ring-white/15 flex items-center gap-1"><Cpu className="w-3 h-3" /> window {Math.round(windowSec/60)}m</Pill>
                    </div>
                  </div>

                  {/* Chart body with fallback gauge when too few points */}
                  <div className="h-64">
                    {chartMode === "counts" ? (
                      (() => {
                        const nonZero = timelineCounts.some((d) => (d.Positive + d.Neutral + d.Negative) > 0);
                        if (!nonZero) return <SentimentGauge avg={avgSent} />;
                        return (
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={timelineCounts} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <CartesianGrid strokeOpacity={0.15} />
                              <XAxis dataKey="time" hide tick={{ fontSize: 12 }} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                              <Legend />
                              <Line type="monotone" dataKey="Positive" stroke="#22c55e" strokeWidth={2} dot={false} />
                              <Line type="monotone" dataKey="Neutral" stroke="#38bdf8" strokeWidth={2} dot={false} />
                              <Line type="monotone" dataKey="Negative" stroke="#f43f5e" strokeWidth={2} dot={false} />
                            </LineChart>
                          </ResponsiveContainer>
                        );
                      })()
                    ) : (
                      (() => {
                        const hasVar = timelineAvg.some((d, i, arr) => i && Math.abs(d.Avg - arr[i-1].Avg) > 0.001);
                        if (!hasVar) return <SentimentGauge avg={avgSent} />;
                        return (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={timelineAvg} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs>
                                <linearGradient id="avgGrad" x1="0" x2="0" y1="0" y2="1">
                                  <stop offset="0%" stopColor={avgColor} stopOpacity={0.5} />
                                  <stop offset="100%" stopColor={avgColor} stopOpacity={0.05} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeOpacity={0.15} />
                              <XAxis dataKey="time" hide />
                              <YAxis domain={[-1, 1]} tick={{ fontSize: 12 }} />
                              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                              <Area type="monotone" dataKey="Avg" stroke={avgColor} strokeWidth={3} fill="url(#avgGrad)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        );
                      })()
                    )}
                  </div>
                </PerspectiveCard>

                <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
                  <PerspectiveCard className="xl:col-span-3 rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                    <div className="mb-3 text-sm text-slate-300">Topic distribution</div>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={topicBars} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeOpacity={0.15} />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} angle={-20} dy={8} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                          <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                          <Bar dataKey="value" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </PerspectiveCard>

                  <PerspectiveCard className="xl:col-span-2 rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                    <div className="mb-3 text-sm text-slate-300">Anomaly radar</div>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={["Login","Billing","Shipping","Returns","Tech Support","Refund"].map((k) => ({ subject: k, A: messages.filter((m) => m.topic === k).length }))} outerRadius={80}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="subject" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                          <PolarRadiusAxis angle={30} tick={{ fill: "#94a3b8", fontSize: 10 }} />
                          <Radar name="Incidents" dataKey="A" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.3} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </PerspectiveCard>
                </div>

                <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                  <div className="mb-3 text-sm text-slate-300">Elastic QPS (trend)</div>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={Array.from({ length: 24 }).map((_, i) => ({ t: i, q: Math.max(40, elasticQps + Math.sin(i / 2) * 15 + (Math.random() * 18 - 9)) }))}>
                        <defs>
                          <linearGradient id="qpsGrad" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.6} />
                            <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.05} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeOpacity={0.15} />
                        <XAxis dataKey="t" hide />
                        <YAxis hide />
                        <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                        <Area type="monotone" dataKey="q" stroke="#38bdf8" fill="url(#qpsGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </PerspectiveCard>
              </div>
            )}

            {activeTab === "explorer" && (
              <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-sm text-slate-300">Conversation Explorer</div>
                  <div className="text-xs text-slate-400">{rows.length} results</div>
                </div>
                <div className="overflow-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-slate-300">
                      <tr className="border-b border-white/10">
                        <th className="text-left py-2 pr-4">Time</th>
                        <th className="text-left py-2 pr-4">User</th>
                        <th className="text-left py-2 pr-4">Topic</th>
                        <th className="text-left py-2 pr-4">Sentiment</th>
                        <th className="text-left py-2 pr-4">Toxic</th>
                        <th className="text-left py-2 pr-4 w-full">Text</th>
                        <th className="text-right py-2 pl-4">Preview</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="py-2 pr-4 text-slate-300/90">{r.time}</td>
                          <td className="py-2 pr-4">{r.user}</td>
                          <td className="py-2 pr-4"><Pill className={topicClass(r.topic)}>{r.topic}</Pill></td>
                          <td className="py-2 pr-4"><Pill className={sentClass(r.sentiment)}>{r.sentiment}</Pill></td>
                          <td className="py-2 pr-4">{Math.round(r.tox * 100)}%</td>
                          <td className="py-2 pr-4 text-slate-200">{r.text}</td>
                          <td className="py-2 pl-4 text-right"><button onClick={()=>setPreviewRow(r)} className="p-2 rounded-lg hover:bg-white/10" aria-label="Preview row"><Eye className="w-4 h-4" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "ops" && (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-sm text-slate-300">GKE Autoscaling</div>
                    <Server className="w-4 h-4 text-slate-300" />
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="relative w-28 h-28">
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{
                          background: `conic-gradient(#22d3ee ${(pods - 2) / 8 * 100}%, rgba(148,163,184,0.25) 0)`,
                        }}
                      />
                      <div className="absolute inset-2 rounded-full bg-[#0b1220] ring-1 ring-white/10 flex items-center justify-center">
                        <div className="text-center">
                          <div className="text-2xl font-bold">{pods}</div>
                          <div className="text-[10px] text-slate-400">pods</div>
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-slate-300 space-y-1">
                      <div>Target: 2–10</div>
                      <div>HPA Metric: CPU%</div>
                      <div>Trend: <span className="text-cyan-300">{perMin}/m</span></div>
                    </div>
                  </div>
                </PerspectiveCard>

                <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-sm text-slate-300">Kafka Lag</div>
                    <Gauge className="w-4 h-4 text-slate-300" />
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="relative w-28 h-28">
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{ background: `conic-gradient(#f43f5e ${clamp(lagMs / 4, 0, 100)}%, rgba(148,163,184,0.25) 0)` }}
                      />
                      <div className="absolute inset-2 rounded-full bg-[#0b1220] ring-1 ring-white/10 flex items-center justify-center">
                        <div className="text-center">
                          <div className="text-2xl font-bold">{lagMs}</div>
                          <div className="text-[10px] text-slate-400">ms</div>
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-slate-300 space-y-1">
                      <div>Neg share: {(shareNegative() * 100).toFixed(0)}%</div>
                      <div>Throughput: {perMin}/m</div>
                      <div>State: <span className="text-emerald-300">stable</span></div>
                    </div>
                  </div>
                </PerspectiveCard>

                <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-sm text-slate-300">Elasticsearch</div>
                    <ShieldCheck className="w-4 h-4 text-slate-300" />
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="relative w-28 h-28">
                      <div className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(#22c55e ${clamp(elasticQps / 4, 0, 100)}%, rgba(148,163,184,0.25) 0)` }} />
                      <div className="absolute inset-2 rounded-full bg-[#0b1220] ring-1 ring-white/10 flex items-center justify-center">
                        <div className="text-center">
                          <div className="text-2xl font-bold">{elasticQps}</div>
                          <div className="text-[10px] text-slate-400">QPS</div>
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-slate-300 space-y-1">
                      <div>Shards: 5 (sim)</div>
                      <div>Indexing: OK</div>
                      <div>Cache hit: 93%</div>
                    </div>
                  </div>
                </PerspectiveCard>
              </div>
            )}
          </main>

          {/* Right Sidebar: Live Stream */}
          <aside className={`${rightOpen ? "block" : "hidden"} lg:block col-span-12 lg:col-span-3 sticky lg:top-6 self-start`}>
            <PerspectiveCard className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-4">
              <div className="mb-2">
                <div className="text-sm text-slate-300">Live stream</div>
                <div className="mt-1 text-[11px] text-slate-400">Pipeline: GKE • Kafka • Elastic • FastAPI</div>
              </div>
              <div className="h-[calc(100vh-16rem)] lg:h-[calc(100vh-12rem)] overflow-auto space-y-3 pr-1">
                {filtered.slice(0, 200).map((m) => (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-xs">{m.user[0]}</div>
                        <div className="text-slate-200 font-medium">{m.user}</div>
                        <div className="text-slate-400">· {formatTime(m.ts)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pill className={sentClass(m.sentimentLabel)}>{m.sentimentLabel}</Pill>
                        <Pill className={topicClass(m.topic)}>{m.topic}</Pill>
                        {m.toxicity >= 0.6 ? (<Pill className="bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30">toxic {Math.round(m.toxicity * 100)}%</Pill>) : null}
                      </div>
                    </div>
                    <div className="mt-2 text-sm text-slate-200">{m.text}</div>
                  </motion.div>
                ))}
              </div>
            </PerspectiveCard>
          </aside>
        </div>

        {/* Footer */}
        <div className="mt-6 text-xs text-slate-400 flex items-center justify-between">
          <div>Front‑end demo: simulated stream & windowed aggregations. Hook up FastAPI → Kafka → Elastic to go live.</div>
          <div className="flex items-center gap-2 text-slate-500"><Sparkles className="w-3 h-3" /> Tips: (/) search • (P) pause • (E) export</div>
        </div>
      </div>

      {/* -------- Row PREVIEW MODAL ("preview before export/share") -------- */}
      {previewRow && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" onClick={()=>setPreviewRow(null)}>
          <div className="w-[min(92vw,52rem)] rounded-2xl bg-[#0b1220] ring-1 ring-white/10 shadow-xl" onClick={(e)=>e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="text-sm font-medium text-slate-100">Preview · {previewRow.topic} · {previewRow.time}</div>
              <button className="rounded-md bg-white/10 hover:bg-white/15 p-1 ring-1 ring-white/10" onClick={()=>setPreviewRow(null)} aria-label="Close"><X className="w-4 h-4"/></button>
            </div>
            <div className="p-5 grid grid-cols-1 lg:grid-cols-[18rem_1fr] gap-5">
              <div className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3 text-sm">
                <div className="flex items-center gap-2 text-slate-300"><Pill className={sentClass(previewRow.sentiment)}>{previewRow.sentiment}</Pill><span>User: <strong className="text-slate-100">{previewRow.user}</strong></span></div>
                <div className="mt-1 text-xs text-slate-400">Topic: {previewRow.topic} · Toxic: {Math.round(previewRow.tox*100)}%</div>
                <div className="mt-3 text-xs text-slate-500">At: {previewRow.time}</div>
              </div>
              <div className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3 text-sm text-slate-100">
                {previewRow.text}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/10">
              <button className="rounded-md bg-white/10 hover:bg-white/15 px-3 py-2 text-sm ring-1 ring-white/15 inline-flex items-center gap-2" onClick={()=>alert("Shared link (demo)")}><Share2 className="w-4 h-4"/> Share</button>
              <button className="rounded-md bg-white/10 hover:bg-white/15 px-3 py-2 text-sm ring-1 ring-white/15 inline-flex items-center gap-2" onClick={exportJSON}><Download className="w-4 h-4"/> Export</button>
            </div>
          </div>
        </div>
      )}

      {/* -------- REPORT PREVIEW MODAL -------- */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" onClick={()=>setReportOpen(false)}>
          <div className="w-[min(92vw,56rem)] rounded-2xl bg-[#0b1220] ring-1 ring-white/10 shadow-xl" onClick={(e)=>e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="text-sm font-medium text-slate-100">Report Preview · window {Math.round(windowSec/60)}m</div>
              <button className="rounded-md bg-white/10 hover:bg-white/15 p-1 ring-1 ring-white/10" onClick={()=>setReportOpen(false)} aria-label="Close"><X className="w-4 h-4"/></button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiLite label="Events" value={String(messages.length)} />
                <KpiLite label="Msgs/min" value={String(perMin)} />
                <KpiLite label="Avg Sent" value={avgSent.toFixed(2)} />
                <KpiLite label="Toxic %" value={`${toxicPct.toFixed(1)}%`} />
              </div>
              <div className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3">
                <div className="text-xs text-slate-300 mb-2">Topic distribution (current)</div>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topicBars} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeOpacity={0.15} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#9ca3af" }} interval={0} angle={-20} dy={8} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#9ca3af" }} />
                      <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="text-[11px] text-slate-400">This preview mirrors current filters and time window. Use Export to download as JSON or Share to send a link (demo actions).</div>
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/10">
              <button className="rounded-md bg-white/10 hover:bg-white/15 px-3 py-2 text-sm ring-1 ring-white/15 inline-flex items-center gap-2" onClick={exportJSON}><Download className="w-4 h-4"/> Export JSON</button>
              <button className="rounded-md bg-white/10 hover:bg-white/15 px-3 py-2 text-sm ring-1 ring-white/15 inline-flex items-center gap-2" onClick={()=>alert("Shared report link (demo)")}><Share2 className="w-4 h-4"/> Share</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ------- Small helpers used in report modal -------
function KpiLite({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3">
      <div className="text-2xl font-semibold text-white">{value}</div>
      <div className="text-[11px] text-slate-300 mt-0.5">{label}</div>
    </div>
  );
}

// =================== Minimal Self-Tests ===================
// These are lightweight console tests to help catch regressions. They do not alter UI.
function assert(condition: boolean, message: string) {
  if (!condition) {
    // eslint-disable-next-line no-console
    console.error("[SelfTest] ", message);
  }
}

function runSelfTests() {
  // Test 1: sentimentLabel thresholds
  assert(sentimentLabel(0.3) === "positive", "sentimentLabel(0.3) should be positive");
  assert(sentimentLabel(-0.5) === "negative", "sentimentLabel(-0.5) should be negative");
  assert(sentimentLabel(0.0) === "neutral", "sentimentLabel(0.0) should be neutral");

  // Test 2: topicClass returns a style string for a valid topic
  assert(typeof topicClass("Login") === "string", "topicClass should return a string for 'Login'");

  // Test 3: clamp behavior
  assert(clamp(5, 0, 4) === 4, "clamp should cap max value");
  assert(clamp(-1, 0, 4) === 0, "clamp should cap min value");

  // Test 4: formatTime returns HH:MM:SS-like string
  const t = formatTime(Date.now());
  assert(/[0-9]{2}:[0-9]{2}:[0-9]{2}/.test(t), "formatTime should produce HH:MM:SS time");
}

if (typeof window !== "undefined") {
  // Defer so it doesn't block initial paint
  setTimeout(runSelfTests, 0);
}
