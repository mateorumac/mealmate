import { describe, expect, it } from 'vitest';
import { isNumberFieldComplete } from '../numberFieldAdvance';

describe('isNumberFieldComplete', () => {
  it('is not complete while another digit could still stay under max', () => {
    expect(isNumberFieldComplete(1, 100)).toBe(false); // age: "1" -> could become 10-19
    expect(isNumberFieldComplete(10, 100)).toBe(false); // age: "10" -> could become 100
    expect(isNumberFieldComplete(22, 250)).toBe(false); // height: "22" -> could become 220-229
  });

  it('is complete once one more digit would exceed max', () => {
    expect(isNumberFieldComplete(35, 100)).toBe(true); // age: "35" -> 350 would overflow
    expect(isNumberFieldComplete(45, 300)).toBe(true); // weight: "45" -> 450 would overflow
    expect(isNumberFieldComplete(225, 250)).toBe(true); // height: "225" -> 2250 would overflow
  });

  it('is complete once the value reaches max exactly', () => {
    expect(isNumberFieldComplete(100, 100)).toBe(true);
    expect(isNumberFieldComplete(300, 300)).toBe(true);
  });

  it('treats a value already past max as complete', () => {
    expect(isNumberFieldComplete(999, 100)).toBe(true);
  });

  it('is not complete for non-finite input', () => {
    expect(isNumberFieldComplete(NaN, 100)).toBe(false);
    expect(isNumberFieldComplete(5, NaN)).toBe(false);
  });
});
