export type Insight = {
  finding: string;
  posting_count: number;
  confidence: "Low" | "Medium" | "High";
  source_ids: string[];
};

export type NameCount = { name: string; count: number; source_ids: string[] };

export type MarketAnalysis = {
  search_date: string;
  posting_count: number;
  target: number;
  recent_count: number;
  top_employers: NameCount[];
  pay: { currency: string; median: number; p25: number; p75: number; source_ids: string[] } | null;
  top_skills: NameCount[];
  unextracted_ids: string[];
};

export type MarketBrief = {
  role: string;
  location: string;
  summary: string;
  insights: Insight[];
  recommendation: { job_title: string; salary_band: string | null; top_skills: string[] };
  outlook: { rating: "Favourable" | "Competitive" | "Hard to fill"; reason: string };
  run_notes: string[];
  analysis: MarketAnalysis;
  sources: Record<string, string>;
};

export type SearchPlan = {
  titles: string[];
  location: string;
  country: string;
  days_back: number;
  target: number;
};

export type PlanEdit = Partial<Pick<SearchPlan, "titles" | "location" | "days_back" | "target">>;

export type Preferences = {
  currency: string | null;
  work_arrangement: string | null;
  days_back: number | null;
  target: number | null;
  recent_searches: string[];
};

export type RunResponse =
  | { thread_id: string; status: "questions"; questions: string[] }
  | { thread_id: string; status: "plan"; plan: SearchPlan }
  | { thread_id: string; status: "done"; brief: MarketBrief; markdown: string; search_notes: string[] }
  | { thread_id: string; status: "stopped"; message: string; notes: string[] };

export type Provider = { id: string; name: string; model: string; available: boolean; fallback: string | null };

export async function getProviders(): Promise<Provider[]> {
  const response = await fetch("/api/providers");
  if (!response.ok) throw new Error("Could not load models.");
  return response.json();
}

async function post(url: string, body: unknown): Promise<RunResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Request failed.");
  }
  return data;
}

const USER_KEY = "scout-user-id";
export function userId(): string {
  try {
    let id = localStorage.getItem(USER_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(USER_KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}

export const startRun = (request: string, provider: string | null) =>
  post("/api/runs", { request, provider, user_id: userId() });

export const sendPlan = (threadId: string, edit: PlanEdit) => post(`/api/runs/${threadId}/plan`, edit);

export async function getMemory(): Promise<Preferences> {
  const response = await fetch(`/api/memory/${userId()}`);
  if (!response.ok) throw new Error("Could not load memory.");
  return response.json();
}

export async function clearMemory(): Promise<void> {
  await fetch(`/api/memory/${userId()}`, { method: "DELETE" });
}

export const sendAnswers = (threadId: string, answers: Record<string, string>) =>
  post(`/api/runs/${threadId}/answers`, { answers });
