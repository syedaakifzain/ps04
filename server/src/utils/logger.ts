export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  error?: string;
}

class Logger {
  private formatLog(level: LogLevel, message: string, context?: Record<string, unknown>, error?: Error | unknown): string {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (context && Object.keys(context).length > 0) {
      entry.context = context;
    }

    if (error) {
      entry.error = error instanceof Error ? error.stack || error.message : String(error);
    }

    return JSON.stringify(entry);
  }

  info(message: string, context?: Record<string, unknown>) {
    console.log(this.formatLog('info', message, context));
  }

  warn(message: string, context?: Record<string, unknown>) {
    console.warn(this.formatLog('warn', message, context));
  }

  error(message: string, error?: Error | unknown, context?: Record<string, unknown>) {
    console.error(this.formatLog('error', message, context, error));
  }

  debug(message: string, context?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(this.formatLog('debug', message, context));
    }
  }
}

export const logger = new Logger();
