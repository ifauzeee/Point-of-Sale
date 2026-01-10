/**
 * Simple Logger Utility for Smart POS Backend
 *
 * Features:
 * - Colored console output in development
 * - Structured JSON logs in production
 * - Request logging middleware
 * - Error logging with stack traces
 */

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  meta?: Record<string, any>;
}

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

const levelColors: Record<LogLevel, string> = {
  info: colors.green,
  warn: colors.yellow,
  error: colors.red,
  debug: colors.cyan,
};

const levelIcons: Record<LogLevel, string> = {
  info: 'ℹ️',
  warn: '⚠️',
  error: '❌',
  debug: '🔍',
};

const isDevelopment = process.env.NODE_ENV !== 'production';

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatLogEntry(level: LogLevel, message: string, meta?: Record<string, any>): LogEntry {
  return {
    timestamp: formatTimestamp(),
    level,
    message,
    meta,
  };
}

function consoleLog(level: LogLevel, message: string, meta?: Record<string, any>): void {
  const entry = formatLogEntry(level, message, meta);

  if (isDevelopment) {
    const color = levelColors[level];
    const icon = levelIcons[level];
    const timestamp = new Date().toLocaleTimeString();

    console.log(`${color}${icon} [${timestamp}] ${level.toUpperCase()}${colors.reset}: ${message}`);

    if (meta && Object.keys(meta).length > 0) {
      console.log(`   ${colors.cyan}→${colors.reset}`, meta);
    }
  } else {
    console.log(JSON.stringify(entry));
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, any>) => consoleLog('info', message, meta),
  warn: (message: string, meta?: Record<string, any>) => consoleLog('warn', message, meta),
  error: (message: string, meta?: Record<string, any>) => consoleLog('error', message, meta),
  debug: (message: string, meta?: Record<string, any>) => {
    if (isDevelopment) {
      consoleLog('debug', message, meta);
    }
  },
};

/**
 * Express middleware for request logging
 */
export function requestLogger(req: any, res: any, next: any): void {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection?.remoteAddress,
    };

    if (res.statusCode >= 400) {
      logger.warn(`${req.method} ${req.originalUrl} ${res.statusCode}`, logData);
    } else {
      logger.info(`${req.method} ${req.originalUrl} ${res.statusCode}`, logData);
    }
  });

  next();
}

/**
 * Log error with full stack trace
 */
export function logError(error: Error, context?: string): void {
  logger.error(context ? `${context}: ${error.message}` : error.message, {
    name: error.name,
    stack: error.stack,
  });
}

export default logger;
