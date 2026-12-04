// en-US version of slack's date helpers

const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MS = 86400000;
// slack drops the year from dates within this many minutes of now
const EXCLUDE_YEAR_MINUTES = 262080;

export interface DateOptions {
	/** 24-hour clock, slack's `time24` pref */
	time24?: boolean;
	/** the current time, for relative days and "ago" */
	now?: Date;
}

/** a slack ts or unix seconds as a Date */
export function tsToDate(ts: string | number): Date {
	return new Date(Number(ts) * 1000);
}

function ordinal(n: number): string {
	const suffixes = ['th', 'st', 'nd', 'rd'];
	const v = n % 100;
	return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

const pad = (n: number) => String(n).padStart(2, '0');

function startOfDay(date: Date): number {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function calendarDayDiff(date: Date, now: Date): number {
	return Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS);
}

/** "Today", "Yesterday" or "Tomorrow", else undefined */
export function relativeDay(date: Date, { now = new Date(), uncapitalized = false } = {}): string | undefined {
	const word = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[calendarDayDiff(date, now)];
	if (!word) return undefined;
	return uncapitalized ? word.toLowerCase() : word;
}

function excludeYearNear(date: Date, now: Date): boolean {
	const minutes = (date.getTime() - now.getTime()) / 60000;
	return minutes > -EXCLUDE_YEAR_MINUTES && minutes < EXCLUDE_YEAR_MINUTES;
}

interface CalendarDateOptions {
	shortenMonth?: boolean;
	shortenDay?: boolean;
	excludeYear?: boolean;
}

/** slack's toCalendarDate: "MMMM Do, YYYY" and its shorter variants */
export function calendarDate(
	date: Date,
	{ shortenMonth = false, shortenDay = false, excludeYear = false }: CalendarDateOptions = {}
): string {
	const month = shortenMonth ? MONTHS[date.getMonth()].slice(0, 3) : MONTHS[date.getMonth()];
	const day = shortenDay ? String(date.getDate()) : ordinal(date.getDate());
	return excludeYear ? `${month} ${day}` : `${month} ${day}, ${date.getFullYear()}`;
}

/** slack's toTime: "2:05 PM", "2:05:09 PM", "14:05" */
export function formatTime(
	date: Date,
	{ time24 = false, seconds = false, meridiem }: { time24?: boolean; seconds?: boolean; meridiem?: boolean } = {}
): string {
	meridiem ??= !time24;
	const h = date.getHours();
	const secs = seconds ? `:${pad(date.getSeconds())}` : '';
	if (time24) return `${pad(h)}:${pad(date.getMinutes())}${secs}`;
	const time = `${h % 12 || 12}:${pad(date.getMinutes())}${secs}`;
	return meridiem ? `${time} ${h < 12 ? 'AM' : 'PM'}` : time;
}

/** slack's toTimeAgo: "< 1 minute ago", "5 hours ago", "in 2 days" */
export function timeAgo(date: Date, now = new Date()): string {
	const diff = (now.getTime() - date.getTime()) / 1000;
	const future = diff < 0;
	const seconds = Math.abs(diff);
	const minutes = seconds / 60;
	const hours = minutes / 60;
	const days = hours / 24;
	const months = days / (365 / 12);
	const years = days / 365;
	const phrase = (text: string, n?: number) => {
		const filled = n === undefined ? text : text.replace('%d', String(Math.round(n)));
		return future ? `in ${filled}` : `${filled} ago`;
	};
	if (seconds < 45) return phrase('< 1 minute');
	if (seconds < 90) return phrase('1 minute');
	if (minutes < 45) return phrase('%d minutes', minutes);
	if (minutes < 90) return phrase('1 hour');
	if (hours < 24) return phrase('%d hours', hours);
	if (days < 2) return phrase('1 day');
	if (days < 30) return phrase('%d days', days);
	if (days < 365) return months < 1.5 ? phrase('%d month', months) : phrase('%d months', months);
	if (years < 1.5) return phrase('1 year');
	return phrase('%d years', years);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** formats a timestamp with slack's date tokens ({date_short_pretty}, {time}, {ago}), invalid input gives the fallback */
export function formatSlackDate(
	timestamp: number | string,
	format: string,
	{ fallback, time24 = false, now = new Date() }: DateOptions & { fallback?: string } = {}
): string {
	const whole = String(timestamp).split('.')[0];
	const date = tsToDate(timestamp);
	const fallbackText = fallback ?? format;
	if (Number.isNaN(date.getTime()) || timestamp === '') return fallbackText;
	if (fallback && whole.length > 11) return fallbackText;
	const excludeYear = excludeYearNear(date, now);
	const sameYear = date.getFullYear() === now.getFullYear();
	let unknown = false;
	const result = format.replace(/{(.*?)}/g, (_match, token: string, offset: number) => {
		const uncapitalized = format.indexOf(`{${token}}`) !== 0 || offset !== 0;
		const weekday = WEEKDAYS[date.getDay()];
		switch (token) {
			case 'day_divider_pretty':
				return (
					relativeDay(date, { now }) ??
					(sameYear ? `${weekday}, ${calendarDate(date, { excludeYear: true })}` : calendarDate(date))
				);
			case 'date_num':
				return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
			case 'date_slash':
				return `${pad(date.getMonth() + 1)}/${pad(date.getDate())}/${date.getFullYear()}`;
			case 'date_long':
				return `${weekday}, ${calendarDate(date, { excludeYear })}`;
			case 'date_long_full':
				return calendarDate(date);
			case 'date_long_pretty':
				return relativeDay(date, { now, uncapitalized }) ?? `${weekday}, ${calendarDate(date, { excludeYear })}`;
			case 'date':
				return calendarDate(date, { excludeYear });
			case 'date_pretty':
				return relativeDay(date, { now, uncapitalized }) ?? calendarDate(date, { excludeYear });
			case 'date_short':
				return calendarDate(date, { shortenMonth: true, shortenDay: true, excludeYear });
			case 'date_short_full':
				return calendarDate(date, { shortenMonth: true, shortenDay: true });
			case 'date_short_pretty':
				return (
					relativeDay(date, { now, uncapitalized }) ??
					calendarDate(date, { shortenMonth: true, shortenDay: true, excludeYear })
				);
			case 'time':
				return formatTime(date, { time24 });
			case 'time_secs':
				return formatTime(date, { time24, seconds: true });
			case 'ago': {
				const ago = timeAgo(date, now);
				return uncapitalized ? ago : capitalize(ago);
			}
			case 'calendar_header':
				return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
			default:
				unknown = true;
				return '';
		}
	});
	return unknown ? fallbackText : result;
}

/** slack's toCalendarDateOrNamedDay: "Today", "Nov 30th", "Oct 29th, 2025" */
export function calendarDateOrNamedDay(date: Date, { shortenMonth = false, now = new Date() } = {}): string {
	return (
		relativeDay(date, { now }) ??
		calendarDate(date, { shortenMonth, excludeYear: date.getFullYear() === now.getFullYear() })
	);
}

/** a message timestamp's tooltip: "Today at 2:05:09 PM", "Nov 30th at 2:05:09 PM" */
export function fullTimestamp(
	date: Date,
	{ time24 = false, seconds = true, now = new Date() }: DateOptions & { seconds?: boolean } = {}
): string {
	return `${calendarDateOrNamedDay(date, { shortenMonth: true, now })} at ${formatTime(date, { time24, seconds })}`;
}
