import assert from 'node:assert/strict'
import test from 'node:test'
import fixtures from '../backend/demo-identities.json' with { type: 'json' }
import { birthDateCutoff, dateNumber, todayNumber } from '../backend/identity-dates.js'
import { connect, startServer } from './helpers.js'

test('identity dates use calendar boundaries', () => {
  assert.equal(dateNumber('29/02/2008'), 20080229)
  assert.throws(() => dateNumber('29/02/2007'))
  assert.equal(birthDateCutoff(18, 20260228), 20080228)
  assert.equal(birthDateCutoff(18, 20260301), 20080301)
  assert.equal(todayNumber(new Date('2026-12-04T17:00:00Z')), 20261205)
})

test('Issuer, Holder and Verifier exchange real proof over the app RPC', { timeout: 60_000 }, async (t) => {
  const { base } = await startServer(t)
  assert.equal(await (await fetch(base + '/healthz')).text(), 'ok')
  const rpc = await connect(t, base)

  const holder = { token: 'demo:holder@holder.test' }
  const verifier = { token: 'demo:hust@sis.hust.edu.vn' }
  const issuer = { issuerToken: 'test-issuer' }
  const today = todayNumber()
  const identity = fixtures.find(({ dob, expiry }) =>
    dateNumber(dob) <= birthDateCutoff(18, today) && dateNumber(expiry) >= today)
  assert.ok(identity, 'The integration fixture needs one eligible, unexpired synthetic card')

  const schema = await rpc('registry.schema', {}, {})
  assert.equal(schema.version, '2.0')
  assert.ok(schema.conditions.includes('notRevoked'))
  assert.deepEqual(schema.attributes, Object.keys(identity))
  const issue = await rpc('wallet.submitIssuance', identity, holder)
  await assert.rejects(rpc('issuer.approve', { id: issue.id }, holder), { status: 401 })
  await rpc('issuer.approve', { id: issue.id }, issuer)
  assert.equal((await rpc('wallet.completeIssuance', { id: issue.id }, holder)).status, 'issued')

  const zk = await rpc('presentation.create', {
    name: 'Verify age and status', conditions: ['age', 'unexpired', 'notRevoked'], minimum_age: 18,
  }, verifier)
  const proof = await rpc('presentation.approve', { id: zk.id, revealed_attrs: [] }, holder)
  assert.deepEqual(proof.result, { verified: true, revealed: {} })
  await assert.rejects(rpc('presentation.approve', { id: zk.id, revealed_attrs: [] }, holder), { status: 409 })

  const vc = await rpc('wallet.exportW3c', {}, holder)
  assert.equal(vc['@context'][0], 'https://www.w3.org/ns/credentials/v2')
  assert.equal(vc.proof.cryptosuite, 'eddsa-jcs-2022')
  assert.deepEqual(Object.keys(vc.credentialSubject).sort(), ['id', 'name'])
  const createW3c = () => rpc('presentation.create', {
    name: 'Verify legal name', format: 'w3c-vc', conditions: ['credValid'], revealed_attrs: ['name'],
  }, verifier)
  const w3c = await createW3c()
  await assert.rejects(rpc('presentation.approve', { id: w3c.id, revealed_attrs: [] }, holder), { status: 400 })
  await rpc('presentation.approve', { id: w3c.id, revealed_attrs: ['name'] }, holder)
  const checked = await rpc('presentation.get', { id: w3c.id }, verifier)
  assert.deepEqual(checked.result, { verified: true, revealed: { name: identity.name } })

  await rpc('issuer.revoke', { id: issue.id }, issuer)
  assert.equal((await rpc('wallet.me', {}, holder)).credential_revoked, true)
  const second = await createW3c()
  await assert.rejects(rpc('presentation.approve', { id: second.id, revealed_attrs: ['name'] }, holder), { status: 422 })
  await assert.rejects(rpc('wallet.exportW3c', {}, holder), { status: 422 })
  const nonRevoked = await rpc('presentation.create', { name: 'Status', conditions: ['notRevoked'] }, verifier)
  await assert.rejects(rpc('presentation.approve', { id: nonRevoked.id, revealed_attrs: [] }, holder), { status: 422 })

  const stranger = fixtures.find((person) => person.cccd !== identity.cccd)
  await assert.rejects(rpc('wallet.submitIssuance', stranger, holder), { status: 409 })
  assert.equal((await rpc('ekyc.demoRecord', {}, holder)).cccd, identity.cccd)

  const reissue = await rpc('wallet.submitIssuance', identity, holder)
  assert.notEqual(reissue.id, issue.id)
  assert.equal(reissue.status, 'pending')
  const queued = (await rpc('issuer.list', {}, issuer)).find((item) => item.id === reissue.id)
  assert.equal(queued.database.already_issued, false)
  assert.equal(queued.database.previously_revoked, true)
  await rpc('issuer.approve', { id: reissue.id }, issuer)
  assert.equal((await rpc('wallet.completeIssuance', { id: reissue.id }, holder)).status, 'issued')
  assert.equal((await rpc('wallet.me', {}, holder)).credential_revoked, false)

  const renewed = await rpc('presentation.create', { name: 'Status', conditions: ['notRevoked'] }, verifier)
  assert.equal((await rpc('presentation.approve', { id: renewed.id, revealed_attrs: [] }, holder)).result.verified, true)
  const renewedVc = await rpc('wallet.exportW3c', {}, holder)
  assert.notEqual(renewedVc.id, vc.id)

  const other = { token: 'demo:other@holder.test' }
  await assert.rejects(rpc('wallet.submitIssuance', identity, other), { status: 409 })
  await rpc('issuer.revoke', { id: reissue.id }, issuer)
  await assert.rejects(rpc('wallet.submitIssuance', identity, other), { status: 409 })
})
