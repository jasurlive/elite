import { WALL_H, type Vec3 } from './plan'

// plumbing + electrical routes, plan mm like everything else: points are [x, y, z], y = height
// the 3D scene draws them as pipes / cables, the 2D plan draws their footprint

// ---------- plumbing ----------
// cold + hot run along the wall faces (hot a little further out, so the two never touch),
// drains lie in the floor screed with a fall to the stack; everything meets at a riser shaft

export type PipeKind = 'cold' | 'hot' | 'drain'
export type Pipe = { kind: PipeKind; r: number; points: Vec3[]; outlet?: boolean } // outlet: ends at a valve / fitting

const riser = (kind: PipeKind, x: number, z: number, r = kind === 'drain' ? 55 : 20): Pipe => ({
  kind,
  r,
  points: [[x, 0, z], [x, WALL_H, z]],
})
const cold = (...points: Vec3[]): Pipe => ({ kind: 'cold', r: 20, points, outlet: true })
const hot = (...points: Vec3[]): Pipe => ({ kind: 'hot', r: 20, points, outlet: true })
const drain = (r: number, ...points: Vec3[]): Pipe => ({ kind: 'drain', r, points })

// riser shafts (stoyak): x, z of the drain stack / cold / hot
export const RISERS = [
  { room: 'Bath', drain: [2600, 10020], cold: [2560, 10175], hot: [2620, 10120] },
  { room: 'Kitchen', drain: [6980, -900], cold: [7060, -1025], hot: [7120, -970] },
] as const

export const PIPES: Pipe[] = [
  ...RISERS.flatMap(({ drain: d, cold: c, hot: h }) => [riser('drain', d[0], d[1]), riser('cold', c[0], c[1]), riser('hot', h[0], h[1])]),

  // ---------- bath: shower mixer on the south wall, wall-hung wc, basin mixer on the west wall ----------
  cold([2560, 420, 10175], [3830, 420, 10175], [3830, 1100, 10175]), // shower
  hot([2620, 340, 10120], [3920, 340, 10120], [3920, 1100, 10120]),
  cold([3050, 420, 10175], [3050, 1000, 10175]), // wc cistern in the wall frame
  hot([2475, 820, 8400], [2475, 820, 8025], [4185, 820, 8025], [4185, 885, 8025]), // heated towel rail: branch off the basin line, along the north wall
  cold([2560, 900, 10175], [2475, 900, 10175], [2475, 900, 8500], [2475, 1040, 8500]), // basin
  hot([2620, 820, 10120], [2475, 820, 10120], [2475, 820, 8400], [2475, 1040, 8400]),
  drain(55, [2900, 230, 10160], [2900, 230, 10020], [2600, 230, 10020]), // wc → stack, 110 mm
  drain(25, [3420, 30, 10150], [3200, 30, 10150], [3200, 30, 10020], [2600, 30, 10020]), // linear shower drain
  drain(25, [2700, 830, 8450], [2700, 550, 8450], [2480, 550, 8450], [2480, 60, 8450], [2480, 60, 10020], [2600, 60, 10020]), // basin

  // ---------- kitchen: sink, washing machine and hob in one run on the west wall ----------
  cold([7060, 420, -1025], [6425, 420, -1025], [6425, 420, 700], [6425, 600, 700]), // sink
  hot([7120, 340, -970], [6480, 340, -970], [6480, 340, 790], [6480, 600, 790]),
  cold([6425, 420, 0], [6425, 600, 0]), // washer valve, off the sink line
  drain(25, [6680, 800, 740], [6680, 200, 740], [6550, 200, 740], [6550, 200, -900], [6980, 200, -900]), // sink trap → stack
  drain(25, [6550, 650, 100], [6550, 200, 100]), // washer standpipe, into the sink drain
]

// ---------- electrical ----------
// board by the entrance → feeders along the corridor ceiling → one junction box per room by its door;
// from there cables run in the ceiling zone (300 mm below the ceiling) and drop straight down to each point

export type Facing = 'n' | 's' | 'e' | 'w' | 'ne' // the way a wall device faces (into the room); ne = the diagonal storage wall
export type DeviceKind = 'socket' | 'switch' | 'light'
export type Device = { kind: DeviceKind; at: Vec3; face?: Facing; double?: boolean; r?: number } // r: light fitting radius
export type CableKind = 'power' | 'light'
export type Cable = { kind: CableKind; points: Vec3[] }

export const CABLE_Y = WALL_H - 150
const CEIL = WALL_H - 10
const OFF = 15 // cables + boxes sit just proud of the wall face

export const NORMAL: Record<Facing, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [Math.SQRT1_2, -Math.SQRT1_2] }
const onWall = (x: number, y: number, z: number, f: Facing): Vec3 => [x + NORMAL[f][0] * OFF, y, z + NORMAL[f][1] * OFF]

export const SOCKET_Y = 1300 // sockets at 1.30 m (exceptions: a/c units, hood, washer)
export const SWITCH_Y = 1600 // switches at 1.60 m
const socket = (x: number, z: number, face: Facing, y = SOCKET_Y): Device => ({ kind: 'socket', at: [x, y, z], face })
const double = (x: number, z: number, face: Facing, y = SOCKET_Y): Device => ({ ...socket(x, z, face, y), double: true })
const toggle = (x: number, z: number, face: Facing): Device => ({ kind: 'switch', at: [x, SWITCH_Y, z], face })
const SMALL = 75
const MID = 95
const light = (x: number, z: number, r = SMALL): Device => ({ kind: 'light', at: [x, CEIL, z], r })
// four small fittings on an even grid over a room (each one in the middle of its quarter)
const four = (x0: number, z0: number, x1: number, z1: number, r = SMALL): Device[] =>
  [0.25, 0.75].flatMap((fz) => [0.25, 0.75].map((fx) => light(x0 + (x1 - x0) * fx, z0 + (z1 - z0) * fz, r)))

type Circuit = { room: string; box: Vec3; feed: Vec3[]; devices: Device[] }

// distribution board flush in the corridor wall next to the entrance (120 deep, front 10 mm proud of the plaster)
export const BOARD = { at: [4600, 1450, 9950] as Vec3, size: [120, 500, 400] as Vec3, face: 'e' as Facing, proud: 10 }
const TOP: Vec3 = [4615, CABLE_Y, 9950] // where the feeders leave the board
const TRUNK: Vec3 = [4615, CABLE_Y, 4650] // corridor trunk, then east / west along z 4650

const CIRCUITS: Circuit[] = [
  {
    room: 'Corridor',
    box: TOP,
    feed: [],
    devices: [
      light(5425, 9000, MID),
      light(5425, 6500, MID),
      light(4700, 5300, MID),
      toggle(6060, 10200, 'n'), // by the entrance door, latch side
      socket(6060, 10200, 'n'), // straight under the switch
    ],
  },
  {
    room: 'Bath',
    box: onWall(4450, CABLE_Y, 8150, 'w'),
    feed: [TOP, [4615, CABLE_Y, 8150]],
    devices: [
      light(3450, 9100),
      toggle(4600, 7900, 'e'), // outside, in the corridor
      socket(3200, 8000, 's'), // north wall between vanity and towel rail, straight under the cable (splash-proof)
    ],
  },
  {
    room: 'Storage',
    box: onWall(4450, CABLE_Y, 7300, 'w'),
    feed: [TOP, [4615, CABLE_Y, 7300]],
    devices: [
      light(3450, 7100),
      toggle(3850, 6228, 'ne'), // corridor side, right of the door
      double(4450, 7145, 'w'), // inside, between the door and the wardrobe
    ],
  },
  {
    room: "Kids' room",
    box: onWall(3100, CABLE_Y, 4650, 'w'),
    feed: [TOP, TRUNK],
    devices: [
      ...four(0, 0, 3100, 6150),
      toggle(3100, 4650, 'w'),
      double(3100, 850, 'w'), // study desk, one per child
      double(3100, 2050, 'w'),
    ],
  },
  {
    room: 'Bedroom',
    box: onWall(4850, CABLE_Y, 4300, 'n'),
    feed: [TOP, TRUNK, [4850, CABLE_Y, 4650]],
    devices: [
      ...four(3250, 0, 6250, 4300),
      toggle(4850, 4300, 'n'),
      double(6250, 1225, 'w'), // coding desk: monitor, laptop
      socket(6250, 320, 'w', 2500), // air conditioner: on the right-hand (desk) wall, just round the corner from the unit
    ],
  },
  {
    room: 'Hall',
    box: onWall(6400, CABLE_Y, 4650, 'e'),
    feed: [TOP, TRUNK],
    devices: [
      ...four(6400, 1300, 10800, 6300, MID),
      toggle(6400, 4650, 'e'),
      double(6400, 3900, 'e'), // behind the tv
      double(6400, 4500, 'e'), // media unit
    ],
  },
  {
    room: 'Kitchen',
    box: onWall(6400, CABLE_Y, 1035, 'e'),
    feed: [TOP, TRUNK, [6415, CABLE_Y, 4650]],
    devices: [
      light(7870, 50),
      light(9330, 50),
      toggle(7450, 1150, 'n'), // left of the sliding door (as you come in), by the sink run
      socket(10800, 800, 'w'), // fridge, behind it
      double(10800, -320, 'w'), // oven + microwave, above them between the two
      socket(6400, -330, 'e', 700), // washing machine: low, inside the base unit next to it
      socket(6400, -330, 'e'), // gas hob ignition, just beside the hob
      socket(6400, -735, 'e', 2300), // hood, inside the wall cabinet over the hob
      socket(9060, -1050, 's', 2500), // air conditioner, right beside the indoor unit
    ],
  },
]

// cable from a junction box (or the previous light) to a device: along the ceiling zone, finishing along the device's own wall, then straight down
const route = (box: Vec3, d: Device): Vec3[] => {
  const end: Vec3 = d.face ? onWall(d.at[0], d.at[1], d.at[2], d.face) : d.at
  const [x, , z] = end
  const along = d.face === 'e' || d.face === 'w' ? 'z' : 'x' // last ceiling leg runs along this axis
  const corner: Vec3 = along === 'z' ? [x, CABLE_Y, box[2]] : [box[0], CABLE_Y, z]
  const pts: Vec3[] = [box, corner, [x, CABLE_Y, z], end]
  return pts.filter((p, i) => i === 0 || p.some((v, k) => v !== pts[i - 1][k]))
}

export const BOXES: Vec3[] = CIRCUITS.map((c) => c.box)
export const DEVICES: Device[] = CIRCUITS.flatMap((c) => c.devices)
export const CABLES: Cable[] = [
  { kind: 'power', points: [[TOP[0], BOARD.at[1] + BOARD.size[1], TOP[2]], TOP] },
  ...CIRCUITS.filter((c) => c.feed.length).map((c): Cable => ({ kind: 'power', points: [...c.feed, c.box] })),
  ...CIRCUITS.flatMap((c) => {
    // lights are daisy-chained: box → nearest fitting → the next nearest …
    const left = c.devices.filter((d) => d.kind === 'light')
    let from = c.box
    const chain: Cable[] = []
    while (left.length) {
      const dist = (d: Device) => Math.abs(d.at[0] - from[0]) + Math.abs(d.at[2] - from[2])
      const next = left.reduce((a, d) => (dist(d) < dist(a) ? d : a))
      left.splice(left.indexOf(next), 1)
      chain.push({ kind: 'light', points: route(from, next) })
      from = [next.at[0], CABLE_Y, next.at[2]]
    }
    const rest = c.devices
      .filter((d) => d.kind !== 'light')
      .map((d): Cable => ({ kind: d.kind === 'socket' ? 'power' : 'light', points: route(c.box, d) }))
    return [...chain, ...rest]
  }),
]

export const SERVICE_COLOR = {
  cold: '#3a7fc1',
  hot: '#cf4a3c',
  drain: '#7d848c',
  power: '#e07b2a',
  light: '#d8b021',
}
