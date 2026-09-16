const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: "o'",
  қ: 'q',
  ғ: "g'",
  ҳ: 'h',
};

export const hasCyrillic = (value: string): boolean => /[Ѐ-ӿ]/.test(value);

const isUpper = (char = '') => char !== char.toLowerCase();

export function transliterate(value: string): string {
  const chars = [...value];
  return chars
    .map((char, i) => {
      const lower = char.toLowerCase();
      const mapped = CYRILLIC_TO_LATIN[lower];
      if (mapped === undefined) return char;
      if (char === lower) return mapped;
      const shouting = isUpper(chars[i - 1]) || isUpper(chars[i + 1]);
      return shouting
        ? mapped.toUpperCase()
        : mapped.charAt(0).toUpperCase() + mapped.slice(1);
    })
    .join('');
}

export function suggestCode(name: string): string {
  const words = transliterate(name)
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '';
  return words[0].slice(0, 4) + (words[1] ? `-${words[1].slice(0, 2)}` : '');
}
