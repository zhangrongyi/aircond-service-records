"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { JobPatch } from "@/lib/jobs";
import { deepMerge } from "@/lib/merge";

export type SaveState = { kind: "saved" | "saving" | "failed" } | { kind: "error"; code: string };

/** Collects edits, sends them together, and keeps them until the server confirms. Weak Wi-Fi must not lose work. */
export function useAutosave(jobId: string) {
  const [state, setState] = useState<SaveState>({ kind: "saved" });
  const pending = useRef<JobPatch>({});
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dirty = () => Object.keys(pending.current).length > 0;

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (running.current && !(await running.current)) return false;
    if (!dirty()) return true;
    const batch = pending.current;
    pending.current = {};
    setState({ kind: "saving" });
    const run = (async () => {
      try {
        await api(`/api/jobs/${jobId}`, "PATCH", batch);
        if (!dirty()) setState({ kind: "saved" });
        return true;
      } catch (e) {
        pending.current = deepMerge(batch, pending.current);
        const rejected = e instanceof ApiError && e.status >= 400 && e.status < 500;
        setState(rejected ? { kind: "error", code: e.code } : { kind: "failed" });
        // A dropped connection fixes itself; a refused value needs the person to change it.
        if (!rejected) timer.current = setTimeout(() => void flush(), 4000);
        return false;
      } finally { running.current = null; }
    })();
    running.current = run;
    return run;
  }, [jobId]);

  const save = useCallback((patch: JobPatch) => {
    pending.current = deepMerge(pending.current, patch);
    setState({ kind: "saving" });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  }, [flush]);

  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden" && dirty()) void flush();
    };
    const warn = (e: BeforeUnloadEvent) => { if (dirty() || running.current) { void flush(); e.preventDefault(); } };
    const online = () => void flush();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", online);
      if (dirty()) void flush();
    };
  }, [flush]);

  return { state, save, flush };
}
