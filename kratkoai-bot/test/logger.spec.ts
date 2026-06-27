import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Logger, createLogger } from '../src/utils/logger';

describe('Logger', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as any).__LOG_LEVEL__;
  });

  it('creates logger with context', () => {
    const logger = createLogger({ requestId: 'req-123' });
    expect(logger).toBeInstanceOf(Logger);
  });

  it('child logger merges context', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const parent = createLogger({ requestId: 'req-1' });
    const child = parent.child({ userId: 'user-1' });
    child.info('test');

    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged.requestId).toBe('req-1');
    expect(logged.userId).toBe('user-1');
  });

  it('outputs JSON format', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const logger = createLogger();
    logger.info('hello', { extra: 42 });

    expect(spy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged).toMatchObject({
      level: 'info',
      message: 'hello',
      extra: 42,
    });
    expect(logged.timestamp).toBeDefined();
  });

  it('debug is suppressed at default (info) level', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const logger = createLogger();
    logger.debug('hidden');
    expect(spy).not.toHaveBeenCalled();
  });

  it('info logs at default level', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    createLogger().info('visible');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('warn uses console.warn', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    createLogger().warn('heads up');
    expect(spy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged.level).toBe('warn');
  });

  it('error uses console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    createLogger().error('boom');
    expect(spy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged.level).toBe('error');
  });

  it('respects __LOG_LEVEL__ env for debug', () => {
    (globalThis as any).__LOG_LEVEL__ = 'debug';
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    createLogger().debug('now visible');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('suppresses info when level is warn', () => {
    (globalThis as any).__LOG_LEVEL__ = 'warn';
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    createLogger().info('hidden');
    expect(spy).not.toHaveBeenCalled();
  });

  it('includes custom fields in output', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    createLogger({ orgId: 'org-5' }).info('done', { duration: 120 });
    const logged = JSON.parse(spy.mock.calls[0][0] as string);
    expect(logged.orgId).toBe('org-5');
    expect(logged.duration).toBe(120);
  });
});
