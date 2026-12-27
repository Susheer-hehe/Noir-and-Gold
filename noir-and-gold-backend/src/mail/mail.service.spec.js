'use strict';
const { MailService } = require('./mail.service');

const keys = {
  service_id: 'service_test',
  template_id: 'template_test',
  user_id: 'public',
  accessToken: 'private',
};
const user = { fullName: 'Test Guest', email: 'guest@example.com' };

describe('EmailJS notifications', () => {
  let mail;
  beforeEach(() => {
    mail = new MailService({ get: () => keys });
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
  });
  afterEach(() => jest.restoreAllMocks());

  it('maps a paid order to the shared template without exposing account fields', async () => {
    await mail.sendOrderConfirmation({
      id: 'order-1',
      guestName: user.fullName,
      guestEmail: user.email,
      items: [{ name: 'Soup', quantity: 2, finalTotal: 12 }],
      finalTotal: 12,
    });
    const [url, request] = fetch.mock.calls[0];
    expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send');
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual({
      ...keys,
      template_params: {
        to_email: user.email,
        subject: 'Order confirmed - Noir & Gold',
        message: expect.stringContaining('2 x Soup - USD 12.00'),
      },
    });
  });

  it('skips incomplete settings and deleted member addresses', async () => {
    await mail.sendWelcome({ ...user, email: 'deleted@example.invalid' });
    mail.credentials = {};
    jest.spyOn(mail.logger, 'warn').mockImplementation(() => {});
    await mail.sendWelcome(user);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reports rejected event notifications without exposing the provider response', async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 400, text: async () => 'Invalid template ID: sensitive' });
    const warn = jest.spyOn(mail.logger, 'warn').mockImplementation(() => {});
    const result = await mail.sendEventStatus({ contactEmail: user.email, status: 'approved' });
    expect(result).toMatch(/template ID.*400/);
    expect(result).not.toContain('sensitive');
    expect(warn).toHaveBeenCalledWith(result);
  });

  it('identifies blocked outbound connections during an event approval', async () => {
    fetch.mockRejectedValueOnce(Object.assign(new Error('fetch failed'), { cause: { code: 'EACCES' } }));
    jest.spyOn(mail.logger, 'error').mockImplementation(() => {});
    await expect(mail.sendEventStatus({ contactEmail: user.email, status: 'approved' }))
      .resolves.toContain('network access to EmailJS is blocked');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('automatically retries an approval after a temporary connection failure', async () => {
    fetch.mockRejectedValueOnce(Object.assign(new TypeError('fetch failed'), { cause: { code: 'EAI_AGAIN' } }));
    const event = { contactEmail: user.email, status: 'approved', eventRef: 'EVT-123' };
    await expect(mail.sendEventStatus(event)).resolves.toBe('accepted');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body);
    expect(JSON.parse(fetch.mock.calls[1][1].body).template_params).toMatchObject({
      to_email: user.email, subject: 'Private event approved', message: expect.stringContaining(event.eventRef),
    });
  });

  it('avoids duplicate messages when a response is lost after submission', async () => {
    fetch.mockRejectedValueOnce(Object.assign(new Error('lost response'), { name: 'TimeoutError' }));
    await expect(mail.sendEventStatus({ contactEmail: user.email, status: 'approved' }))
      .resolves.toContain('Check Email History');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps provider failures separate from successful registrations', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));
    const error = jest.spyOn(mail.logger, 'error').mockImplementation(() => {});
    await expect(mail.sendWelcome(user)).resolves.toBe('EmailJS connection failed');
    expect(error).toHaveBeenCalled();
  });
});
