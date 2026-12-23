// Single-pole op-amp in a non-inverting amplifier. Voltages in volts, time in microseconds.
export const A0 = 100000;        // open-loop gain
export const GBW = 1;            // gain-bandwidth product, MHz
export const RAIL = 10;          // the output cannot leave 0..RAIL
export const RG = 10;            // kilohms, tap to ground
export const VIN_MAX = 5;
export const GAIN_MIN = 2;
export const GAIN_MAX = 5;

const W = 2 * Math.PI * GBW;     // rad per microsecond

export const share = (gain) => 1 / gain;             // fraction of the output fed back
export const rf = (gain) => RG * (gain - 1);         // kilohms, output to tap

// Exact step of dVout/dt = W (Vin - k Vout) - W Vout / A0, held inside the supply rails.
// `link` is 1 with the feedback connected and 0 with it cut.
export function step(vout, vin, gain, link, dt) {
  const pole = W * (link * share(gain) + 1 / A0);
  const goal = (W * vin) / pole;
  return Math.min(RAIL, Math.max(0, goal + (vout - goal) * Math.exp(-pole * dt)));
}
export const settled = (vin, gain, link) => step(0, vin, gain, link, 1e9);
