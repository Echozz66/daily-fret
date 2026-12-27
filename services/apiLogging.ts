import { NextApiRequest, NextApiResponse } from "next";
import axios from "axios";

const REDACTED_KEYS = new Set([
  "password",
  "confirmPassword",
  "token",
  "authToken",
  "authorization",
]);

function redactBody(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(redactBody);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = REDACTED_KEYS.has(k) ? "[REDACTED]" : redactBody(v);
  }
  return out;
}

class LogForwarderClient {
  logServiceUrl: string;
  batchSize: number;
  batchTimeout: number;
  logQueue: any[];
  batchTimer: null | NodeJS.Timeout;

  constructor() {
    this.logServiceUrl = process.env.LOG_SERVICE_URL?.trim() || "";
    this.batchSize = parseInt(process.env.NEXT_PUBLIC_LOG_BATCH_SIZE || "10");
    this.batchTimeout = parseInt(
      process.env.NEXT_PUBLIC_LOG_BATCH_TIMEOUT || "5000"
    );
    this.logQueue = [];
    this.batchTimer = null;

    if (this.logServiceUrl) {
      this.startBatchProcessor();
    }
  }

  private get enabled() {
    return this.logServiceUrl !== "";
  }

  logRequest(method, url, statusCode, responseTime, additionalData = {}) {
    if (!this.enabled) return;
    this.addToQueue({
      level: "info",
      message: `${method} ${url}`,
      meta: {
        type: "api_request",
        method,
        url,
        statusCode,
        responseTime,
        timestamp: new Date().toISOString(),
        ...additionalData,
      },
    });
  }

  logError(error, additionalData = {}) {
    if (!this.enabled) return;
    this.addToQueue({
      level: "error",
      message: error.message || "Unknown error",
      meta: {
        type: "api_error",
        stack: error.stack,
        timestamp: new Date().toISOString(),
        ...additionalData,
      },
    });
  }

  log(level, message, meta = {}) {
    if (!this.enabled) return;
    this.addToQueue({
      level,
      message,
      meta: { ...meta, timestamp: new Date().toISOString() },
    });
  }

  addToQueue(logData) {
    if (!this.enabled) return;
    this.logQueue.push(logData);
    if (this.logQueue.length >= this.batchSize) {
      this.flushQueue();
    }
  }

  startBatchProcessor() {
    this.batchTimer = setInterval(() => {
      if (this.logQueue.length > 0) this.flushQueue();
    }, this.batchTimeout);
  }

  async flushQueue() {
    if (!this.enabled || this.logQueue.length === 0) return;
    const logs = [...this.logQueue];
    this.logQueue = [];
    try {
      await (axios as any).post(`${this.logServiceUrl}/logs/batch`, { logs });
    } catch {
      this.logQueue.unshift(...logs);
      if (this.logQueue.length > 1000) {
        this.logQueue = this.logQueue.slice(-500);
      }
    }
  }

  async shutdown() {
    if (this.batchTimer) {
      clearInterval(this.batchTimer);
      this.batchTimer = null;
    }
    if (this.logQueue.length > 0) await this.flushQueue();
  }
}

const logForwarderClient = new LogForwarderClient();

export function withLogging(
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void>
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const startTime = Date.now();
    try {
      await handler(req, res);
      logForwarderClient.logRequest(
        req.method || "UNKNOWN",
        req.url || "unknown",
        res.statusCode,
        Date.now() - startTime,
        {
          query: req.query,
          body: redactBody(req.body),
          userAgent: req.headers["user-agent"],
          referer: req.headers.referer,
          ip: req.headers["x-forwarded-for"] || req.socket?.remoteAddress,
        }
      );
    } catch (error) {
      logForwarderClient.logError(error as Error, {
        method: req.method,
        url: req.url,
        query: req.query,
        userAgent: req.headers["user-agent"],
        ip: req.headers["x-forwarded-for"] || req.socket?.remoteAddress,
        responseTime: Date.now() - startTime,
      });
      throw error;
    }
  };
}

export function logApiRequest(
  req: NextApiRequest,
  res: NextApiResponse,
  responseTime: number,
  additionalData = {}
) {
  logForwarderClient.logRequest(
    req.method || "UNKNOWN",
    req.url || "unknown",
    res.statusCode,
    responseTime,
    {
      query: req.query,
      userAgent: req.headers["user-agent"],
      referer: req.headers.referer,
      ip: req.headers["x-forwarded-for"] || req.socket?.remoteAddress,
      ...additionalData,
    }
  );
}

export function logApiError(
  error: Error,
  req: NextApiRequest,
  additionalData = {}
) {
  logForwarderClient.logError(error, {
    method: req.method,
    url: req.url,
    query: req.query,
    userAgent: req.headers["user-agent"],
    ip: req.headers["x-forwarded-for"] || req.socket?.remoteAddress,
    ...additionalData,
  });
}
