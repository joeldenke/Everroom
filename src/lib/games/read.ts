// Small checks for data the other side sent, shared by the protocol and the games.
export type Raw = Record<string, unknown>;
export const isRaw = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
/** A guest's number in a room. */
export const isId = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x > 0;
export const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0;
export const isList = <T>(x: unknown, is: (v: unknown) => v is T, max: number): x is T[] =>
	Array.isArray(x) && x.length <= max && x.every(is);
