"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Area,
  AreaChart,
} from "recharts";

const START_DATE = new Date("2026-05-01");
const TOTAL_DAYS = 365 * 4;
const TARGET = 1_000_000;
const RECORD_ID = 1;

type HistoryEntry = { date: string; value: number };
type CheckedDays = Record<string, boolean>;

interface CheckinRecord {
  id: number;
  current_value: number;
  daily_rate: number;
  history: HistoryEntry[];
  checked_days: CheckedDays;
}

function formatCurrency(val: number) {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(3)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(3)}K`;
  return `$${val.toFixed(4)}`;
}

function getDaysUntilMillion(value: number, rate: number) {
  if (rate <= 0) return Infinity;
  return Math.ceil(Math.log(TARGET / value) / Math.log(1 + rate));
}

function generateDays() {
  const days: string[] = [];
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const d = new Date(START_DATE);
    d.setDate(START_DATE.getDate() + i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

const ALL_DAYS = generateDays();
const TODAY = new Date().toISOString().split("T")[0];

export default function Page() {
  const [value, setValue] = useState(1.95);
  const [rate, setRate] = useState(0.009);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [checkedDays, setCheckedDays] = useState<CheckedDays>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"dashboard" | "calendar">("dashboard");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      // FIX: Use .eq + .maybeSingle() instead of .limit(1).single()
      // .single() throws 400 when 0 rows found; .maybeSingle() returns null safely
      const { data, error: fetchError } = await supabase
        .from("checkins")
        .select("*")
        .eq("id", RECORD_ID)
        .maybeSingle();

      if (fetchError) {
        setError(`Database error: ${fetchError.message}`);
        return;
      }

      if (data) {
        setValue(data.current_value ?? 1.95);
        setRate(data.daily_rate ?? 0.009);
        setHistory(data.history ?? []);
        setCheckedDays(data.checked_days ?? {});
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`Connection error: ${message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (newValue: number, newHistory: HistoryEntry[], newChecked: CheckedDays, newRate: number) => {
    setSaving(true);
    try {
      const record: CheckinRecord = {
        id: RECORD_ID,
        current_value: newValue,
        daily_rate: newRate,
        history: newHistory,
        checked_days: newChecked,
      };
      const { error: upsertError } = await supabase
        .from("checkins")
        .upsert(record, { onConflict: "id" });

      if (upsertError) {
        showToast(`Save failed: ${upsertError.message}`, "error");
      } else {
        showToast("Saved ✓");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      showToast(`Error: ${message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const checkin = (date: string) => {
    if (checkedDays[date]) return;
    const newValue = value * (1 + rate);
    const newHistory: HistoryEntry[] = [...history, { date, value: parseFloat(newValue.toFixed(8)) }];
    const newChecked = { ...checkedDays, [date]: true };
    setValue(newValue);
    setHistory(newHistory);
    setCheckedDays(newChecked);
    save(newValue, newHistory, newChecked, rate);
  };

  const applyLoss = () => {
    const newValue = value * 0.99;
    const newHistory: HistoryEntry[] = [...history, { date: TODAY, value: parseFloat(newValue.toFixed(8)) }];
    setValue(newValue);
    setHistory(newHistory);
    save(newValue, newHistory, checkedDays, rate);
  };

  const updateRate = (newRate: number) => {
    setRate(newRate);
    save(value, history, checkedDays, newRate);
  };

  const resetAll = async () => {
    if (!confirm("Reset all data to defaults?")) return;
    setValue(1.95); setRate(0.009); setHistory([]); setCheckedDays({});
    await save(1.95, [], {}, 0.009);
  };

  const progress = Math.min((value / TARGET) * 100, 100);
  const daysLeft = getDaysUntilMillion(value, rate);
  const totalChecked = Object.keys(checkedDays).length;
  const streak = (() => {
    let s = 0;
    const sorted = [...ALL_DAYS].filter(d => d <= TODAY).reverse();
    for (const d of sorted) { if (checkedDays[d]) s++; else break; }
    return s;
  })();
  const chartData = history.slice(-60).map(h => ({ date: h.date, value: parseFloat(h.value.toFixed(6)) }));

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading your tracker…</p>
      </div>
    );
  }

  return (
    <div className="app">
      {toast && <div className={`toast toast--${toast.type}`}>{toast.msg}</div>}
      {error && (
        <div className="error-banner">
          <span>⚠ {error}</span>
          <button onClick={load}>Retry</button>
        </div>
      )}

      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-icon">📈</span>
            <div>
              <h1>CryptoGrow</h1>
              <p>Daily Compounding Tracker</p>
            </div>
          </div>
          <div className="header-right">
            {saving && <span className="saving-badge">Saving…</span>}
            <button className="reset-btn" onClick={resetAll}>Reset</button>
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${activeTab === "dashboard" ? "tab--active" : ""}`} onClick={() => setActiveTab("dashboard")}>Dashboard</button>
          <button className={`tab ${activeTab === "calendar" ? "tab--active" : ""}`} onClick={() => setActiveTab("calendar")}>Check-in Calendar</button>
        </div>
      </header>

      <main className="main">
        {activeTab === "dashboard" && (
          <>
            <div className="stat-grid">
              <div className="stat-card stat-card--primary">
                <p className="stat-label">Portfolio Value</p>
                <p className="stat-value">{formatCurrency(value)}</p>
                <p className="stat-sub">{progress < 0.01 ? "<0.01" : progress.toFixed(4)}% of $1M goal</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Days to $1M</p>
                <p className="stat-value stat-value--accent">{daysLeft === Infinity ? "∞" : daysLeft.toLocaleString()}</p>
                <p className="stat-sub">at {(rate * 100).toFixed(2)}% daily</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Check-ins</p>
                <p className="stat-value stat-value--green">{totalChecked}</p>
                <p className="stat-sub">days completed</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Current Streak</p>
                <p className="stat-value stat-value--yellow">{streak}</p>
                <p className="stat-sub">consecutive days</p>
              </div>
            </div>

            <div className="card">
              <div className="progress-header">
                <span className="card-title">Progress to $1,000,000</span>
                <span className="progress-pct">{progress < 0.01 ? "<0.01%" : `${progress.toFixed(4)}%`}</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${Math.max(progress, 0.5)}%` }} />
              </div>
              <div className="progress-labels">
                <span>{formatCurrency(value)}</span>
                <span>$1,000,000</span>
              </div>
            </div>

            <div className="two-col">
              <div className="card">
                <h2 className="card-title">Controls</h2>
                <label className="field-label">Daily Growth Rate (%)</label>
                <div className="rate-row">
                  <input
                    type="number" step="0.01" min="0" max="100"
                    value={(rate * 100).toFixed(2)}
                    onChange={e => updateRate(Math.max(0, Number(e.target.value) / 100))}
                    className="rate-input"
                  />
                  <span className="rate-suffix">%</span>
                </div>
                <label className="field-label mt">Today&apos;s Check-in</label>
                <button className="btn btn--primary" onClick={() => checkin(TODAY)} disabled={!!checkedDays[TODAY]}>
                  {checkedDays[TODAY] ? "✓ Already Checked In Today" : `Check In Today (+${(rate * 100).toFixed(2)}%)`}
                </button>
                <label className="field-label mt">Record a Loss</label>
                <button className="btn btn--danger" onClick={applyLoss}>Apply -1% Loss</button>
                <div className="estimate-box">
                  <p className="estimate-title">Compound Estimate</p>
                  <div className="estimate-row"><span>30 days</span><span>{formatCurrency(value * Math.pow(1 + rate, 30))}</span></div>
                  <div className="estimate-row"><span>90 days</span><span>{formatCurrency(value * Math.pow(1 + rate, 90))}</span></div>
                  <div className="estimate-row"><span>1 year</span><span>{formatCurrency(value * Math.pow(1 + rate, 365))}</span></div>
                </div>
              </div>

              <div className="card">
                <h2 className="card-title">Growth History</h2>
                {chartData.length < 2 ? (
                  <div className="chart-empty">Check in a few days to see your growth chart</div>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="valueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6ee7b7" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#6ee7b7" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: any) => formatCurrency(v)} width={80} />
                      <Tooltip
                            formatter={(value: any) => {
                              if (value == null) return ["$0", "Portfolio"];
                              return [formatCurrency(Number(value)), "Portfolio"];
                            }}
                          />
                      <Area type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} fill="url(#valueGrad)" dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === "calendar" && (
          <div className="card">
            <h2 className="card-title">4-Year Check-in Calendar</h2>
            <p className="calendar-hint">Check in each day to compound your portfolio value.</p>
            <div className="table-wrapper">
              <table className="checkin-table">
                <thead>
                  <tr>
                    <th>Day</th><th>Date</th><th>Status</th><th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {ALL_DAYS.map((date, idx) => {
                    const isToday = date === TODAY;
                    const checked = !!checkedDays[date];
                    const isPast = date < TODAY;
                    return (
                      <tr key={date} className={`${isToday ? "row--today" : ""} ${checked ? "row--checked" : ""} ${isPast && !checked ? "row--missed" : ""}`}>
                        <td className="day-num">{idx + 1}</td>
                        <td>{date}{isToday && <span className="today-badge">TODAY</span>}</td>
                        <td>
                          {checked ? <span className="status status--done">✓ Done</span>
                            : isPast ? <span className="status status--missed">Missed</span>
                            : <span className="status status--pending">Pending</span>}
                        </td>
                        <td>
                          <button className={`check-btn ${checked ? "check-btn--done" : ""}`} onClick={() => checkin(date)} disabled={checked}>
                            {checked ? "Checked ✓" : "Check In"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
