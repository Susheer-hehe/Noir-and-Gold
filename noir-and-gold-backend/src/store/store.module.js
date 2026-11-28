'use strict';
/**
 * StoreModule  — exports InMemoryStoreService globally.
 * Import this in AppModule (isGlobal: true via @Global decorator is NOT used
 * here; we simply import StoreModule in every feature module that needs it).
 */
const { Module } = require('@nestjs/common');
const { InMemoryStoreService } = require('./in-memory-store.service');

class StoreModule {}

Module({
  providers: [InMemoryStoreService],
  exports:   [InMemoryStoreService],
})(StoreModule);

module.exports = { StoreModule };
