import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../utils/OmniLabTunnelModel.js'
import * as C from '../utils/OmniCityModel.js'

test('rings run from the mouth to the gate in even steps', () => {
  const z = T.ringZs(); assert.equal(z[0], T.TUNNEL.z0); assert.ok(z.length > 20); for (let i = 1; i < z.length; i++) assert.equal(z[i] - z[i - 1], T.TUNNEL.ringEvery)
})
test('inside works on the axis and not beside it', () => {
  assert.ok(T.inside(70, 10, 200)); assert.ok(!T.inside(90, 10, 200)); assert.ok(!T.inside(70, 10, 20)); assert.ok(!T.inside(70, 40, 200))
})
test('the tunnel clears the road and the buildings beside it (it sits on the road line x=70)', () => {
  assert.ok(C.LINES.includes(T.TUNNEL.x)); assert.ok(T.TUNNEL.r < C.CITY.road / 2 + 1); assert.ok(T.TUNNEL.y - T.TUNNEL.r > 2)
})
test('a flight from the square goes to the mouth, then straight through to the gate', () => {
  const p = T.planThrough([0, 2.5, 21]); assert.deepEqual(p[1], [...T.MOUTH.stand]); assert.deepEqual(p[p.length - 1], [...T.GATE.stand])
  const q = T.planThrough([70, 10, 150]); assert.deepEqual(q[0], [70, 10, 150]); assert.equal(q.length, 3)
})
test('refusals: badge first, then lab access', () => {
  assert.match(T.refusal(1, true), /Member/); assert.match(T.refusal(2, false), /LabAccess/); assert.equal(T.refusal(2, true), null)
})
test('the city has the lab tunnel as Take Me There targets', () => {
  assert.ok(C.targetById('labtunnel')); assert.ok(C.targetById('labgate'))
})
