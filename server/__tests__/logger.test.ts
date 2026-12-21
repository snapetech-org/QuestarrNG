import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Writable } from "node:stream";
import path from "node:path";

function createTransportStub(): Writable {
  return new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
}

describe("Logger Module", () => {
  const originalEnv = process.env.NODE_ENV;
  const originalLogLevel = process.env.LOG_LEVEL;
  const originalLogFile = process.env.QUESTARR_LOG_FILE;

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.NODE_ENV = originalEnv;
    if (originalLogLevel !== undefined) {
      process.env.LOG_LEVEL = originalLogLevel;
    } else {
      delete process.env.LOG_LEVEL;
    }
    if (originalLogFile !== undefined) {
      process.env.QUESTARR_LOG_FILE = originalLogFile;
    } else {
      delete process.env.QUESTARR_LOG_FILE;
    }
  });

  it("should export logger and child loggers", async () => {
    const loggerModule = await import("../logger.js");

    expect(loggerModule.logger).toBeDefined();
    expect(loggerModule.igdbLogger).toBeDefined();
    expect(loggerModule.routesLogger).toBeDefined();
    expect(loggerModule.expressLogger).toBeDefined();
    expect(loggerModule.downloadersLogger).toBeDefined();
    expect(loggerModule.torznabLogger).toBeDefined();
    expect(loggerModule.middlewareLogger).toBeDefined();
  });

  it("should create child loggers with module property", async () => {
    const loggerModule = await import("../logger.js");

    // Check that child loggers have the module property set
    expect(loggerModule.igdbLogger.bindings()).toHaveProperty("module", "igdb");
    expect(loggerModule.routesLogger.bindings()).toHaveProperty("module", "routes");
    expect(loggerModule.expressLogger.bindings()).toHaveProperty("module", "express");
    expect(loggerModule.downloadersLogger.bindings()).toHaveProperty("module", "downloaders");
    expect(loggerModule.torznabLogger.bindings()).toHaveProperty("module", "torznab");
    expect(loggerModule.middlewareLogger.bindings()).toHaveProperty("module", "middleware");
  });

  it("should respect LOG_LEVEL environment variable", async () => {
    process.env.LOG_LEVEL = "debug";

    const loggerModule = await import("../logger.js");

    expect(loggerModule.logger.level).toBe("debug");
  });

  it("should default to debug level when LOG_LEVEL is not set", async () => {
    delete process.env.LOG_LEVEL;

    const loggerModule = await import("../logger.js");

    expect(loggerModule.logger.level).toBe("debug");
  });

  it("should default to info level in production when LOG_LEVEL is not set", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.LOG_LEVEL;

    const loggerModule = await import("../logger.js");

    expect(loggerModule.logger.level).toBe("info");
  });

  it("should still let LOG_LEVEL override the production default", async () => {
    process.env.NODE_ENV = "production";
    process.env.LOG_LEVEL = "warn";

    const loggerModule = await import("../logger.js");

    expect(loggerModule.logger.level).toBe("warn");
  });

  it("redacts secret-shaped fields from structured log objects before they hit the sink", async () => {
    const loggerModule = await import("../logger.js");
    const { logEmitter } = await import("../log-events.js");

    const line: string = await new Promise((resolve) => {
      logEmitter.once("line", (l: string) => resolve(l));
      loggerModule.logger.info(
        {
          apiKey: "super-secret-value",
          token: "abc123",
          nested: { password: "hunter2" },
          safe: "keep-me",
        },
        "redaction marker message"
      );
    });

    expect(line).not.toContain("super-secret-value");
    expect(line).not.toContain("hunter2");

    const parsed = JSON.parse(line);
    expect(parsed).toMatchObject({
      apiKey: "[redacted]",
      token: "[redacted]",
      nested: { password: "[redacted]" },
      safe: "keep-me",
    });
  });

  it("redacts message text and child bindings before they hit the sink", async () => {
    const loggerModule = await import("../logger.js");
    const { logEmitter } = await import("../log-events.js");
    const lines: string[] = [];
    const onLine = (line: string) => lines.push(line);
    logEmitter.on("line", onLine);

    loggerModule.logger.info("apiKey=message-secret");
    loggerModule.logger.info("password=%s", "formatted-secret");
    loggerModule.logger.child({ token: "child-secret" }).info("safe child message");

    await new Promise((resolve) => setImmediate(resolve));
    logEmitter.off("line", onLine);

    expect(lines).toHaveLength(3);
    expect(lines.join("\n")).not.toContain("message-secret");
    expect(lines.join("\n")).not.toContain("formatted-secret");
    expect(lines.join("\n")).not.toContain("child-secret");
    expect(JSON.parse(lines[0])).toMatchObject({ msg: "apiKey=[redacted]" });
    expect(JSON.parse(lines[1])).toMatchObject({ msg: "password=[redacted]" });
    expect(JSON.parse(lines[2])).toMatchObject({ token: "[redacted]" });
  });

  it("configures the pino-pretty stdout target outside of production", async () => {
    process.env.NODE_ENV = "development";

    const pinoModule = await import("pino");
    const transportSpy = vi
      .spyOn(pinoModule.default, "transport")
      .mockReturnValue(createTransportStub() as never);

    await import("../logger.js");

    expect(transportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        targets: expect.arrayContaining([expect.objectContaining({ target: "pino-pretty" })]),
      })
    );
  });

  it("configures the raw stdout file target when NODE_ENV is production", async () => {
    process.env.NODE_ENV = "production";

    const pinoModule = await import("pino");
    const transportSpy = vi
      .spyOn(pinoModule.default, "transport")
      .mockReturnValue(createTransportStub() as never);

    await import("../logger.js");

    expect(transportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        targets: expect.arrayContaining([
          expect.objectContaining({
            target: "pino/file",
            options: expect.objectContaining({ destination: 1 }),
          }),
        ]),
      })
    );
  });

  it("writes the file target to QUESTARR_LOG_FILE when configured", async () => {
    process.env.NODE_ENV = "production";
    process.env.QUESTARR_LOG_FILE = "/tmp/questarr-logs/server.log";

    const pinoModule = await import("pino");
    const transportSpy = vi
      .spyOn(pinoModule.default, "transport")
      .mockReturnValue(createTransportStub() as never);

    await import("../logger.js");

    expect(transportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        targets: expect.arrayContaining([
          expect.objectContaining({
            target: "pino/file",
            options: expect.objectContaining({
              destination: path.resolve("/tmp/questarr-logs/server.log"),
            }),
          }),
        ]),
      })
    );
  });
});
