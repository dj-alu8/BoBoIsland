// What the two cats are carrying in the picnic basket on this trip.
// Created at the start of the drive, handed to the picnic and then to the memory photo.

export type BerrySource = 'roadside' | 'crate';

export interface TripData {
  fromRoadside: number;
  fromCrates: number;
  cookies: number;
}

export class Trip {
  fromRoadside = 0;
  fromCrates = 0;
  readonly cookies: number;

  constructor(cookies: number) {
    this.cookies = cookies;
  }

  static from(d: Partial<TripData> | undefined, fallbackCookies = 3): Trip {
    const t = new Trip(d?.cookies ?? fallbackCookies);
    t.fromRoadside = d?.fromRoadside ?? 0;
    t.fromCrates = d?.fromCrates ?? 0;
    return t;
  }

  get strawberries() {
    return this.fromRoadside + this.fromCrates;
  }

  collect(source: BerrySource) {
    if (source === 'roadside') this.fromRoadside++;
    else this.fromCrates++;
  }

  toJSON(): TripData {
    return { fromRoadside: this.fromRoadside, fromCrates: this.fromCrates, cookies: this.cookies };
  }
}
