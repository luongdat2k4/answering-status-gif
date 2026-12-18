import assert from 'node:assert/strict';
import test from 'node:test';
import { CompanionStateMachine } from './stateMachine.ts';

test('starts in idle and transitions through user_typing -> idle after timeout', async () => {
  const sm = new CompanionStateMachine({ userTypingTimeoutMs: 40, doneTimeoutMs: 60 });
  const seen: string[] = [];
  sm.subscribe((s) => seen.push(s));

  assert.equal(sm.getState(), 'idle');
  sm.onUserTyping();
  assert.equal(sm.getState(), 'user_typing');

  await new Promise((r) => setTimeout(r, 60));
  assert.equal(sm.getState(), 'idle');
  assert.deepEqual(seen, ['idle', 'user_typing', 'idle']);
  sm.destroy();
});

test('AI thinking/writing overrides user_typing and transitions to done then idle', async () => {
  const sm = new CompanionStateMachine({ userTypingTimeoutMs: 80, doneTimeoutMs: 50 });
  sm.onUserTyping();
  assert.equal(sm.getState(), 'user_typing');

  sm.onPromptSubmitted();
  assert.equal(sm.getState(), 'thinking');

  // User typing during thinking should not override AI state
  sm.onUserTyping();
  assert.equal(sm.getState(), 'thinking');

  sm.onAiSignal('writing');
  assert.equal(sm.getState(), 'writing');

  sm.onAiSignal('idle');
  assert.equal(sm.getState(), 'done');

  await new Promise((r) => setTimeout(r, 70));
  assert.equal(sm.getState(), 'idle');
  sm.destroy();
});

test('user typing during done immediately cancels done timer', async () => {
  const sm = new CompanionStateMachine({ userTypingTimeoutMs: 80, doneTimeoutMs: 60 });
  sm.onAiSignal('writing');
  sm.onAiSignal('idle');
  assert.equal(sm.getState(), 'done');

  sm.onUserTyping();
  assert.equal(sm.getState(), 'user_typing');

  await new Promise((r) => setTimeout(r, 40));
  assert.equal(sm.getState(), 'user_typing');
  sm.destroy();
});

test('idle signal when already idle does not trigger done', () => {
  const sm = new CompanionStateMachine();
  sm.onAiSignal('idle');
  assert.equal(sm.getState(), 'idle');
  sm.destroy();
});
