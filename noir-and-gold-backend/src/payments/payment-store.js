'use strict';
async function pendingIntent(db, eventId, mock = false) {
  const payments = await db.payments.findMany({
    where: { event_id: eventId, status: 'pending', provider_intent_id: { not: null } },
    select: { provider_intent_id: true },
    orderBy: { created_at: 'desc' },
  });
  return payments.find((p) => p.provider_intent_id.startsWith('pi_mock_') === mock)?.provider_intent_id;
}
async function lockPayment(db, intent) {
  const [row] = await db.$queryRaw`SELECT e.*,p.id AS payment_id,p.status AS state,p.amount,p.refund_id
FROM event_requests e JOIN payments p ON p.event_id=e.id WHERE p.provider_intent_id=${intent} FOR UPDATE OF e,p`;
  return row;
}
module.exports = { pendingIntent, lockPayment };
