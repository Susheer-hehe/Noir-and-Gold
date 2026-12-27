'use strict';
const { randomUUID } = require('node:crypto');
const { BadRequestException, ForbiddenException, ConflictException, NotFoundException } = require('@nestjs/common');
const { fulfill } = require('./checkout');

function canSimulate(req, service) {
  return req.user?.role === 'admin' && !!req.user.userId &&
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
    [undefined, 'development', 'test'].includes(process.env.NODE_ENV) &&
    (!service.safepay || service.safepay.environment === 'sandbox') &&
    (!service._stripe || /^(sk|rk)_test_/.test(service._stripe));
}

async function simulate(service, req, body) {
  if (!canSimulate(req, service)) throw new ForbiddenException();
  const { checkoutId, eventId } = body || {};
  if (!!checkoutId === !!eventId || typeof (checkoutId || eventId) !== 'string')
    throw new BadRequestException('Choose one checkout or event.');
  const owner = req.user.userId;
  const reference = 'TEST-' + randomUUID().slice(0, 8).toUpperCase();
  const admin = await service.db.users.findUnique({
    where: { id: owner, role: 'admin', is_active: true }, select: { email: true },
  });
  if (!admin) throw new ForbiddenException();
  const receipt = await service.db.$transaction(async db => {
    await db.$executeRaw`SAVEPOINT simulation`;
    let amount, label = 'Event deposit';
    if (checkoutId) {
      const [row] = await db.$queryRaw`SELECT * FROM online_checkouts
        WHERE id::text=${checkoutId} AND user_id=${owner} FOR UPDATE`;
      if (!row) throw new NotFoundException();
      if (row.status !== 'pending' || row.intent_id)
        throw new ConflictException('Start a fresh checkout to test payment.');
      await fulfill(service, db, row, () => {
        throw new ConflictException('Availability or price changed. Restart checkout.');
      });
      amount = row.cents / 100;
      label = row.kind === 'reservations' ? 'Table reservation deposit' : 'Food order';
    } else {
      const [event] = await db.$queryRaw`SELECT * FROM event_requests
        WHERE id::text=${eventId} AND user_id=${owner} AND NOT is_deleted FOR UPDATE`;
      if (!event) throw new NotFoundException();
      if (event.status !== 'approved' || event.payment_status !== 'pending')
        throw new ConflictException('An approved event with an unpaid deposit is required.');
      amount = Number(event.deposit_amount);
      const payment = await db.payments.create({
        data: { id: randomUUID(), event_id: event.id, amount, status: 'pending' },
      });
      await service.setStatus(db, payment.id, event.id, 'paid');
      await db.event_requests.update({ where: { id: event.id }, data: { status: 'confirmed' } });
    }
    // Exercise the database constraints, then discard all fulfillment and payment writes.
    await db.$executeRaw`ROLLBACK TO SAVEPOINT simulation`;
    return { status: 'simulated', amount, reference, label };
  });
  const emailStatus = await service.mail.sendTestReceipt(admin.email, receipt);
  return { ...receipt, emailStatus, recipient: admin.email };
}

module.exports = { canSimulate, simulate };
