import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { config } from '../config/config';

// ---------------------------------------------------------------------------
// Ensure log directory exists
// ---------------------------------------------------------------------------
const logDir = path.dirname(path.resolve(process.cwd(), config.logging.file));
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// ---------------------------------------------------------------------------
// Custom log format
// ---------------------------------------------------------------------------
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length
      ? ` ${JSON.stringify(meta)}`
      : '';
    const stackStr = stack ? `\n${stack}` : '';
    return `[${timestamp}] ${level.toUpperCase().padEnd(7)} ${message}${metaStr}${stackStr}`;
  }),
);

const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.colorize({ all: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length
      ? ` ${JSON.stringify(meta)}`
      : '';
    const stackStr = stack ? `\n${stack}` : '';
    return `[${timestamp}] ${level} ${message}${metaStr}${stackStr}`;
  }),
);

// ---------------------------------------------------------------------------
// Transports
// ---------------------------------------------------------------------------
const transports: winston.transport[] = [
  new winston.transports.Console({
    format: consoleFormat,
  }),
];

if (!config.logging.consoleOnly) {
  transports.push(
    new winston.transports.File({
      filename: path.resolve(process.cwd(), config.logging.file),
      format: logFormat,
      maxsize: 10 * 1024 * 1024, // 10 MB
      maxFiles: 5,
      tailable: true,
    }),
  );
}

// ---------------------------------------------------------------------------
// Logger instance
// ---------------------------------------------------------------------------
export const logger = winston.createLogger({
  level: config.logging.level,
  transports,
  exceptionHandlers: config.logging.consoleOnly
    ? [new winston.transports.Console({ format: consoleFormat })]
    : [
        new winston.transports.File({
          filename: path.resolve(process.cwd(), 'logs/exceptions.log'),
          format: logFormat,
        }),
      ],
  rejectionHandlers: config.logging.consoleOnly
    ? [new winston.transports.Console({ format: consoleFormat })]
    : [
        new winston.transports.File({
          filename: path.resolve(process.cwd(), 'logs/rejections.log'),
          format: logFormat,
        }),
      ],
});

export default logger;
