import { CATALOG, isItemType } from "@/lib/plan/catalog";

const LINE = "#7b8598";
const FILL = "#ffffff";

export function FurnitureShape({ type }: { type: string }) {
  const c = isItemType(type) ? CATALOG[type] : { w: 60, d: 60, color: "#e5e7eb" };
  const w = c.w;
  const d = c.d;
  const x0 = -w / 2;
  const y0 = -d / 2;
  const base = { stroke: LINE, strokeWidth: 1.4, vectorEffect: "non-scaling-stroke" as const };

  switch (type) {
    case "sofa":
    case "armchair": {
      const arm = type === "sofa" ? 16 : 14;
      const back = type === "sofa" ? 22 : 20;
      const seats = type === "sofa" ? 3 : 1;
      const seatW = (w - arm * 2) / seats;
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={10} fill={c.color} />
          <rect x={x0 + 3} y={y0 + 3} width={w - 6} height={back - 3} rx={7} fill="#ffffff55" />
          <rect x={x0 + 3} y={y0 + back} width={arm - 3} height={d - back - 3} rx={6} fill="#ffffff55" />
          <rect x={-x0 - arm} y={y0 + back} width={arm - 3} height={d - back - 3} rx={6} fill="#ffffff55" />
          {Array.from({ length: seats }, (_, i) => (
            <rect key={i} x={x0 + arm + i * seatW + 2} y={y0 + back + 3} width={seatW - 4} height={d - back - 8} rx={6} fill="#ffffff33" />
          ))}
        </g>
      );
    }
    case "bed_double":
    case "bed_single": {
      const pillows = type === "bed_double" ? 2 : 1;
      const pw = (w - 20 - (pillows - 1) * 8) / pillows;
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={6} fill={FILL} />
          <rect x={x0} y={y0} width={w} height={10} rx={3} fill="#d8c3a5" />
          {Array.from({ length: pillows }, (_, i) => (
            <rect key={i} x={x0 + 10 + i * (pw + 8)} y={y0 + 16} width={pw} height={34} rx={8} fill="#f3f5f9" />
          ))}
          <path d={`M ${x0} ${y0 + 66} H ${-x0} V ${-y0 - 4} Q ${-x0} ${-y0} ${-x0 - 4} ${-y0} H ${x0 + 4} Q ${x0} ${-y0} ${x0} ${-y0 - 4} Z`} fill={c.color} />
          <line x1={x0} y1={y0 + 84} x2={-x0} y2={y0 + 84} />
        </g>
      );
    }
    case "dining_set_4":
    case "dining_set_6": {
      const per = type === "dining_set_4" ? 2 : 3;
      const tw = w;
      const td = 80;
      const chairW = 44;
      return (
        <g {...base}>
          {[-1, 1].map((side) =>
            Array.from({ length: per }, (_, i) => {
              const cx = x0 + ((i + 0.5) * tw) / per;
              const cy = side * (td / 2 + 22);
              return <rect key={`${side}-${i}`} x={cx - chairW / 2} y={cy - 20} width={chairW} height={40} rx={9} fill="#f3f5f9" />;
            }),
          )}
          <rect x={-tw / 2} y={-td / 2} width={tw} height={td} rx={8} fill={c.color} />
        </g>
      );
    }
    case "kitchen_counter":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill="#f6f7fa" />
          <rect x={x0 + 40} y={y0 + 12} width={56} height={38} rx={8} fill="#e3e8f0" />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={-x0 - 70 + (i % 2) * 34} cy={y0 + 18 + Math.floor(i / 2) * 26} r={9} fill="none" />
          ))}
        </g>
      );
    case "bathtub":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={10} fill={FILL} />
          <rect x={x0 + 8} y={y0 + 8} width={w - 16} height={d - 16} rx={26} fill="#e9f3fb" />
        </g>
      );
    case "shower":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill="#e9f3fb" />
          <line x1={x0} y1={y0} x2={-x0} y2={-y0} />
          <circle cx={0} cy={0} r={5} fill={FILL} />
        </g>
      );
    case "toilet":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={18} rx={4} fill={FILL} />
          <ellipse cx={0} cy={y0 + 18 + (d - 18) / 2} rx={w / 2 - 2} ry={(d - 18) / 2} fill={FILL} />
        </g>
      );
    case "washbasin":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={6} fill={FILL} />
          <ellipse cx={0} cy={2} rx={w / 2 - 10} ry={d / 2 - 10} fill="#e9f3fb" />
        </g>
      );
    case "washing_machine":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={6} fill={FILL} />
          <circle cx={0} cy={4} r={20} fill="#e9f3fb" />
        </g>
      );
    case "nightstand":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill={c.color} />
          <circle cx={0} cy={0} r={9} fill="#fff7e6" />
        </g>
      );
    case "wardrobe":
    case "shoe_cabinet":
    case "bookshelf":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={3} fill={c.color} />
          {type === "wardrobe" ? (
            <path d={`M ${x0} ${y0} L 0 ${-y0} L ${-x0} ${y0} M 0 ${y0} V ${-y0}`} fill="none" opacity={0.6} />
          ) : (
            <line x1={x0 + 6} y1={0} x2={-x0 - 6} y2={0} opacity={0.6} />
          )}
        </g>
      );
    case "tv_unit":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill="#eef1f6" />
          <rect x={x0 + 20} y={y0 + 6} width={w - 40} height={7} rx={2} fill={c.color} />
        </g>
      );
    case "coffee_table":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={14} fill={c.color} />
        </g>
      );
    case "desk":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill={c.color} />
          <rect x={-25} y={y0 + 8} width={50} height={5} rx={2} fill={LINE} />
        </g>
      );
    case "office_chair":
      return (
        <g {...base}>
          <circle cx={0} cy={0} r={w / 2 - 4} fill="#cfd5e1" />
          <rect x={-w / 2 + 6} y={y0 + 2} width={w - 12} height={10} rx={5} fill={c.color} />
        </g>
      );
    case "fridge":
      return (
        <g {...base}>
          <rect x={x0} y={y0} width={w} height={d} rx={4} fill={FILL} />
          <line x1={x0 + 6} y1={-y0 - 10} x2={-x0 - 6} y2={-y0 - 10} />
        </g>
      );
    case "plant":
      return (
        <g {...base}>
          <circle cx={0} cy={0} r={w / 2} fill="#cfe9d9" />
          <circle cx={-6} cy={-5} r={w / 3} fill={c.color} />
          <circle cx={8} cy={6} r={w / 4} fill="#6aae86" />
        </g>
      );
    default:
      return <rect {...base} x={x0} y={y0} width={w} height={d} rx={4} fill={c.color} />;
  }
}
