import { describe, expect, it } from 'vitest';
import { matchIntent } from './quickAnswers';

describe('assistant: answered from the portal first', () => {
  it('recognises the starter questions without the AI', () => {
    expect(matchIntent('What is coming up for me this month?', 'family')).toBe('upcoming');
    expect(matchIntent('What should I prepare for my next monthly connection?', 'family')).toBe('connection');
    expect(matchIntent('Which tasks are waiting for me?', 'family')).toBe('tasks');
    expect(matchIntent('Which monthly connections are still to record?', 'advisor')).toBe('record');
    expect(matchIntent('What is due this week across my families?', 'advisor')).toBe('due');
    expect(matchIntent('Who has prepared for their connection?', 'advisor')).toBe('prepared');
  });
  it('common family questions', () => {
    expect(matchIntent('Who is my advisor?', 'family')).toBe('advisor');
    expect(matchIntent("What's next after Discovery?", 'family')).toBe('stage');
    expect(matchIntent('How many Discovery questions have I answered?', 'family')).toBe('discovery');
    expect(matchIntent('Where are we in the journey?', 'family')).toBe('stage');
    expect(matchIntent('Has my Giving strategy been shared?', 'family')).toBe('giving');
  });
  it('anything else is left for the AI (or the list of topics)', () => {
    expect(matchIntent('How should we think about succession for the farm?', 'family')).toBeNull();
    expect(matchIntent('Draft a note to the Avery family', 'advisor')).toBeNull();
  });
});
