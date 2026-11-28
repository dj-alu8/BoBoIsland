import { describe, expect, it } from 'vitest';
import { Trip } from '../../src/story/trip';

describe('the basket on this trip', () => {
  it('starts with nothing but the packed cookies', () => {
    const t = new Trip(3);
    expect(t.strawberries).toBe(0);
    expect(t.cookies).toBe(3);
  });

  it('counts strawberries from the roadside and from crates together', () => {
    const t = new Trip(3);
    t.collect('roadside');
    t.collect('crate');
    t.collect('crate');
    t.collect('crate');
    expect(t.strawberries).toBe(4);
    expect(t.fromCrates).toBe(3);
    expect(t.fromRoadside).toBe(1);
  });

  it('survives being handed from the drive to the picnic and the photo', () => {
    const t = new Trip(3);
    t.collect('crate');
    t.collect('roadside');
    const carried = Trip.from(JSON.parse(JSON.stringify(t.toJSON())));
    expect(carried.strawberries).toBe(2);
    expect(carried.cookies).toBe(3);
  });
});
