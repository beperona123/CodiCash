import { useEffect, useState } from "react";
import api from "../api/axios-client";

export const DEMO_DISABLED_MESSAGE = "Ação indisponível no modo demonstração.";

export interface DemoStatus {
  demoMode: boolean;
  demoCredentials?: {
    email: string;
    password: string;
  };
  resetIntervalHours?: number;
  maxRecords?: number;
  lastResetAt?: string | null;
}

const initialDemoMode = import.meta.env.VITE_DEMO_MODE === "true";

let cachedDemoStatus: DemoStatus | null = null;
let inflightRequest: Promise<DemoStatus> | null = null;

async function fetchDemoStatus(): Promise<DemoStatus> {
  if (cachedDemoStatus) return cachedDemoStatus;
  if (inflightRequest) return inflightRequest;

  inflightRequest = api
    .get<DemoStatus>("/demo/status")
    .then((res) => {
      cachedDemoStatus = res.data;
      return res.data;
    })
    .catch(() => ({ demoMode: initialDemoMode }))
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}

export function useDemoStatus() {
  const [status, setStatus] = useState<DemoStatus>(
    cachedDemoStatus ?? { demoMode: initialDemoMode },
  );

  useEffect(() => {
    let active = true;
    fetchDemoStatus().then((data) => {
      if (active) setStatus(data);
    });
    return () => {
      active = false;
    };
  }, []);

  return status;
}
