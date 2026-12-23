/** The ledger, in scene units. */
export const PAGE_W = 8.6;
export const PAGE_D = 12;
export const BLOCK = 0.62;
export const LIP = 0.28;
export const BOARD = 0.16;

/** Equipment is modelled in metres, then enlarged to sit well on the page. */
export const GYM_SCALE = 1.3;

/** Height of the paper at a distance x from the spine. */
export function paperHeight(x: number) {
  const a = Math.abs(x);
  return (
    BLOCK +
    0.075 * Math.exp(-(((a - 1.3) / 1.5) ** 2)) -
    0.4 * Math.exp(-a / 0.26)
  );
}
