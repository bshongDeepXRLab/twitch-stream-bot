import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import * as path from 'path';

let globalLogLevel: string = 'info';

export function setGlobalLogLevel(level: string): void {
  globalLogLevel = level;
}

export function createLogger(label: string): winston.Logger {
  const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.label({ label }),
    winston.format.printf(({ timestamp, label, level, message, ...meta }) => {
      const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
      return `[${timestamp}] [${label}] ${level.toUpperCase()}: ${message}${metaStr}`;
    })
  );

  const transports: winston.transport[] = [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        logFormat
      ),
    }),
  ];

  return winston.createLogger({
    level: globalLogLevel,
    format: logFormat,
    transports,
  });
}

export function createChatFileLogger(logDir: string): winston.Logger {
  const transport = new DailyRotateFile({
    dirname: logDir,
    filename: 'chat-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '10m',
    maxFiles: '30d',
    format: winston.format.combine(
      winston.format.timestamp({ format: 'HH:mm:ss' }),
      winston.format.printf(({ timestamp, message }) => {
        return `[${timestamp}] ${message}`;
      })
    ),
  });

  return winston.createLogger({
    level: 'info',
    transports: [transport],
  });
}
