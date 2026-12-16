import { choices, type Session } from "./game.ts";
export function MapBoard({
  s,
  preview,
  select,
}: {
  s: Session;
  preview: boolean;
  select: (id: number) => void;
}) {
  const points = [
    [10, 50],
    ...s.nodes.map((o, i) => [i === 6 ? 90 : 30 + 20 * Math.floor(i / 2), o.y]),
  ];
  return (
    <div className="map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern
            id="waves"
            width="7"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 3Q2 1 4 3T8 3"
              fill="none"
              stroke="#387078"
              strokeWidth=".2"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#waves)" />
        {points.map(([x, y], i) => (
          <path
            key={i}
            transform={"translate(" + x + " " + y + ")"}
            d="M-9 4L-7 -6 -2 -12 4 -8 8 -9 9 2 6 9 -3 11Z"
            fill="#32645c"
            stroke="#78a084"
            strokeWidth=".5"
          />
        ))}
        {points.map(([x, y], i) =>
          (i === 0
            ? []
            : i < 3
              ? [0]
              : i < 5
                ? [1, 2]
                : i < 7
                  ? [3, 4]
                  : [5, 6]
          ).map((j) => {
            const done = s.history.some(
              (v, k) =>
                v.id === i - 1 && (k ? s.history[k - 1].id + 1 : 0) === j,
            );
            return (
              <line
                key={j}
                x1={points[j][0]}
                x2={x}
                y1={points[j][1]}
                y2={y}
                stroke={done ? "#ffcd7c" : "#bad7ca"}
                strokeWidth={done ? 1 : 0.4}
                strokeDasharray={done ? "none" : "1 1"}
              />
            );
          }),
        )}
      </svg>
      {points.map(([x, y], i) => {
        const active = choices(s).includes(i - 1) && !preview,
          o = s.nodes[i - 1];
        return (
          <button
            key={i}
            style={{ left: x + "%", top: y + "%" }}
            className={
              active
                ? "gold"
                : !i || s.history.some((t) => t.id === i - 1)
                  ? "done"
                  : ""
            }
            disabled={!active}
            onClick={() => select(i - 1)}
          >
            {i ? (
              <>
                {o.name}
                <br />
                CD {o.dc}
              </>
            ) : (
              "Porto"
            )}
          </button>
        );
      })}
    </div>
  );
}
