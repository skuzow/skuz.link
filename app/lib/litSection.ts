export interface LitSectionInput {
  tops: number[];
  line: number;
  atEnd: boolean;
  jump?: number;
}

export const litSection = ({
  tops,
  line,
  atEnd,
  jump
}: LitSectionInput): number | null => {
  if (jump !== undefined) return jump;

  if (atEnd && tops.length) return tops.length - 1;

  const passed = tops.findLastIndex((top) => top <= line);

  return passed === -1 ? null : passed;
};
