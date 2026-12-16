import { randomInt } from 'node:crypto';

// no 0/o, 1/l/i, and lowercase only, so an id survives being read aloud or retyped
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

const random = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export const newPublicId = () => random(8);
export const newInviteCode = () => random(12);
