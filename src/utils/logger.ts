import { createLogger, format, transports } from "winston";

// const logger = createLogger({
//   level: "info", // default level
//   format: format.combine(
//     format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
//     format.errors({ stack: true }), // log error stack
//     format.splat(),
//     format.json()
//   ),
//   defaultMeta: { service: "auth-service" },
//   transports: [
//     new transports.Console({
//       format: format.combine(format.colorize(), format.simple())
//     }),
//     new transports.File({ filename: "logs/error.log", level: "error" }),
//     new transports.File({ filename: "logs/combined.log" }),
//   ],
// });

const logger = createLogger({
  level: "debug", // can be 'info' or 'warn' in production
  format: format.combine(
    format.colorize(),
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    format.printf(({ timestamp, level, message, stack }) => {
      return stack
        ? `[${timestamp}] ${level}: ${message}\n${stack}`
        : `[${timestamp}] ${level}: ${message}`;
    })
  ),
  transports: [new transports.Console()],
});

export default logger;