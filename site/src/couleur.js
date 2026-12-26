// « #rrggbb » ou « #rgb » (la construction raccourcit #ffffff en #fff) vers trois nombres de 0 à 1
export const rgb = (h) => {
  const x = h.trim().slice(1);
  const v = x.length < 6 ? [...x].map((k) => k + k).join('') : x;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
};
