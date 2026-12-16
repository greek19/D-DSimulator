import { useEffect, useRef } from "react";
import { Quaternion, Euler } from "three";
import { faces } from "./poly";
export function Die({
  sides,
  value,
  done,
}: {
  sides: number;
  value: number;
  done: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const mesh = faces(sides);
    const start = performance.now(),
      reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    function paint(now: number) {
      const t = reduce ? 1 : Math.min(1, Math.max(0, (now - start) / 1350)),
        r = (1 - t) ** 2;
      const q = new Quaternion()
        .setFromEuler(new Euler(12 * r, 17 * r, 6 * r))
        .multiply(mesh[value - 1].target);
      ctx.clearRect(0, 0, 640, 360);
      ctx.save();
      ctx.translate(
        320 - 176 * r,
        190 - 70 * Math.abs(Math.sin(t * 3 * Math.PI)) * (1 - t),
      );
      ctx.scale(137, -137);
      for (const [i, f] of mesh.entries()) {
        const normal = f.normal.clone().applyQuaternion(q);
        if (normal.z <= 0.001) continue;
        ctx.beginPath();
        for (const v of f.vertices) {
          const p = v.clone().applyQuaternion(q);
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle =
          "hsl(173 60% " + (16 + normal.z * 20 + normal.y * 10) + "%)";
        ctx.fill();
        ctx.strokeStyle = "#ffdc96";
        ctx.lineWidth = 0.016;
        ctx.stroke();
        const center = f.center.clone().applyQuaternion(q);
        const axis = f.normal
          .clone()
          .set(1, 0, 0)
          .applyQuaternion(f.target.clone().invert())
          .applyQuaternion(q);
        const up = f.normal
          .clone()
          .set(0, 1, 0)
          .applyQuaternion(f.target.clone().invert())
          .applyQuaternion(q);
        ctx.save();
        ctx.clip();
        ctx.transform(axis.x, axis.y, -up.x, -up.y, center.x, center.y);
        ctx.scale(0.01, 0.01);
        ctx.fillStyle = "#ffefc3";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font =
          "bold " + (sides === 20 ? 32 : sides === 10 ? 33 : 43) + "px Georgia";
        ctx.fillText(String(i + 1), 0, 1);
        ctx.restore();
      }
      ctx.restore();
      if (t < 1) frame = requestAnimationFrame(paint);
      else finish.current();
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [sides, value]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      width="640"
      height="360"
      style={{ width: "100%", maxHeight: 190, objectFit: "contain" }}
    />
  );
}
