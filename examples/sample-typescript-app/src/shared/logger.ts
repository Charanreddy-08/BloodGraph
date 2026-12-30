type Level = "debug" | "info" | "warn" | "error";

function write(level: Level, msg: string) {
  console.log(JSON.stringify({ level, msg, at: new Date().toISOString() }));
}

export const logger = {
  debug: (m: string) => write("debug", m),
  info: (m: string) => write("info", m),
  warn: (m: string) => write("warn", m),
  error: (m: string) => write("error", m),
};
