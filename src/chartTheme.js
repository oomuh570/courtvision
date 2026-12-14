// Chart colors that follow the page theme: dark by default, light when the "light" class is on <html>
const DARK = {
  tick: "#c4b4a2",
  panel: "#221b16",
  line: "#7c624e",
  chalk: "#f5eee2",
  ember: "#ff7a2e",
  player: "#e8c9a0",
  dot: "#f5e9d2",
  dotStroke: "#120e0b",
};

const LIGHT = {
  tick: "#58463a",
  panel: "#fffcf6",
  line: "#96765a",
  chalk: "#281c14",
  ember: "#d65410",
  player: "#b8844f",
  dot: "#28180f",
  dotStroke: "#fffcf6",
};

export function chartColors() {
  const isLight = document.documentElement.classList.contains("light");
  return isLight ? LIGHT : DARK;
}
