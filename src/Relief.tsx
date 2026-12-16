import { seed } from "./atlas.ts";

// Decorative survey marks are seeded only by the public title. They cannot reveal hidden terrain.
export function Relief({
  title,
  width,
  height,
}: {
  title: string;
  width: number;
  height: number;
}) {
  let n = seed(title);
  const rnd = () =>
    (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  const points = Array.from({ length: 64 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 64,
      r = 0.87 + rnd() * 0.16 + Math.sin(7 * a) / 15;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const island =
    points.map(([x, y], i) => (i ? "L" : "M") + x + "," + y).join("") + "Z";
  const marks = Array.from(
    { length: Math.min(96, (width * height) / 4000) },
    (_, i) => {
      const x = rnd() * width,
        y = rnd() * height;
      return (
        <g
          key={i}
          transform={
            "translate(" + x + " " + y + ") scale(" + (0.6 + rnd() * 0.65) + ")"
          }
          opacity={0.3 + rnd() * 0.24}
        >
          {i % 4 === 0 ? (
            <path
              d="M-23 4l10-17 5 6 8-15 13 19 5-7 11 14 M-3-14l-2 6 5-2 4 2 M0-21l-1 16-9 10"
              stroke="#ceb483"
              fill="#243f3d"
            />
          ) : i % 4 === 1 ? (
            <path
              d="M-16 0q4 -5 8 0t8 0t8 0t8 0M-8 5q4 -4 8 0t8 0"
              fill="none"
              stroke="#82b5ae"
            />
          ) : (
            [-10, 1, 11].map((x, j) => (
              <path
                key={j}
                transform={"translate(" + x + " " + (j % 2 ? 7 : 0) + ")"}
                d="M0 -12L-5 -3H-3L-7 3H0V8V3H7L3 -3H5Z"
                fill="#193333"
                stroke="#8ba57f"
              />
            ))
          )}
        </g>
      );
    },
  );
  return (
    <>
      <defs>
        <radialGradient id="isle">
          <stop stopColor="#50654d" />
          <stop offset="1" stopColor="#354b3f" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="#1b4148" />
      {[1.08, 1.04, 1].map((scale) => (
        <path
          key={scale}
          d={island}
          transform={
            "translate(" +
            width / 2 +
            " " +
            height / 2 +
            ") scale(" +
            width * 0.49 * scale +
            " " +
            height * 0.5 * scale +
            ")"
          }
          fill={scale === 1 ? "url(#isle)" : "none"}
          vectorEffect="non-scaling-stroke"
          stroke={scale === 1 ? "#a49368" : "#3e6564"}
          strokeWidth={scale === 1 ? 2 : 1}
        />
      ))}
      {marks}
      <g
        transform="translate(52 48)"
        fill="#efd698"
        stroke="#d7bb80"
        opacity=".8"
      >
        <circle r="23" fill="#123038" />
        <circle r="17" fill="none" strokeDasharray="1 3" />
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={"rotate(" + a + ")"}>
            <path d="M0 0L-5-5L0-27Z" />
            <path d="M0 0L5-5L0-27Z" fill="#1c4240" />
          </g>
        ))}
        <circle r="4" fill="#172f33" />
      </g>
    </>
  );
}
