import { randomInt } from 'node:crypto';

// no 0/o, 1/l/i, and lowercase only, so an id survives being read aloud or retyped
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const PUBLIC_ID_LENGTH = 8;

const random = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export const newPublicId = () => random(PUBLIC_ID_LENGTH);
export const INVITE_CODE_LENGTH = 12;
export const newInviteCode = () => random(INVITE_CODE_LENGTH);
