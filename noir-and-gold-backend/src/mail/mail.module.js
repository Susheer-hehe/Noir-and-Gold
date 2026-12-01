'use strict';

const { Module } = require('@nestjs/common');
const { MailService } = require('./mail.service');

class MailModule {}

Module({
  providers: [MailService],
  exports: [MailService],
})(MailModule);

module.exports = { MailModule };
