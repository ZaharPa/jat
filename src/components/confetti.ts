const COLORS = ["#ffd42e", "#5aabff", "#bd97ff", "#35d690", "#ff8271"];
const PIECES = 70;

const between = (from: number, to: number) =>
  from + Math.random() * (to - from);

/** Throws paper confetti from an element, to celebrate an offer. */
export function throwConfetti(from: Element) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const box = from.getBoundingClientRect();
  // The element can be partly or completely out of sight, and the pieces need
  // room to fly up.
  const x = Math.min(Math.max(box.left + box.width / 2, 0), window.innerWidth);
  const y = Math.min(
    Math.max(box.top + 40, window.innerHeight * 0.45),
    window.innerHeight * 0.8,
  );

  const layer = document.createElement("div");
  layer.dataset.confetti = "";
  layer.ariaHidden = "true";
  layer.style.cssText =
    "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50";
  document.body.append(layer);

  const flights = Array.from({ length: PIECES }, (_, index) => {
    const piece = document.createElement("i");
    const size = between(9, 16);
    piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size * between(0.6, 1.5)}px;border:2px solid #15120f;border-radius:3px;background:${COLORS[index % COLORS.length]}`;
    layer.append(piece);

    const sideways = between(-260, 260);
    const up = between(120, 340);
    const turn = between(-360, 360);
    return piece.animate(
      [
        { transform: "scale(0.3)", easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
        {
          transform: `translate(${sideways}px, ${-up}px) rotate(${turn}deg)`,
          offset: 0.35,
          easing: "cubic-bezier(0.5, 0, 0.9, 0.7)",
        },
        { opacity: 1, offset: 0.8 },
        {
          transform: `translate(${sideways * 1.5}px, ${window.innerHeight * 0.6}px) rotate(${turn * 3}deg)`,
          opacity: 0,
        },
      ],
      { duration: between(1300, 2000), fill: "both" },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}
