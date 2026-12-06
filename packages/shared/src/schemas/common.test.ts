import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { multiChoiceSchema } from './common.js';

const colours = multiChoiceSchema(z.enum(['RED', 'BLUE']));

describe('multiChoiceSchema', () => {
  it.each([
    ['RED', ['RED']],
    ['RED,BLUE', ['RED', 'BLUE']],
    [' RED , RED ,BLUE', ['RED', 'BLUE']],
    [
      ['RED', 'BLUE,RED'],
      ['RED', 'BLUE'],
    ],
  ])('reads %j as %j', (input, expected) => {
    expect(colours.parse(input)).toEqual(expected);
  });

  it.each([undefined, '', ',', []])('treats %j as no filter', (input) => {
    expect(colours.parse(input)).toBeUndefined();
  });

  it('rejects any invalid value', () => {
    expect(colours.safeParse('RED,GREEN').success).toBe(false);
  });
});
