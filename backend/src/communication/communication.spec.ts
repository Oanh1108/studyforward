import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatRequestDto } from './communication.dto.js';
import { CommunicationService, toContents } from './communication.service.js';

const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = (body: unknown) => pipe.transform(body, { type: 'body', metatype: ChatRequestDto });

describe('chat request', () => {
  it('reaches the service with the conversation intact (whitelist used to strip everything)', async () => {
    const got = await validate({ scenarioId: 'coffee-shop', messages: [{ role: 'user', text: 'A latte, please.' }], scenarioTag: 'ignored' });
    expect(got.scenarioId).toBe('coffee-shop');
    expect(got.messages).toEqual([{ role: 'user', text: 'A latte, please.' }]);
    expect(got).not.toHaveProperty('scenarioTag');
  });

  it('refuses unknown scenarios, roles and oversized messages', async () => {
    await expect(validate({})).rejects.toMatchObject({ status: 400 });
    await expect(validate({ scenarioId: 'hotel', messages: [{ role: 'system', text: 'x' }] })).rejects.toMatchObject({ status: 400 });
    await expect(validate({ scenarioId: 'hotel', messages: [{ role: 'user', text: 'a'.repeat(1001) }] })).rejects.toMatchObject({ status: 400 });
  });
});

describe('toContents', () => {
  it('asks for a greeting when nothing was said yet', () => {
    expect(toContents([])).toHaveLength(1);
  });

  it('keeps each learner message once and starts with a learner turn', () => {
    const out = toContents([{ role: 'model', text: 'Hi!' }, { role: 'user', text: 'A latte.' }]);
    expect(out.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(out.filter((c) => c.parts[0].text === 'A latte.')).toHaveLength(1);
  });
});

describe('CommunicationService.chat', () => {
  const repo = () => ({ findOne: vi.fn(async () => ({ xpPoints: 0 })), create: vi.fn((v: object) => ({ ...v })), save: vi.fn() });
  const answer = (body: object) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }) });
  const make = (scenarios: { promptOf: (id: string) => Promise<unknown> } = { promptOf: async () => undefined }) => {
    const users = repo();
    const activity = { ...repo(), findOne: vi.fn(async () => null) };
    return { users, service: new CommunicationService(users as never, activity as never, scenarios as never) };
  };

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'key';
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    vi.unstubAllGlobals();
  });

  it('plays the chosen role and rewards a message the learner sent, not the greeting', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => answer({ reply: 'Sure!', suggestions: [{ en: 'Thanks', vi: 'Cảm ơn' }, { en: '' }] }));
    vi.stubGlobal('fetch', fetchMock);
    const { service, users } = make();

    const greeting = await service.chat(1, { scenarioId: 'coffee-shop', messages: [] });
    expect(greeting.xpEarned).toBe(0);
    expect(users.save).not.toHaveBeenCalled();

    const reply = await service.chat(1, { scenarioId: 'coffee-shop', messages: [{ role: 'user', text: 'A latte.' }] });
    expect(reply).toMatchObject({ reply: 'Sure!', xpEarned: 2, suggestions: [{ en: 'Thanks', vi: 'Cảm ơn' }] });
    const sent = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(sent.systemInstruction.parts[0].text).toContain('barista');
    expect(sent.contents.at(-1).parts[0].text).toBe('A latte.');
  });

  it('plays a scenario an admin added, and refuses one that does not exist', async () => {
    const fetchMock = vi.fn(async () => answer({ reply: 'Welcome to the bank.' }));
    vi.stubGlobal('fetch', fetchMock);
    const { service } = make({ promptOf: async (id: string) => (id === 'c-7' ? { tag: 'At the bank', level: 'A2', role: 'A bank teller', userRole: 'A customer', setting: 'Bank counter', goals: ['a', 'b', 'c'] } : undefined) });
    await service.chat(1, { scenarioId: 'c-7', messages: [] });
    const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.systemInstruction.parts[0].text).toContain('bank teller');
    await expect(service.chat(1, { scenarioId: 'c-8', messages: [] })).rejects.toMatchObject({ status: 400 });
    await expect(service.chat(1, { scenarioId: 'toString', messages: [] })).rejects.toMatchObject({ status: 400 });
  });

  it('says so instead of inventing a reply when the model gives nothing usable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ reply: '' })));
    await expect(make().service.chat(1, { scenarioId: 'hotel' })).rejects.toMatchObject({ status: 503 });
  });

  it('limits how fast one account can call the model', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ reply: 'Hi' })));
    const { service } = make();
    for (let i = 0; i < 30; i++) await service.chat(7, { scenarioId: 'hotel' });
    await expect(service.chat(7, { scenarioId: 'hotel' })).rejects.toMatchObject({ status: 429 });
    await expect(service.chat(8, { scenarioId: 'hotel' })).resolves.toMatchObject({ reply: 'Hi' });
  });
});
