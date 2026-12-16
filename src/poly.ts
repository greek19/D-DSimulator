import {
  Vector3 as V,
  Quaternion,
  TetrahedronGeometry,
  BoxGeometry,
  OctahedronGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
} from "three";
export function faces(n: number) {
  const groups: V[][] = [];
  if (n === 10) {
    const h = Math.tan(Math.PI / 10) ** 2;
    const point = (i: number) =>
      new V(
        Math.cos((i * Math.PI) / 5),
        Math.sin((i * Math.PI) / 5),
        i % 2 ? -h : h,
      );
    for (let i = 0; i < 10; i++)
      groups.push([
        new V(0, 0, i % 2 ? -1 : 1),
        point(i),
        point(i + 1),
        point(i + 2),
      ]);
  } else {
    const g =
      n === 4
        ? new TetrahedronGeometry()
        : n === 6
          ? new BoxGeometry()
          : n === 8
            ? new OctahedronGeometry()
            : n === 12
              ? new DodecahedronGeometry()
              : new IcosahedronGeometry();
    const a = (g.index ? g.toNonIndexed() : g).getAttribute("position");
    const normals: V[] = [];
    for (let i = 0; i < a.count; i += 3) {
      const tri = [0, 1, 2].map((j) =>
        new V().fromBufferAttribute(a, i + j).normalize(),
      );
      const normal = tri[1]
        .clone()
        .sub(tri[0])
        .cross(tri[2].clone().sub(tri[0]))
        .normalize();
      let k = normals.findIndex((v) => v.dot(normal) > 0.99999);
      if (k < 0) {
        k = normals.push(normal) - 1;
        groups.push([]);
      }
      for (const p of tri)
        if (!groups[k].some((v) => v.distanceTo(p) < 0.00001))
          groups[k].push(p);
    }
    g.dispose();
  }
  return groups.map((vertices) => {
    const center = vertices
      .reduce((v, p) => v.add(p), new V())
      .divideScalar(vertices.length);
    const [a, b, c] = vertices;
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (normal.dot(center) < 0) normal.negate();
    const target = new Quaternion().setFromUnitVectors(normal, new V(0, 0, 1));
    function angle(v: V) {
      const p = v.clone().sub(center).applyQuaternion(target);
      return Math.atan2(p.y, p.x);
    }
    vertices.sort((a, b) => angle(a) - angle(b));
    return { vertices, normal, target, center };
  });
}
