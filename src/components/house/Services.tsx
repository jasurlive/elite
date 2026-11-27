import { Quaternion, Vector3, type MeshStandardMaterial } from 'three'
import type { Vec3 } from '../../lib/plan'
import { BOARD, BOXES, CABLES, DEVICES, NORMAL, PIPES, type Device } from '../../lib/services'
import type { Layer } from '../../hooks/LOCAL/useHouse'
import { SERVICE_MAT, tagMaterial } from './materials'

const UP = new Vector3(0, 1, 0)

// a polyline as round tubes with a ball on every bend, so elbows look continuous
function Tube({ points, r, material }: { points: Vec3[]; r: number; material: MeshStandardMaterial }) {
  return (
    <>
      {points.slice(1).map((b, i) => {
        const a = new Vector3(...points[i])
        const dir = new Vector3(...b).sub(a)
        const len = dir.length()
        const mid = a.addScaledVector(dir, 0.5)
        const q = new Quaternion().setFromUnitVectors(UP, dir.normalize())
        return (
          <mesh key={i} position={mid} quaternion={q} material={material}>
            <cylinderGeometry args={[r, r, len, 16]} />
          </mesh>
        )
      })}
      {points.slice(1, -1).map((p, i) => (
        <mesh key={`j${i}`} position={p} material={material}>
          <sphereGeometry args={[r, 16, 12]} />
        </mesh>
      ))}
    </>
  )
}

// socket / switch plate on a wall with its height tag above, or a flat round fitting on the ceiling;
// a double socket is one two-gang frame
function Point({ kind, at, face = 's', double, r = 130 }: Device) {
  if (kind === 'light') {
    return (
      <mesh position={at} material={SERVICE_MAT.fitting}>
        <cylinderGeometry args={[r, r, 20, 40]} />
      </mesh>
    )
  }
  const [nx, nz] = NORMAL[face]
  const gangs = double ? [-36, 36] : [0]
  // the group's +z is the plate's front (into the room)
  return (
    <group position={at} rotation-y={Math.atan2(nx, nz)}>
      <mesh material={SERVICE_MAT.plate}>
        <boxGeometry args={[double ? 158 : 86, 86, 24]} />
      </mesh>
      {kind === 'socket' ? (
        gangs.map((x) => (
          <mesh key={x} position={[x, 0, 13]} rotation-x={Math.PI / 2} material={SERVICE_MAT.power}>
            <cylinderGeometry args={[26, 26, 4, 24]} />
          </mesh>
        ))
      ) : (
        <mesh position-z={13} material={SERVICE_MAT.light}>
          <boxGeometry args={[40, 56, 6]} />
        </mesh>
      )}
      {/* height above the finished floor, for the electricians */}
      <mesh position={[0, 100, 13]} material={tagMaterial(`${at[1]} mm`)}>
        <planeGeometry args={[192, 60]} />
      </mesh>
    </group>
  )
}

export default function Services({ layer }: { layer: Layer }) {
  if (layer === 'plumbing') {
    return PIPES.map((p, i) => (
      <group key={i}>
        <Tube points={p.points} r={p.r} material={SERVICE_MAT[p.kind]} />
        {p.outlet && (
          <mesh position={p.points[p.points.length - 1]} material={SERVICE_MAT.valve}>
            <sphereGeometry args={[p.r + 14, 16, 12]} />
          </mesh>
        )}
      </group>
    ))
  }

  if (layer !== 'electric') return null
  const [bx, by, bz] = BOARD.at
  const [d, h, w] = BOARD.size
  return (
    <>
      {/* flush board: sits in the wall, only its front stands proud */}
      <mesh position={[bx + BOARD.proud - d / 2, by + h / 2, bz]} material={SERVICE_MAT.board}>
        <boxGeometry args={[d, h, w]} />
      </mesh>
      {CABLES.map((c, i) => (
        <Tube key={i} points={c.points} r={c.kind === 'power' ? 12 : 9} material={SERVICE_MAT[c.kind]} />
      ))}
      {BOXES.map((p, i) => (
        <mesh key={i} position={p} material={SERVICE_MAT.board}>
          <cylinderGeometry args={[45, 45, 40, 24]} />
        </mesh>
      ))}
      {DEVICES.map((dev, i) => (
        <Point key={i} {...dev} />
      ))}
    </>
  )
}
