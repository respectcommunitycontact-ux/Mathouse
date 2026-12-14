/** "12 min", "3 h 05", then days from 24 h on: "3 j 22 h". */
export const formatDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  if (h < 24) return `${h} h ${String(minutes % 60).padStart(2, '0')}`;
  return h % 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h / 24} j`;
};
