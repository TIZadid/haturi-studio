/** The idle sway's camera angle, measured from the moment it began so it always swings evenly about the rest angle. */
export const swayAngle = (t: number, startedAt: number) => 0.22 * Math.sin(0.4 * (t - startedAt));
